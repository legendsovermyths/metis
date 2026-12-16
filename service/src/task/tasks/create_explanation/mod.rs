pub mod material;
pub mod nodes;

use std::collections::BTreeMap;

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::{
    app::explanation::{
        artifact::ExplanationArtifacts, progress::ExplanationProgress, Explanation,
        ExplanationSource, Lesson,
    },
    db::repo::{appdata::AppDataRepo, task::TaskRecord, Repository},
    error::{MetisError, Result},
    task::{
        ctx::NodeCtx,
        gaurd::TaskGaurd,
        node::TaskNode,
        progress::TaskStatus,
        store::{require, Store},
        task::Task,
        tasks::create_explanation::{
            material::{LessonPlan, Outline},
            nodes::{
                load_document::LoadDocument, load_problem::LoadProblem, outline::DraftOutline,
            },
        },
    },
    task_store,
};

#[derive(Clone, Serialize, Deserialize)]
pub struct CreateExplanationParams {
    pub source: ExplanationSource,
    #[serde(default)]
    pub notes: String,
}

impl TaskGaurd for CreateExplanationParams {
    fn identity(&self) -> Option<String> {
        Some(match &self.source {
            ExplanationSource::Problem {
                problem_resource_id,
                solution_resource_id,
            } => format!("explanation:problem:{problem_resource_id}:{solution_resource_id}"),
            ExplanationSource::Topic { topic } => {
                format!("explanation:topic:{}", topic.trim().to_lowercase())
            }
            ExplanationSource::Document { resource_id } => {
                format!("explanation:document:{resource_id}")
            }
        })
    }
}

task_store! {
    #[derive(Serialize, Deserialize)]
    pub struct ExplanationStore / ExplanationField {
        pub params: CreateExplanationParams,
        pub profile: String,
        pub title: String,
        pub explanation_dir: String,
        pub material: String,
        pub outline: Outline,
        pub sections: BTreeMap<usize, String>,
        pub plan: Vec<LessonPlan>,
        pub lessons: BTreeMap<usize, Lesson>,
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
        match self.params.source {
            ExplanationSource::Problem { .. } => vec![Box::new(LoadProblem)],
            ExplanationSource::Document { .. } => vec![Box::new(LoadDocument)],
            ExplanationSource::Topic { .. } => vec![Box::new(DraftOutline)],
        }
    }

    fn context(&self) -> NodeCtx<ExplanationStore> {
        self.ctx.clone()
    }

    fn status(&self) -> TaskStatus {
        self.status
    }

    async fn prepare(&self) -> Result<()> {
        let params = self.params.clone();
        let profile = AppDataRepo::get("user_profile")?.unwrap_or_default();
        self.ctx
            .write(|s| {
                s.params = Some(params);
                s.profile = Some(profile);
            })
            .await;
        Ok(())
    }

    fn commit(store: &ExplanationStore) -> Result<()> {
        let params = require(&store.params, "params")?;
        let plan = require(&store.plan, "plan")?;
        let mut graphs = require(&store.lessons, "lessons")?;
        let lessons = (0..plan.len())
            .map(|i| {
                graphs.remove(&i).ok_or_else(|| {
                    MetisError::InternalDataError(format!("lesson {i} has no discovery graph"))
                })
            })
            .collect::<Result<Vec<_>>>()?;
        let created_at = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs() as i64;
        Repository::<ExplanationArtifacts>::create(ExplanationArtifacts {
            id: None,
            title: require(&store.title, "title")?,
            explanation_directory: require(&store.explanation_dir, "explanation_dir")?,
            explanation: Explanation {
                source: params.source.kind(),
                lessons,
            },
            folder_id: None,
            created_at,
            progress: ExplanationProgress::new(0),
            generation_progress: ExplanationProgress::new(0),
            tutor_notes: params.notes,
        })?;
        Ok(())
    }
}
