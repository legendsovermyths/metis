use std::fs;

use async_trait::async_trait;

use crate::{
    error::{MetisError, Result},
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::require,
        tasks::create_explanation::{
            nodes::discover::Discover, ExplanationField, ExplanationStore,
        },
    },
};

pub struct LoadMaterial;

#[async_trait]
impl TaskNode<ExplanationStore> for LoadMaterial {
    async fn execute(&self, ctx: &NodeCtx<ExplanationStore>) -> Result<()> {
        let problem = ctx.read(|s| require(&s.problem, "problem")).await?;
        let solution = ctx.read(|s| require(&s.solution, "solution")).await?;

        let reference_material = format!(
            "## Problem\n\n{}\n\n## Solution\n\n{}",
            problem.get_content(None, None).await?.trim(),
            solution.get_content(None, None).await?.trim()
        );

        let explanation_dir = crate::utils::paths::explanations_dir()
            .join(uuid::Uuid::new_v4().to_string())
            .to_string_lossy()
            .into_owned();
        fs::create_dir_all(&explanation_dir).map_err(|e| MetisError::UtilsError(e.to_string()))?;
        fs::write(
            format!("{}/content.md", explanation_dir),
            &reference_material,
        )
        .map_err(|e| MetisError::UtilsError(e.to_string()))?;

        ctx.write(|s| {
            s.explanation_dir = Some(explanation_dir);
            s.reference_material = Some(reference_material);
        })
        .await;
        Ok(())
    }

    fn key(&self) -> &str {
        "load_material"
    }

    fn outputs(&self, _: &NodeCtx<ExplanationStore>) -> &[ExplanationField] {
        &[
            ExplanationField::explanation_dir,
            ExplanationField::reference_material,
        ]
    }

    async fn next(
        &self,
        _: &NodeCtx<ExplanationStore>,
    ) -> Option<Vec<Box<dyn TaskNode<ExplanationStore>>>> {
        Some(vec![Box::new(Discover)])
    }
}
