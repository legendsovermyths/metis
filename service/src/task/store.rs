use std::collections::BTreeMap;

use serde::{de::DeserializeOwned, Serialize};

use crate::{
    db::persistence::Persist,
    error::{MetisError, Result},
};

pub trait Store: Persist + Serialize + DeserializeOwned + Default + Send + Sync + 'static {
    type Field: Copy + Send + Sync + 'static;
    fn is_set(&self, field: Self::Field) -> bool;
    fn bind(&mut self, task_id: &str);
}

pub fn require<T: Clone>(field: &Option<T>, name: &str) -> Result<T> {
    field
        .clone()
        .ok_or_else(|| MetisError::InternalDataError(format!("store field `{name}` is not set")))
}

pub fn indexed<T: Clone>(field: &Option<BTreeMap<usize, T>>, idx: usize, name: &str) -> Result<T> {
    field
        .as_ref()
        .and_then(|map| map.get(&idx))
        .cloned()
        .ok_or_else(|| {
            MetisError::InternalDataError(format!("store field `{name}` has no entry {idx}"))
        })
}

pub fn has_index<T>(field: &Option<BTreeMap<usize, T>>, idx: usize) -> bool {
    field.as_ref().is_some_and(|map| map.contains_key(&idx))
}

#[macro_export]
macro_rules! task_store {
    (
        $(#[$meta:meta])*
        $vis:vis struct $name:ident / $field_enum:ident {
            $($fvis:vis $field:ident : $ty:ty),* $(,)?
        }
    ) => {
        $(#[$meta])*
        #[derive(Default)]
        $vis struct $name {
            #[serde(skip)]
            task_id: String,
            $($fvis $field: Option<$ty>,)*
        }

        #[allow(non_camel_case_types)]
        #[derive(Clone, Copy, Debug)]
        $vis enum $field_enum { $($field,)* }

        impl Store for $name {
            type Field = $field_enum;
            fn is_set(&self, field: $field_enum) -> bool {
                match field { $($field_enum::$field => self.$field.is_some(),)* }
            }
            fn bind(&mut self, task_id: &str) {
                self.task_id = task_id.to_string();
            }
        }

        impl $crate::db::persistence::Persist for $name {
            fn persist(&self) -> $crate::error::Result<()> {
                $crate::db::repo::task::TasksRepo::save_store(
                    &self.task_id,
                    ::serde_json::to_value(self)?,
                )
            }
        }
    };
}
