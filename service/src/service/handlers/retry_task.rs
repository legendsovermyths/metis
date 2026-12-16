use serde::Deserialize;
use serde_json::json;

use crate::{app::AppContext, service::handler::BoxFuture, task::manager::TaskMangager};

#[derive(Deserialize)]
pub struct RetryTaskParams {
    id: String,
}

pub fn retry_task(params: RetryTaskParams, _: &AppContext) -> BoxFuture<'_> {
    Box::pin(async move {
        TaskMangager::retry(&params.id).await?;
        Ok(json!({ "ok": true }).into())
    })
}
