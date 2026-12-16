pub mod nodes;

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::{
    app::{
        journey::{artifact::JourneyArtifacts, progress::JourneyProgress, Journey},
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
        tasks::create_journey::nodes::create_dir::CreateDir,
    },
    task_store,
};

#[derive(Clone, Serialize, Deserialize)]
pub struct CreateJourneyParams {
    pub resource_id: i64,
    pub chapter_id: Option<usize>,
    pub advisor_notes: String,
}

impl TaskGaurd for CreateJourneyParams {}

#[derive(Clone, Serialize, Deserialize)]
pub struct PageRange {
    pub chapter_start: u32,
    pub chapter_end: u32,
}

task_store! {
    #[derive(Serialize, Deserialize)]
    pub struct JourneyStore / JourneyField {
        pub params: CreateJourneyParams,
        pub resource: Resource,
        pub journey_dir: String,
        pub content_md: String,
        pub topics: Vec<String>,
        pub journey: Journey,
        pub topic_map: bool,
    }
}

pub struct CreateJourney {
    params: CreateJourneyParams,
    identity: String,
    status: TaskStatus,
    ctx: NodeCtx<JourneyStore>,
}

impl CreateJourney {
    pub fn new(id: String, params: Value) -> Result<Self> {
        Self::build(id, params, Value::Null, TaskStatus::Pending)
    }

    pub fn from_row(record: TaskRecord) -> Result<Self> {
        Self::build(record.id, record.params, record.store, record.status)
    }

    fn build(id: String, params: Value, store: Value, status: TaskStatus) -> Result<Self> {
        let params: CreateJourneyParams = serde_json::from_value(params)?;
        Ok(Self {
            identity: params.identity().unwrap_or_default(),
            params,
            status,
            ctx: NodeCtx::new(id, store, Self::commit)?,
        })
    }
}

#[async_trait]
impl Task<JourneyStore> for CreateJourney {
    fn name(&self) -> &str {
        "create_journey"
    }

    fn identity(&self) -> &str {
        &self.identity
    }

    fn entry(&self) -> Vec<Box<dyn TaskNode<JourneyStore>>> {
        vec![Box::new(CreateDir)]
    }

    fn context(&self) -> NodeCtx<JourneyStore> {
        self.ctx.clone()
    }

    fn status(&self) -> TaskStatus {
        self.status
    }

    async fn prepare(&self) -> Result<()> {
        let resource = Repository::<Resource>::find_by_id(&self.params.resource_id)?.escape();
        let params = self.params.clone();
        self.ctx
            .write(|s| {
                s.params = Some(params);
                s.resource = Some(resource);
            })
            .await;
        Ok(())
    }

    fn commit(store: &JourneyStore) -> Result<()> {
        let resource = require(&store.resource, "resource")?;
        let created_at = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs() as i64;

        let params = require(&store.params, "params")?;
        let chapter_title = params
            .chapter_id
            .and_then(|id| resource.chapter(id))
            .map_or_else(|| resource.title.clone(), |chapter| chapter.title.clone());

        let artifacts = JourneyArtifacts {
            id: None,
            chapter_title,
            chapter_dir: require(&store.journey_dir, "journey_dir")?,
            journey: require(&store.journey, "journey")?,
            advisor_notes: params.advisor_notes,
            tutor_notes: String::new(),
            folder_id: None,
            created_at,
            progress: JourneyProgress::new(0),
            generation_progress: JourneyProgress::new(0),
        };

        Repository::<JourneyArtifacts>::create(artifacts)?;
        Ok(())
    }
}
