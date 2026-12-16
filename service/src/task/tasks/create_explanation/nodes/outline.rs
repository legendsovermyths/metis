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
            material::{ask, new_explanation_dir, reader, Outline},
            nodes::write::Write,
            ExplanationField, ExplanationStore,
        },
    },
};

pub struct DraftOutline;

#[async_trait]
impl TaskNode<ExplanationStore> for DraftOutline {
    async fn execute(&self, ctx: &NodeCtx<ExplanationStore>) -> Result<()> {
        let params = ctx.read(|s| require(&s.params, "params")).await?;
        let profile = ctx.read(|s| require(&s.profile, "profile")).await?;
        let ExplanationSource::Topic { topic } = &params.source else {
            return Err(MetisError::ParamsError(
                "outline needs a topic source".to_string(),
            ));
        };
        let outline: Outline = ask(
            get_prompt_provider().get_explanation_outline_prompt(),
            reader(topic, &profile, &params.notes),
        )
        .await?;
        if outline.subtopics().is_empty() {
            return Err(MetisError::AgentError(
                "the outline has no subtopics".to_string(),
            ));
        }
        let explanation_dir = new_explanation_dir()?;

        ctx.write(|s| {
            s.title = Some(outline.title.clone());
            s.explanation_dir = Some(explanation_dir);
            s.outline = Some(outline);
        })
        .await;
        Ok(())
    }

    fn key(&self) -> &str {
        "outline"
    }

    fn outputs(&self, _: &NodeCtx<ExplanationStore>) -> &[ExplanationField] {
        &[
            ExplanationField::title,
            ExplanationField::explanation_dir,
            ExplanationField::outline,
        ]
    }

    async fn next(
        &self,
        _: &NodeCtx<ExplanationStore>,
    ) -> Option<Vec<Box<dyn TaskNode<ExplanationStore>>>> {
        Some(vec![Box::new(Write::new(0))])
    }
}
