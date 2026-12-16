use std::time::{SystemTime, UNIX_EPOCH};

use dborm::DbRow;
use serde::Serialize;
use serde_json::{json, Value};

use crate::{
    db::{object::FromDbRow, persistence::Persistent, repo::Repository},
    error::{MetisError, Result},
    task::{events, graph, progress::TaskStatus},
};

fn now_secs() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_secs() as i64
}

#[derive(Debug, Clone, Serialize, DbRow)]
#[db(table = "background_tasks")]
pub struct TaskRecord {
    #[db(id, assigned)]
    pub id: String,
    pub name: String,
    pub status: TaskStatus,
    #[db(json)]
    pub params: Value,
    #[db(json)]
    pub store: Value,
    #[db(json)]
    pub graph: Value,
    pub error: Option<String>,
    pub identity: Option<String>,
    #[db(insert_only)]
    pub created_at: i64,
    pub updated_at: i64,
}

impl TaskRecord {
    pub fn new(id: String, name: String, params: Value, identity: Option<String>) -> Self {
        let ts = now_secs();
        TaskRecord {
            id,
            name,
            status: TaskStatus::Pending,
            params,
            store: Value::Null,
            graph: Value::Null,
            error: None,
            identity,
            created_at: ts,
            updated_at: ts,
        }
    }
}

impl FromDbRow for TaskRecord {
    type DbRow = TaskRecord;

    fn from_row_type(record: TaskRecord) -> Result<Self> {
        Ok(record)
    }

    fn into_row_type(&self) -> TaskRecord {
        TaskRecord {
            updated_at: now_secs(),
            ..self.clone()
        }
    }
}

pub struct TasksRepo;

impl TasksRepo {
    pub fn dedup(identity: &str) -> Result<bool> {
        if identity.is_empty() {
            return Ok(true);
        }
        Ok(!Repository::<TaskRecord>::exists(
            "identity = ?1 AND status IN ('pending', 'running')",
            rusqlite::params![identity],
        )?)
    }

    pub fn list_active() -> Result<Vec<TaskRecord>> {
        Ok(Repository::<TaskRecord>::query(
            "SELECT * FROM background_tasks
             WHERE status IN ('pending', 'running')
             ORDER BY created_at ASC",
            &[],
        )?
        .into_iter()
        .map(Persistent::escape)
        .collect())
    }

    pub fn list_recent(limit: i64) -> Result<Vec<TaskRecord>> {
        Ok(Repository::<TaskRecord>::query(
            "SELECT * FROM background_tasks
             ORDER BY created_at DESC
             LIMIT ?1",
            &[&limit],
        )?
        .into_iter()
        .map(Persistent::escape)
        .collect())
    }

    pub fn find(id: &str) -> Result<TaskRecord> {
        Ok(Repository::<TaskRecord>::find_by_id(&id.to_string())?.escape())
    }

    pub fn insert(record: &TaskRecord) -> Result<()> {
        Repository::<TaskRecord>::insert(record)
    }

    pub fn save_store(id: &str, store: Value) -> Result<()> {
        Repository::<TaskRecord>::update_where(
            "store = ?1, updated_at = ?2",
            "id = ?3",
            rusqlite::params![store.to_string(), now_secs(), id],
        )?;
        events::emit("task:update", json!({ "task_id": id }));
        Ok(())
    }

    pub fn save_graph(id: &str, graph: Value) -> Result<()> {
        Repository::<TaskRecord>::update_where(
            "graph = ?1, updated_at = ?2",
            "id = ?3",
            rusqlite::params![graph.to_string(), now_secs(), id],
        )?;
        events::emit("task:update", json!({ "task_id": id }));
        Ok(())
    }

    pub fn mark_running(id: &str) -> Result<()> {
        let mut task = Repository::<TaskRecord>::find_by_id(&id.to_string())?;
        let mut writer = task.write();
        writer.status = TaskStatus::Running;
        writer.error = None;
        drop(writer);
        events::emit("task:update", json!({ "task_id": id }));
        Ok(())
    }

    pub fn prune(before: i64) -> Result<i64> {
        let predicate = "status = 'completed' AND updated_at < ?1";
        let count = Repository::<TaskRecord>::count(predicate, rusqlite::params![before])?;
        Repository::<TaskRecord>::delete_where(predicate, rusqlite::params![before])?;
        Ok(count)
    }

    pub fn delete(id: &str) -> Result<()> {
        let task = Self::find(id)?;
        if matches!(task.status, TaskStatus::Pending | TaskStatus::Running) {
            return Err(MetisError::ParamsError(
                "cannot delete a pending or running task".to_string(),
            ));
        }
        Repository::<TaskRecord>::delete(&id.to_string())
    }

    pub fn mark_complete(id: &str) -> Result<()> {
        let mut task = Repository::<TaskRecord>::find_by_id(&id.to_string())?;
        task.write().status = TaskStatus::Completed;
        Ok(())
    }

    pub fn mark_failed(id: &str, error: String) -> Result<()> {
        let mut task = Repository::<TaskRecord>::find_by_id(&id.to_string())?;
        let mut writer = task.write();
        writer.status = TaskStatus::Failed;
        writer.error = Some(error);
        Ok(())
    }
}
