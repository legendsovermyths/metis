use crate::error::Result;
use std::sync::OnceLock;

static INSTANCE: OnceLock<PromptProvider> = OnceLock::new();

pub fn get_prompt_provider() -> &'static PromptProvider {
    INSTANCE.get_or_init(|| PromptProvider::configure().unwrap())
}

pub struct PromptProvider {
    probe_resource_prompt: String,
    document_sections_prompt: String,
    analyse_book_prompt: String,
    onboarder_system_prompt: String,
    director_system_prompt: String,
    architect_course_prompt: String,
    page_range_prompt: String,
    page_to_md_prompt: String,
    image_to_markdown_prompt: String,
    text_to_markdown_prompt: String,
    topic_mapper_prompt: String,
    content_to_topics_prompt: String,
    journey_narrator_system_prompt: String,
    explanation_discovery_prompt: String,
    explanation_outline_prompt: String,
    explanation_writer_prompt: String,
    explanation_planner_prompt: String,
    narrate_discovery_prompt: String,
    explanation_style: String,
    questioner_system_prompt: String,
    blackboard_system_prompt: String,
    curator_system_prompt: String,
    enhancer_system_prompt: String,
    tutor_system_prompt: String,
    explainer_tutor_system_prompt: String,
    evaluator_system_prompt: String,
    content_to_transcript_prompt: String,
}

impl PromptProvider {
    fn configure() -> Result<Self> {
        Ok(PromptProvider {
            probe_resource_prompt: include_str!("markdowns/probe_resource.md").to_string(),
            document_sections_prompt: include_str!("markdowns/document_sections.md").to_string(),
            analyse_book_prompt: include_str!("markdowns/analyse_book.md").to_string(),
            onboarder_system_prompt: include_str!("markdowns/onboarder.md").to_string(),
            director_system_prompt: include_str!("markdowns/director.md").to_string(),
            architect_course_prompt: include_str!("markdowns/architect.md").to_string(),
            page_range_prompt: include_str!("markdowns/page_range.md").to_string(),
            page_to_md_prompt: include_str!("markdowns/page_to_md.md").to_string(),
            image_to_markdown_prompt: include_str!("markdowns/image_to_markdown.md").to_string(),
            text_to_markdown_prompt: include_str!("markdowns/text_to_markdown.md").to_string(),
            topic_mapper_prompt: include_str!("markdowns/topic_mapper.md").to_string(),
            content_to_topics_prompt: include_str!("markdowns/content_to_topics.md").to_string(),
            journey_narrator_system_prompt: include_str!("markdowns/journey_narrator.md")
                .to_string(),
            explanation_discovery_prompt: include_str!("markdowns/explanation_discovery.md")
                .to_string(),
            explanation_outline_prompt: include_str!("markdowns/explanation_outline.md")
                .to_string(),
            explanation_writer_prompt: include_str!("markdowns/explanation_writer.md").to_string(),
            explanation_planner_prompt: include_str!("markdowns/explanation_planner.md")
                .to_string(),
            narrate_discovery_prompt: include_str!("markdowns/narrate_discovery.md").to_string(),
            explanation_style: include_str!("markdowns/explanation_style.md").to_string(),
            questioner_system_prompt: include_str!("markdowns/questioner.md").to_string(),
            blackboard_system_prompt: include_str!("markdowns/blackboard.md").to_string(),
            curator_system_prompt: include_str!("markdowns/curator.md").to_string(),
            enhancer_system_prompt: include_str!("markdowns/enhancer.md").to_string(),
            tutor_system_prompt: include_str!("markdowns/tutor.md").to_string(),
            explainer_tutor_system_prompt: include_str!("markdowns/explainer_tutor.md").to_string(),
            evaluator_system_prompt: include_str!("markdowns/evaluator.md").to_string(),
            content_to_transcript_prompt: include_str!("markdowns/content_to_transcript.md")
                .to_string(),
        })
    }

    pub fn get_analyse_book_prompt(&self) -> String {
        self.analyse_book_prompt.clone()
    }
    pub fn get_probe_resource_prompt(&self) -> String {
        self.probe_resource_prompt.clone()
    }
    pub fn get_document_sections_prompt(&self) -> String {
        self.document_sections_prompt.clone()
    }
    pub fn get_onboarder_system_prompt(&self) -> String {
        self.onboarder_system_prompt.clone()
    }
    pub fn get_director_system_prompt(&self) -> String {
        self.director_system_prompt.clone()
    }
    pub fn get_architect_prompt(&self, topics: &str) -> String {
        self.architect_course_prompt.replace("{topics}", topics)
    }
    pub fn get_page_range_prompt(&self, chapter_title: &str) -> String {
        self.page_range_prompt
            .replace("{chapter_title}", chapter_title)
    }
    pub fn get_page_to_md_raw(&self) -> &str {
        &self.page_to_md_prompt
    }
    pub fn get_image_to_markdown(&self) -> &str {
        &self.image_to_markdown_prompt
    }
    pub fn get_text_to_markdown(&self) -> &str {
        &self.text_to_markdown_prompt
    }
    pub fn get_topic_mapper_prompt(&self, topics: &str) -> String {
        format!(
            "{}\n\n## Topics to map\n\n{}",
            self.topic_mapper_prompt, topics
        )
    }
    pub fn get_content_to_topics_prompt(&self) -> String {
        self.content_to_topics_prompt.clone()
    }
    pub fn get_content_to_transcript_prompt(&self) -> String {
        self.content_to_transcript_prompt.clone()
    }
    pub fn get_questioner_prompt(&self, arc: &str, previous_questions: &str) -> String {
        self.questioner_system_prompt
            .replace("{arc}", arc)
            .replace("{previous_questions}", previous_questions)
    }
    pub fn get_journey_narrator_prompt(
        &self,
        profile: &str,
        journey: &str,
        current_topic: &str,
        dialogue_so_far: &str,
        reference_material: &str,
        blackboard_state: &str,
    ) -> String {
        self.journey_narrator_system_prompt
            .replace("{profile}", profile)
            .replace("{journey}", journey)
            .replace("{current_topic}", current_topic)
            .replace("{dialogue_so_far}", dialogue_so_far)
            .replace(
                "{reference_material}",
                if reference_material.is_empty() {
                    "No reference material available for this topic."
                } else {
                    reference_material
                },
            )
            .replace(
                "{blackboard_state}",
                if blackboard_state.is_empty() {
                    "The blackboard is empty."
                } else {
                    blackboard_state
                },
            )
    }

    pub fn get_explanation_discovery_prompt(&self) -> String {
        self.explanation_discovery_prompt
            .replace("{style}", &self.explanation_style)
    }

    pub fn get_explanation_outline_prompt(&self) -> String {
        self.explanation_outline_prompt.clone()
    }

    pub fn get_explanation_writer_prompt(&self) -> String {
        self.explanation_writer_prompt.clone()
    }

    pub fn get_explanation_planner_prompt(&self) -> String {
        self.explanation_planner_prompt.clone()
    }

    pub fn get_narrate_discovery_prompt(&self) -> String {
        let discovery = &self.explanation_discovery_prompt;
        let teacher = discovery
            .find("## Rules")
            .map_or(discovery.as_str(), |cut| &discovery[..cut]);
        format!(
            "{teacher}\n{}",
            self.narrate_discovery_prompt
                .replace("{style}", &self.explanation_style)
        )
    }

    pub fn get_blackboard_prompt(&self, instruction: &str, dialogue: &str, parts: &str) -> String {
        self.blackboard_system_prompt
            .replace("{instruction}", instruction)
            .replace("{dialogue}", dialogue)
            .replace("{parts}", parts)
    }

    pub fn get_tutor_system_prompt(
        &self,
        chapter_title: &str,
        arc_title: &str,
        topic_title: &str,
        last_10_dialogues: &str,
    ) -> String {
        self.tutor_system_prompt
            .replace("{chapter_title}", chapter_title)
            .replace("{arc_title}", arc_title)
            .replace("{topic_title}", topic_title)
            .replace(
                "{last_10_dialogues}",
                if last_10_dialogues.trim().is_empty() {
                    "(No dialogues yet for this topic.)"
                } else {
                    last_10_dialogues
                },
            )
    }

    pub fn get_explainer_tutor_system_prompt(
        &self,
        explanation_title: &str,
        step_name: &str,
        step_label: &str,
        step_brief: &str,
        last_10_dialogues: &str,
    ) -> String {
        self.explainer_tutor_system_prompt
            .replace("{explanation_title}", explanation_title)
            .replace("{step_name}", step_name)
            .replace("{step_label}", step_label)
            .replace("{step_brief}", step_brief)
            .replace(
                "{last_10_dialogues}",
                if last_10_dialogues.trim().is_empty() {
                    "(No chunks yet for this explanation.)"
                } else {
                    last_10_dialogues
                },
            )
    }

    pub fn get_evaluator_system_prompt(
        &self,
        chapter_title: &str,
        arc_title: &str,
        problem: &str,
    ) -> String {
        self.evaluator_system_prompt
            .replace("{chapter_title}", chapter_title)
            .replace("{arc_title}", arc_title)
            .replace("{problem}", problem)
    }

    pub fn get_enhancer_prompt(
        &self,
        instruction: &str,
        title: &str,
        dialogue: &str,
        parts: &str,
    ) -> String {
        self.enhancer_system_prompt
            .replace("{instruction}", instruction)
            .replace("{title}", title)
            .replace("{dialogue}", dialogue)
            .replace("{parts}", parts)
    }

    pub fn get_curator_prompt(&self, dialogue: &str, instruction: &str) -> String {
        self.curator_system_prompt
            .replace("{dialogue}", dialogue)
            .replace("{instruction}", instruction)
    }
}
