use serde::Deserialize;

use crate::{app::AppContext, db::repo::task::TasksRepo, service::handler::BoxFuture};

#[derive(Deserialize)]
pub struct GetTaskParams {
    id: String,
}

pub fn get_task(params: GetTaskParams, _: &AppContext) -> BoxFuture<'_> {
    Box::pin(async move {
        let task = TasksRepo::find(&params.id)?;
        Ok(serde_json::to_value(task)?.into())
    })
}
