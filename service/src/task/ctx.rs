use std::sync::Arc;

use serde_json::{json, Value};
use tokio::sync::{Mutex, MutexGuard, RwLock};

use crate::{
    db::{persistence::guard::PersistentGuard, repo::task::TasksRepo},
    error::Result,
    task::{
        events,
        graph::{NodeGraph, NodeStatus},
        node::TaskNode,
        pool::TASKPOOL,
        runnable::Scheduled,
        store::Store,
    },
};

pub struct NodeCtx<S> {
    task_id: String,
    store: Arc<RwLock<S>>,
    graph: Arc<Mutex<NodeGraph>>,
    commit: fn(&S) -> Result<()>,
}

impl<S: Store> NodeCtx<S> {
    pub fn new(task_id: String, store: Value, commit: fn(&S) -> Result<()>) -> Result<Self> {
        let mut store: S = if store.is_null() {
            S::default()
        } else {
            serde_json::from_value(store)?
        };
        store.bind(&task_id);
        Ok(Self {
            graph: Arc::new(Mutex::new(NodeGraph::new(&task_id))),
            store: Arc::new(RwLock::new(store)),
            task_id,
            commit,
        })
    }

    pub(crate) async fn finish(
        &self,
        key: &str,
        next: Option<Vec<Box<dyn TaskNode<S>>>>,
        status: NodeStatus,
    ) {
        self.mark(key, status).await;
        self.schedule(Some(key), next).await;
        self.release().await;
    }

    pub fn task_id(&self) -> &str {
        &self.task_id
    }
    pub async fn read<R>(&self, f: impl FnOnce(&S) -> R) -> R {
        f(&*self.store.read().await)
    }
    pub async fn write(&self, f: impl FnOnce(&mut S)) {
        f(&mut PersistentGuard {
            inner: self.store.write().await,
        });
    }
    async fn graph(&self) -> PersistentGuard<MutexGuard<'_, NodeGraph>> {
        PersistentGuard {
            inner: self.graph.lock().await,
        }
    }

    pub(crate) async fn schedule(
        &self,
        parent: Option<&str>,
        nodes: Option<Vec<Box<dyn TaskNode<S>>>>,
    ) {
        let Some(nodes) = nodes else { return };
        let ready = {
            let mut graph = self.graph().await;
            let store = self.store.read().await;
            graph.admit(parent, nodes, &store)
        };
        for node in ready {
            TASKPOOL
                .enqueue(Box::new(Scheduled {
                    ctx: self.clone(),
                    node,
                }))
                .await;
        }
    }

    pub(crate) async fn attempt(&self, key: &str) {
        self.graph().await.node(key).attempts += 1;
    }

    pub(crate) async fn mark(&self, key: &str, status: NodeStatus) {
        self.graph().await.mark(key, status);
    }

    pub(crate) async fn last_failed(&self, key: &str, error: &str) {
        self.graph().await.node(key).last_error = Some(error.into());
    }

    pub(crate) async fn release(&self) {
        let outcome = self.graph.lock().await.release();
        match outcome {
            None => {}
            Some(Err(error)) => self.fail(error),
            Some(Ok(())) => {
                let committed = (self.commit)(&*self.store.read().await);
                match committed.and_then(|_| TasksRepo::mark_complete(&self.task_id)) {
                    Ok(_) => events::emit("task:done", json!({ "task_id": self.task_id })),
                    Err(err) => self.fail(err.to_string()),
                }
            }
        }
    }

    fn fail(&self, error: String) {
        if let Err(err) = TasksRepo::mark_failed(&self.task_id, error) {
            crate::error!("[task {}] failed to mark failed: {err}", self.task_id);
        }
        events::emit("task:error", self.task_id.clone());
    }
}

impl<S> Clone for NodeCtx<S> {
    fn clone(&self) -> Self {
        NodeCtx {
            task_id: self.task_id.clone(),
            store: Arc::clone(&self.store),
            graph: Arc::clone(&self.graph),
            commit: self.commit,
        }
    }
}
