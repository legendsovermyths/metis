use std::sync::OnceLock;

use serde::Serialize;
use tauri::{AppHandle, Emitter};

static APP_HANDLE: OnceLock<AppHandle> = OnceLock::new();

pub fn init(app_handle: AppHandle) {
    let _ = APP_HANDLE.set(app_handle);
}

pub fn emit<P: Serialize + Clone>(event: &str, payload: P) {
    if let Some(app_handle) = APP_HANDLE.get() {
        let _ = app_handle.emit(event, payload);
    }
}
