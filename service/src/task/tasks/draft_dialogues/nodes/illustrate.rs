use std::collections::BTreeMap;

use async_trait::async_trait;

use crate::{
    error::Result,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::require,
        tasks::draft_dialogues::{
            has_index,
            illustrator::{IllustrationRequest, Illustrator},
            indexed,
            nodes::enhance::Enhance,
            DialogueField, DialogueStore,
        },
    },
};

pub struct Illustrate {
    idx: usize,
    key: String,
}

impl Illustrate {
    pub fn new(idx: usize) -> Self {
        Self {
            idx,
            key: format!("illustrate/{idx}"),
        }
    }
}

#[async_trait]
impl TaskNode<DialogueStore> for Illustrate {
    async fn execute(&self, ctx: &NodeCtx<DialogueStore>) -> Result<()> {
        let draft = ctx.read(|s| indexed(&s.drafts, self.idx, "drafts")).await?;
        let curated = ctx
            .read(|s| indexed(&s.curations, self.idx, "curations"))
            .await?;
        let directory = ctx
            .read(|s| require(&s.parent, "parent"))
            .await?
            .directory();
        let mut illustrator = Illustrator::new();
        let illustration = illustrator
            .illustrate(IllustrationRequest {
                dialogue: &draft.dialogue.content,
                instruction: &draft.dialogue.blackboard.description,
                directory: &directory,
                parts: &curated.parts,
            })
            .await?;
        ctx.write(|s| {
            s.illustrations
                .get_or_insert_with(BTreeMap::new)
                .insert(self.idx, illustration);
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
        Some(vec![Box::new(Enhance::new(self.idx))])
    }

    async fn is_done(&self, ctx: &NodeCtx<DialogueStore>) -> bool {
        ctx.read(|s| has_index(&s.illustrations, self.idx)).await
    }
}
