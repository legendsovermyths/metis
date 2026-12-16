use serde::Deserialize;
use serde_json::json;

use crate::{app::AppContext, db::repo::task::TasksRepo, service::handler::BoxFuture};

#[derive(Deserialize)]
pub struct DeleteTaskParams {
    id: String,
}

pub fn delete_task(params: DeleteTaskParams, _: &AppContext) -> BoxFuture<'_> {
    Box::pin(async move {
        TasksRepo::delete(&params.id)?;
        Ok(json!({ "ok": true }).into())
    })
}
