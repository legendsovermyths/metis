use async_trait::async_trait;

use crate::{
    app::{dialogue::kind::DialogueKind, journey::ArcTopic, resource::resource::ResourceType},
    error::Result,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::require,
        tasks::create_journey::{
            nodes::create_topic_map::CreateTopicMap, JourneyField, JourneyStore,
        },
    },
    utils::journey::generate_journey,
};

pub struct GenerateJourney;

#[async_trait]
impl TaskNode<JourneyStore> for GenerateJourney {
    async fn execute(&self, ctx: &NodeCtx<JourneyStore>) -> Result<()> {
        let topics = ctx.read(|s| require(&s.topics, "topics")).await?;
        let resource = ctx.read(|s| require(&s.resource, "resource")).await?;
        let mut journey = generate_journey(topics).await?;
        if let ResourceType::TextBook(_) = resource.resource_type {
            for arc in journey.arcs.iter_mut() {
                arc.topics.push(ArcTopic {
                    name: "Problems".into(),
                    mode: None,
                    generation_kind: DialogueKind::Question,
                });
            }
        }
        ctx.write(|s| s.journey = Some(journey)).await;
        Ok(())
    }

    fn key(&self) -> &str {
        "generate_journey"
    }

    fn outputs(&self, _: &NodeCtx<JourneyStore>) -> &[JourneyField] {
        &[JourneyField::journey]
    }

    async fn next(
        &self,
        _: &NodeCtx<JourneyStore>,
    ) -> Option<Vec<Box<dyn TaskNode<JourneyStore>>>> {
        Some(vec![Box::new(CreateTopicMap)])
    }
}
