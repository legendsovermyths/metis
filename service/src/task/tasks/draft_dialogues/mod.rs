pub mod annotation;
pub mod audio_renderer;
pub mod curator;
pub mod enhancer;
pub mod illustrator;
pub mod layout;
pub mod narrator;
pub mod nodes;
pub mod parent;
pub mod questioner;
pub mod templates;

use std::collections::BTreeMap;

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::{
    app::dialogue::{blackboard::Blackboard, kind::DialogueKind, ArtifactReference, Dialogue},
    db::{
        persistence::Persistent,
        repo::{appdata::AppDataRepo, dialogue::DialoguesRepo, task::TaskRecord, Repository},
    },
    error::{MetisError, Result},
    task::{
        ctx::NodeCtx,
        gaurd::TaskGaurd,
        node::TaskNode,
        progress::TaskStatus,
        store::{require, Store},
        task::Task,
        tasks::draft_dialogues::{
            curator::CuratedResult, enhancer::EnhancementResult, illustrator::IllustrationResult,
            nodes::draft::Draft, parent::ParentArtifact,
        },
    },
    task_store,
};

#[derive(Clone, Deserialize, Serialize)]
pub struct DraftParams {
    parent_id: i64,
    dialogue_reference: ArtifactReference,
    num_dialogues: usize,
}

impl TaskGaurd for DraftParams {
    fn identity(&self) -> Option<String> {
        Some(format!(
            "DraftDialogues:{}:{}",
            self.parent_id,
            self.dialogue_reference.kind().as_str()
        ))
    }
}

pub struct DialogueDraft {
    content: String,
    blackboard_instructions: String,
    topic_complete: bool,
    title: String,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct DraftState {
    pub dialogue: Dialogue,
    pub next: Option<ArtifactReference>,
}

task_store! {
    #[derive(Serialize, Deserialize)]
    pub struct DialogueStore / DialogueField {
        pub params: DraftParams,
        pub profile: String,
        pub parent: ParentArtifact,
        pub history: Vec<Dialogue>,
        pub drafts: BTreeMap<usize, DraftState>,
        pub curations: BTreeMap<usize, CuratedResult>,
        pub illustrations: BTreeMap<usize, IllustrationResult>,
        pub enhancements: BTreeMap<usize, EnhancementResult>,
        pub composed: BTreeMap<usize, Dialogue>,
    }
}

pub fn indexed<T: Clone>(field: &Option<BTreeMap<usize, T>>, idx: usize, name: &str) -> Result<T> {
    field
        .as_ref()
        .and_then(|map| map.get(&idx))
        .cloned()
        .ok_or_else(|| {
            MetisError::InternalDataError(format!("store field `{name}` has no entry {idx}"))
        })
}

pub fn has_index<T>(field: &Option<BTreeMap<usize, T>>, idx: usize) -> bool {
    field.as_ref().is_some_and(|map| map.contains_key(&idx))
}

pub struct DraftDialogues {
    params: DraftParams,
    identity: String,
    status: TaskStatus,
    ctx: NodeCtx<DialogueStore>,
}

impl DraftDialogues {
    pub fn new(id: String, params: Value) -> Result<Self> {
        Self::build(id, params, Value::Null, TaskStatus::Pending)
    }

    pub fn from_row(record: TaskRecord) -> Result<Self> {
        Self::build(record.id, record.params, record.store, record.status)
    }

    fn build(id: String, params: Value, store: Value, status: TaskStatus) -> Result<Self> {
        let params: DraftParams = serde_json::from_value(params)?;
        Ok(Self {
            identity: params.identity().unwrap_or_default(),
            params,
            status,
            ctx: NodeCtx::new(id, store, Self::commit)?,
        })
    }
}

#[async_trait]
impl Task<DialogueStore> for DraftDialogues {
    fn name(&self) -> &str {
        "draft_dialogue"
    }

    fn identity(&self) -> &str {
        &self.identity
    }

    fn entry(&self) -> Vec<Box<dyn TaskNode<DialogueStore>>> {
        vec![Box::new(Draft::new(0))]
    }

    fn context(&self) -> NodeCtx<DialogueStore> {
        self.ctx.clone()
    }

    fn status(&self) -> TaskStatus {
        self.status
    }

    async fn prepare(&self) -> Result<()> {
        let params = self.params.clone();
        let reference = &params.dialogue_reference;
        let parent = ParentArtifact::load(reference)?;
        let history = DialoguesRepo::get_for_parent(reference.kind(), reference.parent_id())?
            .into_iter()
            .map(Persistent::escape)
            .collect();
        let profile = AppDataRepo::get("user_profile")?.unwrap_or_default();
        self.ctx
            .write(|s| {
                s.params = Some(params);
                s.profile = Some(profile);
                s.parent = Some(parent);
                s.history = Some(history);
            })
            .await;
        Ok(())
    }

    fn commit(store: &DialogueStore) -> Result<()> {
        let drafts = require(&store.drafts, "drafts")?;
        let dialogues = drafts
            .keys()
            .map(|idx| indexed(&store.composed, *idx, "composed"))
            .collect::<Result<Vec<Dialogue>>>()?;
        Repository::<Dialogue>::insert_many(&dialogues)
    }
}

impl Dialogue {
    fn try_draft(
        draft: DialogueDraft,
        reference: &ArtifactReference,
        dialogue_kind: &DialogueKind,
        idx: usize,
    ) -> Result<Self> {
        Ok(Dialogue {
            id: None,
            reference: reference.clone(),
            idx,
            content: draft.content,
            blackboard: Blackboard {
                elements: Vec::new(),
                description: draft.blackboard_instructions,
                image_url: None,
            },
            heading: draft.title,
            marked_complete: draft.topic_complete,
            visible: false,
            segments: Vec::new(),
            is_ready: false,
            kind: dialogue_kind.clone(),
            concluded: false,
        })
    }
}
