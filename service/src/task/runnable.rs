use async_trait::async_trait;

use crate::{
    error::Result,
    task::{ctx::NodeCtx, graph::NodeStatus, node::TaskNode, store::Store},
};

pub(crate) struct Scheduled<S> {
    pub(crate) ctx: NodeCtx<S>,
    pub(crate) node: Box<dyn TaskNode<S>>,
}

#[async_trait]
pub trait Runnable: Send {
    async fn run(self: Box<Self>) -> Result<()>;
}

#[async_trait]
impl<S: Send + Sync + Store + 'static> Runnable for Scheduled<S> {
    async fn run(self: Box<Self>) -> Result<()> {
        let status = if self.node.is_done(&self.ctx).await {
            NodeStatus::Skipped
        } else {
            let mut status = NodeStatus::Failed(String::new());
            self.ctx.mark(self.node.key(), NodeStatus::Running).await;
            for _ in 0..self.node.retries().max(1) {
                self.ctx.attempt(self.node.key()).await;
                let result = self.node.execute(&self.ctx).await;
                match result {
                    Ok(_) => {
                        status = NodeStatus::Done;
                        break;
                    }
                    Err(err) => {
                        self.ctx
                            .last_failed(self.node.key(), &err.to_string())
                            .await;
                        status = NodeStatus::Failed(err.to_string())
                    }
                }
            }
            status
        };
        let next = self.node.next(&self.ctx).await;
        self.ctx.finish(self.node.key(), next, status).await;

        Ok(())
    }
}
