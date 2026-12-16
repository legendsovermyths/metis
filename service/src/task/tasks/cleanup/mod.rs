pub mod nodes;

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::{
    db::repo::task::TaskRecord,
    error::Result,
    task::{
        ctx::NodeCtx, node::TaskNode, progress::TaskStatus, store::Store, task::Task,
        tasks::cleanup::nodes::prune::Prune,
    },
    task_store,
};

pub struct CleanUp {
    ctx: NodeCtx<CleanUpStore>,
    status: TaskStatus,
}

task_store! {
    #[derive(Deserialize, Serialize)]
    pub struct CleanUpStore / CleanUpField {
        pub deleted: i64,
        pub last_checked: i64,
    }
}

impl CleanUp {
    pub fn new(id: String) -> Result<Self> {
        Self::build(id, Value::Null, TaskStatus::Pending)
    }

    pub fn from_row(record: TaskRecord) -> Result<Self> {
        Self::build(record.id, record.store, record.status)
    }

    fn build(id: String, store: Value, status: TaskStatus) -> Result<Self> {
        Ok(Self {
            ctx: NodeCtx::new(id, store, Self::commit)?,
            status,
        })
    }
}

#[async_trait]
impl Task<CleanUpStore> for CleanUp {
    fn name(&self) -> &str {
        "cleanup"
    }
    fn identity(&self) -> &str {
        "clean_up"
    }
    fn entry(&self) -> Vec<Box<dyn TaskNode<CleanUpStore>>> {
        vec![Box::new(Prune)]
    }
    fn context(&self) -> NodeCtx<CleanUpStore> {
        self.ctx.clone()
    }
    fn status(&self) -> TaskStatus {
        self.status
    }
    async fn prepare(&self) -> Result<()> {
        Ok(())
    }
    fn commit(_: &CleanUpStore) -> Result<()> {
        Ok(())
    }
}
