use serde::{Deserialize, Serialize};

use crate::{
    app::{
        dialogue::{kind::DialogueKind, ArtifactReference, Dialogue},
        explanation::artifact::ExplanationArtifacts,
        journey::artifact::JourneyArtifacts,
    },
    db::repo::{explanations, journeys, Repository},
    error::{MetisError, Result},
};

#[derive(Clone, Serialize, Deserialize)]
pub enum ParentArtifact {
    Journey(JourneyArtifacts),
    Explanation(ExplanationArtifacts),
}

impl ParentArtifact {
    pub fn load(reference: &ArtifactReference) -> Result<Self> {
        match reference {
            ArtifactReference::Journey { journey_id, .. } => Ok(ParentArtifact::Journey(
                Repository::<JourneyArtifacts>::find_by_id(journey_id)?.escape(),
            )),
            ArtifactReference::Explanation { explanation_id, .. } => {
                Ok(ParentArtifact::Explanation(
                    Repository::<ExplanationArtifacts>::find_by_id(explanation_id)?.escape(),
                ))
            }
            ArtifactReference::None => Err(MetisError::InternalDataError(
                "Directory being requested from the reference that is not associated with any resource".to_string(),
            )),
        }
    }

    pub fn directory(&self) -> String {
        match self {
            ParentArtifact::Journey(journey) => journey.chapter_dir.clone(),
            ParentArtifact::Explanation(explanation) => explanation.explanation_directory.clone(),
        }
    }

    pub fn dialogue_kind(&self, reference: &ArtifactReference) -> Result<DialogueKind> {
        match (self, reference) {
            (
                ParentArtifact::Journey(journey),
                ArtifactReference::Journey {
                    arc_idx, topic_idx, ..
                },
            ) => {
                let topic = journey.get_topic(*arc_idx, *topic_idx);
                if let Some(topic) = topic {
                    Ok(topic.generation_kind.clone())
                } else {
                    Err(MetisError::InternalDataError(
                        "the topic used to fetch dialogue kind does not exist".to_string(),
                    ))
                }
            }
            (_, ArtifactReference::Explanation { .. }) => Ok(DialogueKind::Explainer),
            _ => Err(MetisError::InternalDataError(
                "No reference exist for the dialogue that is trying to fetch the kind".to_string(),
            )),
        }
    }

    pub fn next_reference(&self, last: &Dialogue) -> Result<Option<ArtifactReference>> {
        match self {
            ParentArtifact::Explanation(explanation) => {
                let explanation_id = last.reference.parent_id();
                let progress = explanations::derive_progress(
                    explanation_id,
                    &explanation.explanation,
                    Some(last),
                )?;
                if progress.is_complete {
                    Ok(None)
                } else {
                    Ok(Some(ArtifactReference::Explanation {
                        explanation_id,
                        lesson_idx: progress.lesson_idx,
                        step_idx: progress.step_idx,
                    }))
                }
            }
            ParentArtifact::Journey(journey) => {
                let journey_id = last.reference.parent_id();
                let progress = journeys::derive_progress(journey_id, &journey.journey, Some(last))?;
                if progress.is_journey_complete {
                    Ok(None)
                } else {
                    Ok(Some(ArtifactReference::Journey {
                        journey_id,
                        arc_idx: progress.arc_idx,
                        topic_idx: progress.topic_idx,
                    }))
                }
            }
        }
    }
}
