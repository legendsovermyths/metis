pub mod nodes;

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::{
    app::{
        explanation::{artifact::ExplanationArtifacts, progress::ExplanationProgress, Explanation},
        resource::resource::Resource,
    },
    db::repo::{task::TaskRecord, Repository},
    error::Result,
    task::{
        ctx::NodeCtx,
        gaurd::TaskGaurd,
        node::TaskNode,
        progress::TaskStatus,
        store::{require, Store},
        task::Task,
        tasks::create_explanation::nodes::load_material::LoadMaterial,
    },
    task_store,
};

#[derive(Deserialize)]
pub struct CreateExplanationParams {
    problem_resource_id: i64,
    solution_resource_id: i64,
    #[serde(default)]
    notes: String,
}

impl TaskGaurd for CreateExplanationParams {}

task_store! {
    #[derive(Serialize, Deserialize)]
    pub struct ExplanationStore / ExplanationField {
        pub problem: Resource,
        pub solution: Resource,
        pub notes: String,
        pub explanation_dir: String,
        pub reference_material: String,
        pub discovery: Explanation,
    }
}

pub struct CreateExplanation {
    params: CreateExplanationParams,
    identity: String,
    status: TaskStatus,
    ctx: NodeCtx<ExplanationStore>,
}

impl CreateExplanation {
    pub fn new(id: String, params: Value) -> Result<Self> {
        Self::build(id, params, Value::Null, TaskStatus::Pending)
    }

    pub fn from_row(record: TaskRecord) -> Result<Self> {
        Self::build(record.id, record.params, record.store, record.status)
    }

    fn build(id: String, params: Value, store: Value, status: TaskStatus) -> Result<Self> {
        let params: CreateExplanationParams = serde_json::from_value(params)?;
        Ok(Self {
            identity: params.identity().unwrap_or_default(),
            params,
            status,
            ctx: NodeCtx::new(id, store, Self::commit)?,
        })
    }
}

#[async_trait]
impl Task<ExplanationStore> for CreateExplanation {
    fn name(&self) -> &str {
        "create_explanation"
    }

    fn identity(&self) -> &str {
        &self.identity
    }

    fn entry(&self) -> Vec<Box<dyn TaskNode<ExplanationStore>>> {
        vec![Box::new(LoadMaterial)]
    }

    fn context(&self) -> NodeCtx<ExplanationStore> {
        self.ctx.clone()
    }

    fn status(&self) -> TaskStatus {
        self.status
    }

    async fn prepare(&self) -> Result<()> {
        let problem =
            Repository::<Resource>::find_by_id(&self.params.problem_resource_id)?.escape();
        let solution =
            Repository::<Resource>::find_by_id(&self.params.solution_resource_id)?.escape();
        let notes = self.params.notes.clone();
        self.ctx
            .write(|s| {
                s.problem = Some(problem);
                s.solution = Some(solution);
                s.notes = Some(notes);
            })
            .await;
        Ok(())
    }

    fn commit(store: &ExplanationStore) -> Result<()> {
        let problem = require(&store.problem, "problem")?;
        let explanation = require(&store.discovery, "discovery")?;
        let created_at = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs() as i64;
        Repository::<ExplanationArtifacts>::create(ExplanationArtifacts {
            id: None,
            title: problem.title,
            explanation_directory: require(&store.explanation_dir, "explanation_dir")?,
            explanation,
            folder_id: None,
            created_at,
            progress: ExplanationProgress::new(0),
            generation_progress: ExplanationProgress::new(0),
            tutor_notes: require(&store.notes, "notes")?,
        })?;
        Ok(())
    }
}
