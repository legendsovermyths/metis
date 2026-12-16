use std::sync::{Arc, LazyLock};

use tauri::async_runtime::JoinHandle;
use tokio::sync::{mpsc, Mutex};

use crate::task::runnable::Runnable;

pub struct TaskPool {
    sender: mpsc::Sender<Box<dyn Runnable>>,
}

pub(crate) static TASKPOOL: LazyLock<TaskPool> = LazyLock::new(|| TaskPool::new(32));

impl TaskPool {
    pub fn new(size: usize) -> Self {
        let (tx, rx) = mpsc::channel(2048);
        let rx = Arc::new(Mutex::new(rx));
        for _ in 0..size {
            TaskWorker::new(Arc::clone(&rx));
        }
        Self { sender: tx }
    }

    pub async fn enqueue(&self, task: Box<dyn Runnable>) {
        let _ = self.sender.send(task).await;
    }
}

struct TaskWorker;

impl TaskWorker {
    fn new(rx: Arc<Mutex<tokio::sync::mpsc::Receiver<Box<dyn Runnable>>>>) -> JoinHandle<()> {
        let handle = tauri::async_runtime::spawn(async move {
            loop {
                let node = { rx.lock().await.recv().await };
                if let Some(node) = node {
                    let result = node.run().await;
                    match result {
                        _ => (),
                    }
                } else {
                    break;
                }
            }
        });
        handle
    }
}
