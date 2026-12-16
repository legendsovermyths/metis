use std::collections::BTreeMap;

use async_trait::async_trait;

use crate::{
    error::Result,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::require,
        tasks::draft_dialogues::{
            enhancer::{Enhancer, EnhancerRequest},
            has_index, indexed,
            nodes::finalize::Finalize,
            DialogueField, DialogueStore,
        },
    },
};

pub struct Enhance {
    idx: usize,
    key: String,
}

impl Enhance {
    pub fn new(idx: usize) -> Self {
        Self {
            idx,
            key: format!("enhance/{idx}"),
        }
    }
}

#[async_trait]
impl TaskNode<DialogueStore> for Enhance {
    async fn execute(&self, ctx: &NodeCtx<DialogueStore>) -> Result<()> {
        let draft = ctx.read(|s| indexed(&s.drafts, self.idx, "drafts")).await?;
        let curated = ctx
            .read(|s| indexed(&s.curations, self.idx, "curations"))
            .await?;
        let illustration = ctx
            .read(|s| indexed(&s.illustrations, self.idx, "illustrations"))
            .await?;
        let directory = ctx
            .read(|s| require(&s.parent, "parent"))
            .await?
            .directory();
        let mut enhancer = Enhancer::new();
        let enhanced = enhancer
            .enhance(EnhancerRequest {
                source_code: illustration.source_code.as_deref(),
                library: illustration.library.as_deref(),
                fallback_blackboard: illustration.blackboard,
                parts: curated.parts,
                segments: curated.segments,
                dialogue: &curated.dialogue,
                instruction: &draft.dialogue.blackboard.description,
                title: &draft.dialogue.heading,
                chapter_dir: &directory,
            })
            .await?;
        ctx.write(|s| {
            s.enhancements
                .get_or_insert_with(BTreeMap::new)
                .insert(self.idx, enhanced);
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
        Some(vec![Box::new(Finalize::new(self.idx))])
    }

    async fn is_done(&self, ctx: &NodeCtx<DialogueStore>) -> bool {
        ctx.read(|s| has_index(&s.enhancements, self.idx)).await
    }
}
