use std::collections::BTreeMap;

use async_trait::async_trait;

use crate::{
    app::dialogue::{kind::DialogueKind, ArtifactReference, Dialogue},
    error::{MetisError, Result},
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::require,
        tasks::draft_dialogues::{
            has_index,
            narrator::{NarrateRequest, Narrator},
            nodes::{compose_question::ComposeQuestion, curate::Curate},
            parent::ParentArtifact,
            questioner::{Questioner, QuestionerRequest},
            DialogueDraft, DialogueField, DialogueStore, DraftState,
        },
    },
};

pub struct Draft {
    idx: usize,
    key: String,
}

impl Draft {
    pub fn new(idx: usize) -> Self {
        Self {
            idx,
            key: format!("draft/{idx}"),
        }
    }
}

#[async_trait]
impl TaskNode<DialogueStore> for Draft {
    async fn execute(&self, ctx: &NodeCtx<DialogueStore>) -> Result<()> {
        let profile = ctx.read(|s| require(&s.profile, "profile")).await?;
        let parent = ctx.read(|s| require(&s.parent, "parent")).await?;
        let (dialogue_reference, dialogues) = ctx
            .read(|s| -> Result<(ArtifactReference, Vec<Dialogue>)> {
                let drafts = s.drafts.clone().unwrap_or_default();
                let reference = if self.idx == 0 {
                    require(&s.params, "params")?.dialogue_reference
                } else {
                    drafts
                        .get(&(self.idx - 1))
                        .and_then(|d| d.next.clone())
                        .ok_or_else(|| {
                            MetisError::InternalDataError(format!(
                                "draft {} has no reference to continue from",
                                self.idx - 1
                            ))
                        })?
                };
                let mut dialogues = s.history.clone().unwrap_or_default();
                dialogues.extend(drafts.range(..self.idx).map(|(_, d)| d.dialogue.clone()));
                Ok((reference, dialogues))
            })
            .await?;

        let dialogue_kind = parent.dialogue_kind(&dialogue_reference)?;
        let dialogue_draft: DialogueDraft = match dialogue_kind {
            DialogueKind::Explainer => {
                Narrator::new()
                    .narrate(NarrateRequest {
                        dialogue_reference: dialogue_reference.clone(),
                        profile: &profile,
                        parent: &parent,
                        dialogues: &dialogues,
                    })
                    .await?
            }
            DialogueKind::Question => {
                let ParentArtifact::Journey(journey) = &parent else {
                    return Err(MetisError::ParamsError(
                        "questioner requires a journey reference".to_string(),
                    ));
                };
                let mut questioner = Questioner::new();
                questioner
                    .prepare(QuestionerRequest {
                        dialogue_reference: dialogue_reference.clone(),
                        journey,
                        dialogues: &dialogues,
                    })
                    .await?
                    .into()
            }
        };
        let idx = dialogues.last().map(|d| d.idx + 1).unwrap_or(0);
        let dialogue =
            Dialogue::try_draft(dialogue_draft, &dialogue_reference, &dialogue_kind, idx)?;
        let next = parent.next_reference(&dialogue)?;

        ctx.write(|s| {
            s.drafts
                .get_or_insert_with(BTreeMap::new)
                .insert(self.idx, DraftState { dialogue, next });
        })
        .await;
        Ok(())
    }

    fn key(&self) -> &str {
        &self.key
    }

    fn outputs(&self, _: &NodeCtx<DialogueStore>) -> &[DialogueField] {
        &[]
    }

    async fn next(
        &self,
        ctx: &NodeCtx<DialogueStore>,
    ) -> Option<Vec<Box<dyn TaskNode<DialogueStore>>>> {
        ctx.read(|s| {
            let draft = s.drafts.as_ref()?.get(&self.idx)?;
            let num_dialogues = s.params.as_ref()?.num_dialogues;
            let mut nodes: Vec<Box<dyn TaskNode<DialogueStore>>> =
                vec![match draft.dialogue.kind {
                    DialogueKind::Explainer => Box::new(Curate::new(self.idx)),
                    DialogueKind::Question => Box::new(ComposeQuestion::new(self.idx)),
                }];
            if self.idx + 1 < num_dialogues && draft.next.is_some() {
                nodes.push(Box::new(Draft::new(self.idx + 1)));
            }
            Some(nodes)
        })
        .await
    }

    async fn is_done(&self, ctx: &NodeCtx<DialogueStore>) -> bool {
        ctx.read(|s| has_index(&s.drafts, self.idx)).await
    }
}
