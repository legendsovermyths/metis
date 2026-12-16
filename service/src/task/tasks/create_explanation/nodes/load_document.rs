use async_trait::async_trait;

use crate::{
    app::{explanation::ExplanationSource, resource::resource::Resource},
    db::repo::Repository,
    error::{MetisError, Result},
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::require,
        tasks::create_explanation::{
            material::{new_explanation_dir, write_file},
            nodes::plan::PlanLessons,
            ExplanationField, ExplanationStore,
        },
    },
};

pub struct LoadDocument;

#[async_trait]
impl TaskNode<ExplanationStore> for LoadDocument {
    async fn execute(&self, ctx: &NodeCtx<ExplanationStore>) -> Result<()> {
        let params = ctx.read(|s| require(&s.params, "params")).await?;
        let ExplanationSource::Document { resource_id } = params.source else {
            return Err(MetisError::ParamsError(
                "load_document needs a document source".to_string(),
            ));
        };
        let document = Repository::<Resource>::find_by_id(&resource_id)?.escape();
        let material = document.get_content(None, None).await?;

        let explanation_dir = new_explanation_dir()?;
        write_file(&format!("{explanation_dir}/material.md"), &material)?;

        ctx.write(|s| {
            s.title = Some(document.title);
            s.explanation_dir = Some(explanation_dir);
            s.material = Some(material);
        })
        .await;
        Ok(())
    }

    fn key(&self) -> &str {
        "load_document"
    }

    fn outputs(&self, _: &NodeCtx<ExplanationStore>) -> &[ExplanationField] {
        &[
            ExplanationField::title,
            ExplanationField::explanation_dir,
            ExplanationField::material,
        ]
    }

    async fn next(
        &self,
        _: &NodeCtx<ExplanationStore>,
    ) -> Option<Vec<Box<dyn TaskNode<ExplanationStore>>>> {
        Some(vec![Box::new(PlanLessons)])
    }
}
