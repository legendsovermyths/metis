use std::fs::create_dir_all;

use async_trait::async_trait;

use crate::{
    error::Result,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        tasks::create_journey::{
            nodes::extract_content::ExtractContent, JourneyField, JourneyStore,
        },
    },
};

pub struct CreateDir;

#[async_trait]
impl TaskNode<JourneyStore> for CreateDir {
    async fn execute(&self, ctx: &NodeCtx<JourneyStore>) -> Result<()> {
        let artifact_dir = crate::utils::paths::artifact_dir();
        let journey_dir = artifact_dir.join(uuid::Uuid::new_v4().to_string());
        create_dir_all(&journey_dir)?;
        ctx.write(|s| s.journey_dir = Some(journey_dir.to_string_lossy().to_string()))
            .await;
        Ok(())
    }

    fn key(&self) -> &str {
        "create_dir"
    }

    fn outputs(&self, _: &NodeCtx<JourneyStore>) -> &[JourneyField] {
        &[JourneyField::journey_dir]
    }

    async fn next(
        &self,
        _: &NodeCtx<JourneyStore>,
    ) -> Option<Vec<Box<dyn TaskNode<JourneyStore>>>> {
        Some(vec![Box::new(ExtractContent)])
    }
}
