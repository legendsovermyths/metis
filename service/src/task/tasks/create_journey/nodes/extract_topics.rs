use async_trait::async_trait;

use crate::{
    error::Result,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::require,
        tasks::create_journey::{
            nodes::generate_journey::GenerateJourney, JourneyField, JourneyStore,
        },
    },
    utils::journey::extract_topics_from_content,
};

pub struct ExtractTopics;

#[async_trait]
impl TaskNode<JourneyStore> for ExtractTopics {
    async fn execute(&self, ctx: &NodeCtx<JourneyStore>) -> Result<()> {
        let content_md = ctx.read(|s| require(&s.content_md, "content_md")).await?;
        let topics = extract_topics_from_content(&content_md).await?;
        ctx.write(|s| s.topics = Some(topics)).await;
        Ok(())
    }

    fn key(&self) -> &str {
        "extract_topics"
    }

    fn outputs(&self, _: &NodeCtx<JourneyStore>) -> &[JourneyField] {
        &[JourneyField::topics]
    }

    async fn next(
        &self,
        _: &NodeCtx<JourneyStore>,
    ) -> Option<Vec<Box<dyn TaskNode<JourneyStore>>>> {
        Some(vec![Box::new(GenerateJourney)])
    }
}
