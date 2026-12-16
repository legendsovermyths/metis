pub mod guard;

use serde::{Deserialize, Serialize};

use crate::{
    db::{get_database, object::FromDbRow, persistence::guard::PersistentGuard},
    error::Result,
};

#[derive(Deserialize, Serialize, Clone, Debug)]
#[serde(transparent)]
pub struct Persistent<T: FromDbRow> {
    data: T,
}

impl<T: FromDbRow + Send + Sync> Persistent<T> {
    pub fn write(&mut self) -> PersistentGuard<&mut T> {
        PersistentGuard {
            inner: &mut self.data,
        }
    }

    pub fn read(&self) -> &T {
        &self.data
    }

    pub fn escape(self) -> T {
        self.data
    }

    pub fn new(data: T) -> Self {
        Self { data }
    }
}

pub trait Persist {
    fn persist(&self) -> Result<()>;
}

impl<T: FromDbRow> Persist for T {
    fn persist(&self) -> Result<()> {
        let row = self.into_row_type();
        get_database().update_by_id(&row)?;
        Ok(())
    }
}
