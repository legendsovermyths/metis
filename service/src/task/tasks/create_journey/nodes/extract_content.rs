use std::{fs, path::Path};

use async_trait::async_trait;

use crate::{
    error::Result,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::require,
        tasks::create_journey::{nodes::extract_topics::ExtractTopics, JourneyField, JourneyStore},
    },
};

pub struct ExtractContent;

#[async_trait]
impl TaskNode<JourneyStore> for ExtractContent {
    async fn execute(&self, ctx: &NodeCtx<JourneyStore>) -> Result<()> {
        let resource = ctx.read(|s| require(&s.resource, "resource")).await?;
        let params = ctx.read(|s| require(&s.params, "params")).await?;
        let journey_dir = ctx.read(|s| require(&s.journey_dir, "journey_dir")).await?;
        let content = resource
            .get_content(params.chapter_id, Some(Path::new(&journey_dir)))
            .await?;
        let content_md_path = Path::new(&journey_dir).join("content.md");

        fs::write(content_md_path, &content)?;

        ctx.write(|s| s.content_md = Some(content)).await;
        Ok(())
    }

    fn key(&self) -> &str {
        "extract_content"
    }

    fn outputs(&self, _: &NodeCtx<JourneyStore>) -> &[JourneyField] {
        &[JourneyField::content_md]
    }

    async fn next(
        &self,
        _: &NodeCtx<JourneyStore>,
    ) -> Option<Vec<Box<dyn TaskNode<JourneyStore>>>> {
        Some(vec![Box::new(ExtractTopics)])
    }
}
