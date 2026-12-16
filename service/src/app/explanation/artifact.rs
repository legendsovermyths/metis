use serde::{Deserialize, Serialize};

use crate::app::explanation::{progress::ExplanationProgress, DiscoveryNode, Explanation};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExplanationArtifacts {
    pub id: Option<i64>,
    pub title: String,
    pub explanation_directory: String,
    pub explanation: Explanation,
    pub folder_id: Option<i64>,
    pub created_at: i64,
    pub progress: ExplanationProgress,
    pub generation_progress: ExplanationProgress,
    pub tutor_notes: String,
}

impl ExplanationArtifacts {
    pub fn get_node(&self, step_idx: usize) -> Option<&DiscoveryNode> {
        self.explanation.get_node(step_idx)
    }
}
