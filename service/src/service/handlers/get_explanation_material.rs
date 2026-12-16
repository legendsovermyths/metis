use serde::Deserialize;
use serde_json::json;

use crate::{
    app::{explanation::artifact::ExplanationArtifacts, AppContext},
    db::repo::Repository,
    service::handler::BoxFuture,
};

#[derive(Deserialize)]
pub struct GetExplanationMaterialParams {
    id: i64,
}

pub fn get_explanation_material(
    params: GetExplanationMaterialParams,
    _: &AppContext,
) -> BoxFuture<'_> {
    Box::pin(async move {
        let explanation = Repository::<ExplanationArtifacts>::find_by_id(&params.id)?;
        let dir = explanation.read().explanation_directory.clone();
        let material = std::fs::read_to_string(format!("{dir}/material.md")).unwrap_or_default();
        Ok(json!({ "material": material }).into())
    })
}
