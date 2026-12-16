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
            indexed, DialogueField, DialogueStore,
        },
    },
};

pub struct ComposeQuestion {
    idx: usize,
    key: String,
}

impl ComposeQuestion {
    pub fn new(idx: usize) -> Self {
        Self {
            idx,
            key: format!("compose_question/{idx}"),
        }
    }
}

#[async_trait]
impl TaskNode<DialogueStore> for ComposeQuestion {
    async fn execute(&self, ctx: &NodeCtx<DialogueStore>) -> Result<()> {
        let draft = ctx.read(|s| indexed(&s.drafts, self.idx, "drafts")).await?;
        let directory = ctx
            .read(|s| require(&s.parent, "parent"))
            .await?
            .directory();
        let mut dialogue = draft.dialogue;
        let content = dialogue.content.clone();
        let instruction = dialogue.blackboard.description.clone();

        let needs_figure =
            !instruction.trim().is_empty() && !instruction.eq_ignore_ascii_case("clear");

        if needs_figure {
            let mut illustrator = Illustrator::new();
            let illustration = illustrator
                .illustrate(IllustrationRequest {
                    dialogue: &content,
                    instruction: &instruction,
                    directory: &directory,
                    parts: &[],
                })
                .await?;
            dialogue.blackboard = illustration.blackboard;
        }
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
