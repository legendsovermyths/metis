use std::collections::BTreeMap;

use async_trait::async_trait;
use serde::Deserialize;

use crate::{
    app::explanation::{validate, DiscoveryNode, Lesson},
    error::{MetisError, Result},
    prompts::get_prompt_provider,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::{has_index, require},
        tasks::create_explanation::{material::ask, ExplanationField, ExplanationStore},
    },
    utils::narrator::load_lesson_brief,
};

#[derive(Deserialize)]
struct DiscoveryOutput {
    nodes: Vec<DiscoveryNode>,
}

pub struct Discover {
    idx: usize,
    key: String,
}

impl Discover {
    pub fn new(idx: usize) -> Self {
        Self {
            idx,
            key: format!("discover/{idx}"),
        }
    }
}

#[async_trait]
impl TaskNode<ExplanationStore> for Discover {
    async fn execute(&self, ctx: &NodeCtx<ExplanationStore>) -> Result<()> {
        let explanation_dir = ctx
            .read(|s| require(&s.explanation_dir, "explanation_dir"))
            .await?;
        let plan = ctx.read(|s| require(&s.plan, "plan")).await?;
        let lesson = plan.get(self.idx).cloned().ok_or_else(|| {
            MetisError::InternalDataError(format!("the plan has no lesson {}", self.idx))
        })?;
        let brief = load_lesson_brief(&explanation_dir, self.idx);

        let output: DiscoveryOutput = ask(
            get_prompt_provider().get_explanation_discovery_prompt(),
            format!("{brief}\n"),
        )
        .await?;
        let problems = validate(&output.nodes);
        if !problems.is_empty() {
            return Err(MetisError::AgentError(format!(
                "discovery graph has shape problems: {}",
                problems.join("; ")
            )));
        }

        let lesson = Lesson::new(lesson.title, lesson.question, lesson.lands_on, output.nodes);
        ctx.write(|s| {
            s.lessons
                .get_or_insert_with(BTreeMap::new)
                .insert(self.idx, lesson);
        })
        .await;
        Ok(())
    }

    fn key(&self) -> &str {
        &self.key
    }

    fn outputs(&self, _: &NodeCtx<ExplanationStore>) -> &[ExplanationField] {
        &[]
    }

    async fn next(
        &self,
        _: &NodeCtx<ExplanationStore>,
    ) -> Option<Vec<Box<dyn TaskNode<ExplanationStore>>>> {
        None
    }

    async fn is_done(&self, ctx: &NodeCtx<ExplanationStore>) -> bool {
        ctx.read(|s| has_index(&s.lessons, self.idx)).await
    }
}
