use std::sync::Arc;

use serde_json::Value;
use tauri::AppHandle;

use crate::{
    db::repo::task::{TaskRecord, TasksRepo},
    error::{MetisError, Result},
    task::{
        events,
        progress::TaskStatus,
        store::Store,
        task::Task,
        task_type::TaskType,
        tasks::{
            cleanup::CleanUp, create_explanation::CreateExplanation, create_journey::CreateJourney,
            draft_dialogues::DraftDialogues,
        },
    },
};

pub struct TaskMangager;

impl TaskMangager {
    pub fn new(app_handle: AppHandle) -> Arc<Self> {
        events::init(app_handle);
        Arc::new(TaskMangager)
    }

    pub async fn dispatch(&self, task_type: TaskType, params: Value) -> Result<String> {
        let id = uuid::Uuid::new_v4().to_string();
        match task_type {
            TaskType::CreateJourney => {
                Self::launch(CreateJourney::new(id, params.clone())?, params).await
            }
            TaskType::CreateExplanation => {
                Self::launch(CreateExplanation::new(id, params.clone())?, params).await
            }
            TaskType::DraftDialogue => {
                Self::launch(DraftDialogues::new(id, params.clone())?, params).await
            }
            TaskType::Cleanup => Self::launch(CleanUp::new(id)?, params).await,
        }
    }

    pub async fn resume(&self) -> Result<()> {
        for record in TasksRepo::list_active()? {
            let id = record.id.clone();
            if let Err(err) = Self::resume_record(record).await {
                crate::error!("[task {id}] failed to resume: {err}");
                TasksRepo::mark_failed(&id, err.to_string())?;
            }
        }
        self.dispatch(TaskType::Cleanup, Value::Null).await?;
        Ok(())
    }
    pub async fn retry(id: &str) -> Result<()> {
        let mut record = TasksRepo::find(id)?;
        if record.status != TaskStatus::Failed {
            return Err(MetisError::ParamsError(
                "only failed tasks can be retried".to_string(),
            ));
        }
        if let Some(identity) = &record.identity {
            if !TasksRepo::dedup(identity)? {
                return Err(MetisError::ParamsError(
                    "another run of this task is already active".to_string(),
                ));
            }
        }
        TasksRepo::mark_running(id)?;
        record.status = TaskStatus::Running;
        Self::resume_record(record).await
    }

    async fn launch<S: Store, T: Task<S> + Sync>(task: T, params: Value) -> Result<String> {
        let identity = task.identity().to_string();
        if !TasksRepo::dedup(&identity)? {
            return Ok(String::new());
        }
        let id = task.context().task_id().to_string();
        TasksRepo::insert(&TaskRecord::new(
            id.clone(),
            task.name().to_string(),
            params,
            (!identity.is_empty()).then_some(identity),
        ))?;
        if let Err(err) = Self::run(&task, true).await {
            TasksRepo::mark_failed(&id, err.to_string())?;
            return Err(err);
        }
        Ok(id)
    }

    async fn resume_record(record: TaskRecord) -> Result<()> {
        let pending = record.status == TaskStatus::Pending;
        let task_type = TaskType::try_from(record.name.as_str()).map_err(|_| {
            MetisError::InternalDataError("the task name does not match any task type".to_string())
        })?;
        match task_type {
            TaskType::CreateJourney => Self::run(&CreateJourney::from_row(record)?, pending).await,
            TaskType::CreateExplanation => {
                Self::run(&CreateExplanation::from_row(record)?, pending).await
            }
            TaskType::DraftDialogue => Self::run(&DraftDialogues::from_row(record)?, pending).await,
            TaskType::Cleanup => Self::run(&CleanUp::from_row(record)?, pending).await,
        }
    }

    async fn run<S: Store, T: Task<S> + Sync>(task: &T, pending: bool) -> Result<()> {
        if pending {
            task.prepare().await?;
            TasksRepo::mark_running(task.context().task_id())?;
        }
        task.start().await;
        Ok(())
    }
}
