use serde::{Deserialize, Serialize};

use crate::{
    app::dialogue::{blackboard::BlackboardInstructions, ArtifactReference, Dialogue},
    error::{MetisError, Result},
    llm_client::{
        factory::{ClientType, LLMClientFactory},
        llm_client::LLMClient,
    },
    prompts::get_prompt_provider,
    task::tasks::draft_dialogues::{parent::ParentArtifact, DialogueDraft},
    utils::{
        dialogue::{journey_outline, pedagogy_topic_json},
        format::sanitize_json,
        narrator::{load_lesson_brief, load_topic_content},
    },
};

#[derive(Deserialize)]
pub struct NarratorOutput {
    pub title: String,
    pub dialogue: String,
    pub topic_complete: bool,
    pub blackboard_instructions: BlackboardInstructions,
}

pub struct NarrateRequest<'a> {
    pub dialogue_reference: ArtifactReference,
    pub profile: &'a str,
    pub parent: &'a ParentArtifact,
    pub dialogues: &'a [Dialogue],
}

pub struct Narrator {
    client: Box<dyn LLMClient>,
}

impl Narrator {
    pub fn new() -> Self {
        let mut client = LLMClientFactory::get_client(ClientType::GeminiNeon);
        client.set_json_mode(true);
        Self { client }
    }

    pub async fn narrate(&mut self, request: NarrateRequest<'_>) -> Result<DialogueDraft> {
        match request.dialogue_reference {
            ArtifactReference::Explanation {
                lesson_idx,
                step_idx,
                ..
            } => {
                self.narrate_explanation(lesson_idx, step_idx, request.parent, request.dialogues)
                    .await
            }
            _ => Ok(self.narrate_journey(request).await?.into()),
        }
    }

    async fn narrate_explanation(
        &mut self,
        lesson_idx: usize,
        step_idx: usize,
        parent: &ParentArtifact,
        dialogues: &[Dialogue],
    ) -> Result<DialogueDraft> {
        let ParentArtifact::Explanation(artifact) = parent else {
            return Err(MetisError::ParamsError(
                "explanation reference requires an explanation artifact".to_string(),
            ));
        };
        let lesson = artifact
            .get_lesson(lesson_idx)
            .ok_or(MetisError::ParamsError(
                "invalid lesson index for explanation reference".to_string(),
            ))?;
        let node = lesson.get_node(step_idx).ok_or(MetisError::ParamsError(
            "invalid step index for explanation reference".to_string(),
        ))?;
        let order = &lesson.order;
        let prev = match step_idx {
            0 => "nothing yet (this is the start)",
            i => order[i - 1].as_str(),
        };
        let next = order
            .get(step_idx + 1)
            .map_or("nothing (this is the end)", String::as_str);
        let reference_material = load_lesson_brief(&artifact.explanation_directory, lesson_idx);

        let mut user = format!(
            "{reference_material}\n\n## Your graph\n\n{}\n\n## Teaching order\n\n{}\n\n## Explain this node now\n\n{}\n\nJust before it: {prev}. Just after it: {next}.\n",
            pretty(&lesson.nodes)?,
            order.join(" -> "),
            pretty(node)?,
        );
        if let Some(last) = dialogues.last() {
            user.push_str(&format!(
                "\n## What you said just before\n\n{}\n",
                last.content
            ));
        }

        self.client
            .set_system_prompt(get_prompt_provider().get_narrate_discovery_prompt());
        let response = self.client.generate(user).await?;
        let output: DiscoveryNarration = serde_json::from_str(&sanitize_json(&response.text()))?;
        Ok(DialogueDraft {
            title: output.title,
            content: output.delivery,
            blackboard_instructions: output.board,
            topic_complete: true,
        })
    }

    async fn narrate_journey(&mut self, request: NarrateRequest<'_>) -> Result<NarratorOutput> {
        let profile = request.profile.to_string();
        let dialogues = request.dialogues;
        let recent_dialogues = &dialogues[dialogues.len().saturating_sub(10)..];
        let recent_dialogue_content = recent_dialogues
            .iter()
            .map(|p| p.content.clone())
            .collect::<Vec<String>>()
            .join("\n\n---\n\n");
        let blackboard_state = dialogues
            .last()
            .map(|p| p.blackboard.description.clone())
            .unwrap_or_default();

        let prompt = match request.dialogue_reference {
            ArtifactReference::Journey {
                arc_idx, topic_idx, ..
            } => {
                let ParentArtifact::Journey(artifact) = request.parent else {
                    return Err(MetisError::ParamsError(
                        "journey reference requires a journey artifact".to_string(),
                    ));
                };
                let journey_outline =
                    journey_outline(&artifact.journey, dialogues, (arc_idx, topic_idx))?;
                let topic =
                    artifact
                        .get_topic(arc_idx, topic_idx)
                        .ok_or(MetisError::ParamsError(
                            "invalid arc index or topic index for the journey reference"
                                .to_string(),
                        ))?;
                let current_topic_json = pedagogy_topic_json(topic)?;
                let reference_material = load_topic_content(&artifact.chapter_dir, &topic.name);
                get_prompt_provider().get_journey_narrator_prompt(
                    &profile,
                    &journey_outline,
                    &current_topic_json,
                    &recent_dialogue_content,
                    &reference_material,
                    &blackboard_state,
                )
            }
            ArtifactReference::Explanation { .. } => {
                return Err(MetisError::ParamsError(
                    "explanation references are narrated from the discovery graph".to_string(),
                ));
            }
            ArtifactReference::None => {
                return Err(MetisError::ParamsError(
                    "dialogue reference is none for the dialgoue that needs to be generated"
                        .to_string(),
                ));
            }
        };
        self.client.set_system_prompt(prompt);

        let response = self
            .client
            .generate("Generate the next dialogue chunk.".to_string())
            .await?;

        let raw = response.text();
        let fixed = sanitize_json(&raw);
        Ok(serde_json::from_str(&fixed)?)
    }
}

#[derive(Deserialize)]
struct DiscoveryNarration {
    title: String,
    delivery: String,
    board: String,
}

fn pretty<T: Serialize>(value: &T) -> Result<String> {
    let mut buf = Vec::new();
    let mut serializer = serde_json::Serializer::with_formatter(
        &mut buf,
        serde_json::ser::PrettyFormatter::with_indent(b" "),
    );
    value.serialize(&mut serializer)?;
    String::from_utf8(buf).map_err(|e| MetisError::JsonError(e.to_string()))
}

impl From<NarratorOutput> for DialogueDraft {
    fn from(output: NarratorOutput) -> Self {
        DialogueDraft {
            title: output.title,
            content: output.dialogue,
            blackboard_instructions: output.blackboard_instructions.to_string(),
            topic_complete: output.topic_complete,
        }
    }
}
