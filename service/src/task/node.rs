use async_trait::async_trait;

use crate::{
    error::Result,
    task::{ctx::NodeCtx, store::Store},
};

#[async_trait]
pub trait TaskNode<S: Store>: Send + Sync {
    fn is_ready(&self, _ctx: &S) -> bool {
        true
    }
    async fn execute(&self, ctx: &NodeCtx<S>) -> Result<()>;
    fn key(&self) -> &str;
    fn outputs(&self, ctx: &NodeCtx<S>) -> &[S::Field];
    async fn next(&self, ctx: &NodeCtx<S>) -> Option<Vec<Box<dyn TaskNode<S>>>>;
    async fn is_done(&self, ctx: &NodeCtx<S>) -> bool {
        ctx.read(|s| {
            let outputs = self.outputs(ctx);
            !outputs.is_empty() && outputs.iter().all(|f| s.is_set(*f))
        })
        .await
    }
    fn retries(&self) -> usize {
        3
    }
}
