use std::time::Duration;

use async_trait::async_trait;
use chrono::Utc;

use crate::{
    db::repo::task::TasksRepo,
    error::Result,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        tasks::cleanup::{CleanUpField, CleanUpStore},
    },
};

const RETENTION_SECS: i64 = 5 * 24 * 60 * 60;
const CHECK_EVERY: Duration = Duration::from_secs(60 * 60);

pub struct Prune;

#[async_trait]
impl TaskNode<CleanUpStore> for Prune {
    async fn execute(&self, ctx: &NodeCtx<CleanUpStore>) -> Result<()> {
        loop {
            let now = Utc::now().timestamp();
            let last_checked = ctx.read(|s| s.last_checked.unwrap_or(0)).await;
            if now - last_checked >= RETENTION_SECS {
                let deleted = TasksRepo::prune(now - RETENTION_SECS)?;
                ctx.write(|s| {
                    s.deleted = Some(s.deleted.unwrap_or(0) + deleted);
                    s.last_checked = Some(now);
                })
                .await;
            }
            tokio::time::sleep(CHECK_EVERY).await;
        }
    }

    fn key(&self) -> &str {
        "prune"
    }

    fn outputs(&self, _: &NodeCtx<CleanUpStore>) -> &[CleanUpField] {
        &[]
    }

    async fn next(
        &self,
        _: &NodeCtx<CleanUpStore>,
    ) -> Option<Vec<Box<dyn TaskNode<CleanUpStore>>>> {
        None
    }
}
