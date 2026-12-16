use async_trait::async_trait;

use crate::{
    error::Result,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::require,
        tasks::create_journey::{JourneyField, JourneyStore},
    },
    utils::journey::create_topic_map,
};

pub struct CreateTopicMap;

#[async_trait]
impl TaskNode<JourneyStore> for CreateTopicMap {
    async fn execute(&self, ctx: &NodeCtx<JourneyStore>) -> Result<()> {
        let journey_dir = ctx.read(|s| require(&s.journey_dir, "journey_dir")).await?;
        let journey = ctx.read(|s| require(&s.journey, "journey")).await?;
        let _ = create_topic_map(&journey_dir, &journey).await?;
        ctx.write(|s| s.topic_map = Some(true)).await;
        Ok(())
    }

    fn key(&self) -> &str {
        "create_topic_map"
    }

    fn outputs(&self, _: &NodeCtx<JourneyStore>) -> &[JourneyField] {
        &[JourneyField::topic_map]
    }

    async fn next(
        &self,
        _: &NodeCtx<JourneyStore>,
    ) -> Option<Vec<Box<dyn TaskNode<JourneyStore>>>> {
        None
    }
}
