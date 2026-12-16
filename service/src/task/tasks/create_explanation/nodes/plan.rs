use async_trait::async_trait;

use crate::{
    app::explanation::ExplanationSource,
    error::{MetisError, Result},
    prompts::get_prompt_provider,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::require,
        tasks::create_explanation::{
            material::{ask, lesson_brief, reader, write_brief, Plan},
            nodes::discover::Discover,
            ExplanationField, ExplanationStore,
        },
    },
};

pub struct PlanLessons;

#[async_trait]
impl TaskNode<ExplanationStore> for PlanLessons {
    async fn execute(&self, ctx: &NodeCtx<ExplanationStore>) -> Result<()> {
        let params = ctx.read(|s| require(&s.params, "params")).await?;
        let profile = ctx.read(|s| require(&s.profile, "profile")).await?;
        let title = ctx.read(|s| require(&s.title, "title")).await?;
        let material = ctx.read(|s| require(&s.material, "material")).await?;
        let explanation_dir = ctx
            .read(|s| require(&s.explanation_dir, "explanation_dir"))
            .await?;
        let subject = match &params.source {
            ExplanationSource::Topic { topic } => topic.clone(),
            _ => title,
        };

        let plan: Plan = ask(
            get_prompt_provider().get_explanation_planner_prompt(),
            format!(
                "{}\n## Material\n\n{material}",
                reader(&subject, &profile, &params.notes)
            ),
        )
        .await?;
        if plan.lessons.is_empty() {
            return Err(MetisError::AgentError(
                "the plan has no lessons".to_string(),
            ));
        }
        for (i, lesson) in plan.lessons.iter().enumerate() {
            write_brief(
                &explanation_dir,
                i,
                &lesson_brief(lesson, &plan.lessons[..i], &material),
            )?;
        }

        ctx.write(|s| s.plan = Some(plan.lessons)).await;
        Ok(())
    }

    fn key(&self) -> &str {
        "plan"
    }

    fn outputs(&self, _: &NodeCtx<ExplanationStore>) -> &[ExplanationField] {
        &[ExplanationField::plan]
    }

    async fn next(
        &self,
        ctx: &NodeCtx<ExplanationStore>,
    ) -> Option<Vec<Box<dyn TaskNode<ExplanationStore>>>> {
        let count = ctx.read(|s| s.plan.as_ref().map(Vec::len)).await?;
        Some(
            (0..count)
                .map(|i| Box::new(Discover::new(i)) as Box<dyn TaskNode<ExplanationStore>>)
                .collect(),
        )
    }
}
