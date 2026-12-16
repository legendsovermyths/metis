use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExplanationProgress {
    pub explanation_id: i64,
    pub lesson_idx: usize,
    pub step_idx: usize,
    pub is_complete: bool,
}

impl ExplanationProgress {
    pub fn new(explanation_id: i64) -> Self {
        ExplanationProgress {
            explanation_id,
            lesson_idx: 0,
            step_idx: 0,
            is_complete: false,
        }
    }
}
