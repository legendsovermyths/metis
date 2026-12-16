use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::{
    app::AppContext,
    db::repo::task::{TaskRecord, TasksRepo},
    service::handler::BoxFuture,
    task::{
        graph::{NodeGraph, NodeStatus},
        progress::TaskStatus,
    },
};

const RECENT_TASKS_LIMIT: i64 = 50;

#[derive(Deserialize)]
pub struct ListTasksParams;

#[derive(Serialize, Default)]
struct NodeCounts {
    total: usize,
    waiting: usize,
    queued: usize,
    running: usize,
    done: usize,
    skipped: usize,
    failed: usize,
}

#[derive(Serialize)]
struct TaskSummary {
    id: String,
    name: String,
    status: TaskStatus,
    params: Value,
    error: Option<String>,
    identity: Option<String>,
    created_at: i64,
    updated_at: i64,
    nodes: NodeCounts,
    running: Vec<String>,
}

impl From<TaskRecord> for TaskSummary {
    fn from(record: TaskRecord) -> Self {
        let graph: NodeGraph = serde_json::from_value(record.graph).unwrap_or_default();
        let mut nodes = NodeCounts::default();
        let mut running = Vec::new();
        for (key, node) in &graph.nodes {
            nodes.total += 1;
            match node.status {
                NodeStatus::Waiting => nodes.waiting += 1,
                NodeStatus::Queued => nodes.queued += 1,
                NodeStatus::Running => {
                    nodes.running += 1;
                    running.push(key.clone());
                }
                NodeStatus::Done => nodes.done += 1,
                NodeStatus::Skipped => nodes.skipped += 1,
                NodeStatus::Failed(_) => nodes.failed += 1,
            }
        }
        TaskSummary {
            id: record.id,
            name: record.name,
            status: record.status,
            params: record.params,
            error: record.error,
            identity: record.identity,
            created_at: record.created_at,
            updated_at: record.updated_at,
            nodes,
            running,
        }
    }
}

pub fn list_tasks(_: ListTasksParams, _context: &AppContext) -> BoxFuture<'_> {
    Box::pin(async move {
        let tasks: Vec<TaskSummary> = TasksRepo::list_recent(RECENT_TASKS_LIMIT)?
            .into_iter()
            .map(TaskSummary::from)
            .collect();
        Ok(serde_json::to_value(tasks)?.into())
    })
}
