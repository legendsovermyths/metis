use std::ops::{Deref, DerefMut};

use crate::db::persistence::Persist;

pub struct PersistentGuard<T: DerefMut>
where
    T::Target: Persist,
{
    pub inner: T,
}

impl<G: DerefMut> Deref for PersistentGuard<G>
where
    G::Target: Persist,
{
    type Target = G::Target;
    fn deref(&self) -> &Self::Target {
        &self.inner
    }
}

impl<G: DerefMut> DerefMut for PersistentGuard<G>
where
    G::Target: Persist,
{
    fn deref_mut(&mut self) -> &mut Self::Target {
        &mut self.inner
    }
}

impl<T: DerefMut> Drop for PersistentGuard<T>
where
    T::Target: Persist,
{
    fn drop(&mut self) {
        if let Err(e) = self.inner.persist() {
            crate::error!("[PersistentGuard] failed to save on drop: {e}");
        }
    }
}
