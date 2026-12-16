use std::collections::BTreeMap;

use async_trait::async_trait;

use crate::{
    error::Result,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::{has_index, indexed, require},
        tasks::draft_dialogues::{
            audio_renderer::{AudioRenderer, AudioRendererInput},
            DialogueField, DialogueStore,
        },
    },
    utils::dialogue::finalize_parts_and_segments,
};

pub struct Finalize {
    idx: usize,
    key: String,
}

impl Finalize {
    pub fn new(idx: usize) -> Self {
        Self {
            idx,
            key: format!("finalize/{idx}"),
        }
    }
}

#[async_trait]
impl TaskNode<DialogueStore> for Finalize {
    async fn execute(&self, ctx: &NodeCtx<DialogueStore>) -> Result<()> {
        let draft = ctx.read(|s| indexed(&s.drafts, self.idx, "drafts")).await?;
        let curated = ctx
            .read(|s| indexed(&s.curations, self.idx, "curations"))
            .await?;
        let enhanced = ctx
            .read(|s| indexed(&s.enhancements, self.idx, "enhancements"))
            .await?;
        let directory = ctx
            .read(|s| require(&s.parent, "parent"))
            .await?
            .directory();
        let audio_renderer = AudioRenderer::new();

        let (final_parts, final_segments) =
            finalize_parts_and_segments(enhanced.parts, enhanced.segments, &enhanced.blackboard);

        let segments = audio_renderer
            .render(AudioRendererInput {
                segments: final_segments,
                directory,
            })
            .await?
            .segments;

        let mut dialogue = draft.dialogue;
        let mut blackboard = enhanced.blackboard;
        blackboard.elements = final_parts;

        dialogue.blackboard = blackboard;
        dialogue.segments = segments;
        dialogue.content = curated.dialogue;
        dialogue.is_ready = true;

        ctx.write(|s| {
            s.composed
                .get_or_insert_with(BTreeMap::new)
                .insert(self.idx, dialogue);
        })
        .await;
        Ok(())
    }

    fn key(&self) -> &str {
        &self.key
    }

    fn outputs(&self, _: &NodeCtx<DialogueStore>) -> &[DialogueField] {
        &[]
    }

    async fn next(
        &self,
        _: &NodeCtx<DialogueStore>,
    ) -> Option<Vec<Box<dyn TaskNode<DialogueStore>>>> {
        None
    }

    async fn is_done(&self, ctx: &NodeCtx<DialogueStore>) -> bool {
        ctx.read(|s| has_index(&s.composed, self.idx)).await
    }
}
