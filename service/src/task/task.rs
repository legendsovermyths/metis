use async_trait::async_trait;

use crate::{
    error::Result,
    task::{ctx::NodeCtx, node::TaskNode, progress::TaskStatus, store::Store},
};

#[async_trait]
pub trait Task<S: Send + Sync + Store + 'static> {
    fn name(&self) -> &str;
    fn identity(&self) -> &str;
    fn entry(&self) -> Vec<Box<dyn TaskNode<S>>>;
    fn context(&self) -> NodeCtx<S>;
    fn status(&self) -> TaskStatus;
    async fn prepare(&self) -> Result<()>;
    fn commit(store: &S) -> Result<()>
    where
        Self: Sized;
    async fn start(&self) {
        let context = self.context();
        context.schedule(None, Some(self.entry())).await;
    }
}
