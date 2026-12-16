use std::collections::HashMap;

use chrono::Utc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::{
    db::{persistence::Persist, repo::task::TasksRepo},
    error::Result,
    task::{node::TaskNode, store::Store},
};

#[derive(Default, Serialize, Deserialize)]
pub struct NodeGraph {
    #[serde(skip)]
    task_id: String,
    pub(crate) nodes: HashMap<String, NodeRecord>,
    pub(crate) failed: bool,
    pub(crate) active: usize,
}

#[derive(Clone, Serialize, Deserialize)]
pub enum NodeStatus {
    Waiting,
    Queued,
    Running,
    Skipped,
    Failed(String),
    Done,
}

#[derive(Serialize, Deserialize)]
pub struct NodeRecord {
    pub node_id: String,
    pub status: NodeStatus,
    pub parents: Vec<String>,
    pub attempts: usize,
    pub started_at: Option<u64>,
    pub ended_at: Option<u64>,
    pub last_error: Option<String>,
}

impl NodeRecord {
    pub(crate) fn waiting() -> Self {
        Self {
            node_id: Uuid::new_v4().to_string(),
            status: NodeStatus::Waiting,
            parents: vec![],
            attempts: 0,
            started_at: None,
            ended_at: None,
            last_error: None,
        }
    }
}

impl NodeGraph {
    pub(crate) fn new(task_id: &str) -> Self {
        Self {
            task_id: task_id.to_string(),
            ..Default::default()
        }
    }

    pub(crate) fn node(&mut self, key: &str) -> &mut NodeRecord {
        self.nodes
            .entry(key.to_string())
            .or_insert_with(NodeRecord::waiting)
    }

    pub(crate) fn mark(&mut self, key: &str, status: NodeStatus) {
        let now = Some(Utc::now().timestamp() as u64);
        let record = self.node(key);
        match status {
            NodeStatus::Done => record.ended_at = now,
            NodeStatus::Failed(_) => record.ended_at = now,
            NodeStatus::Running => record.started_at = now,
            _ => {}
        }
        let failed = matches!(status, NodeStatus::Failed(_));
        record.status = status;
        self.failed |= failed;
    }

    pub(crate) fn admit<S: Store>(
        &mut self,
        parent: Option<&str>,
        nodes: Vec<Box<dyn TaskNode<S>>>,
        store: &S,
    ) -> Vec<Box<dyn TaskNode<S>>> {
        let mut ready = Vec::new();
        for node in nodes {
            let failed = self.failed;
            let record = self.node(node.key());
            if let Some(p) = parent {
                record.parents.push(p.into());
            }
            if failed || !matches!(record.status, NodeStatus::Waiting) || !node.is_ready(store) {
                continue;
            }
            record.status = NodeStatus::Queued;
            self.active += 1;
            ready.push(node);
        }
        ready
    }

    pub(crate) fn release(&mut self) -> Option<std::result::Result<(), String>> {
        self.active -= 1;
        if self.active > 0 {
            return None;
        }
        if self.failed {
            let error = self
                .nodes
                .iter()
                .find_map(|(key, r)| match &r.status {
                    NodeStatus::Failed(err) => Some(format!("{key}: {err}")),
                    _ => None,
                })
                .unwrap_or_default();
            return Some(Err(error));
        }
        if self
            .nodes
            .values()
            .any(|r| matches!(r.status, NodeStatus::Waiting))
        {
            return Some(Err("task stalled with nodes still waiting".to_string()));
        }
        Some(Ok(()))
    }
}

impl Persist for NodeGraph {
    fn persist(&self) -> Result<()> {
        TasksRepo::save_graph(&self.task_id, serde_json::to_value(self)?)
    }
}
