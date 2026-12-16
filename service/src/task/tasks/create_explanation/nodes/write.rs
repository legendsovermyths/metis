use std::collections::BTreeMap;

use async_trait::async_trait;
use serde::Deserialize;

use crate::{
    app::explanation::ExplanationSource,
    error::{MetisError, Result},
    prompts::get_prompt_provider,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::{has_index, require},
        tasks::create_explanation::{
            material::{ask, assemble, reader, write_file, writer_message},
            nodes::plan::PlanLessons,
            ExplanationField, ExplanationStore,
        },
    },
};

#[derive(Deserialize)]
struct Section {
    content: String,
}

pub struct Write {
    idx: usize,
    key: String,
}

impl Write {
    pub fn new(idx: usize) -> Self {
        Self {
            idx,
            key: format!("write/{idx}"),
        }
    }
}

#[async_trait]
impl TaskNode<ExplanationStore> for Write {
    async fn execute(&self, ctx: &NodeCtx<ExplanationStore>) -> Result<()> {
        let params = ctx.read(|s| require(&s.params, "params")).await?;
        let profile = ctx.read(|s| require(&s.profile, "profile")).await?;
        let outline = ctx.read(|s| require(&s.outline, "outline")).await?;
        let explanation_dir = ctx
            .read(|s| require(&s.explanation_dir, "explanation_dir"))
            .await?;
        let mut sections = ctx.read(|s| s.sections.clone().unwrap_or_default()).await;
        let ExplanationSource::Topic { topic } = &params.source else {
            return Err(MetisError::ParamsError(
                "write needs a topic source".to_string(),
            ));
        };

        let previous = self.idx.checked_sub(1).and_then(|i| sections.get(&i));
        let user = writer_message(
            &reader(topic, &profile, &params.notes),
            &outline,
            previous.map(String::as_str),
            self.idx,
        )?;
        let section: Section =
            ask(get_prompt_provider().get_explanation_writer_prompt(), user).await?;
        sections.insert(self.idx, section.content);

        let is_last = self.idx + 1 == outline.subtopics().len();
        let material =
            is_last.then(|| assemble(&outline, &sections.values().cloned().collect::<Vec<_>>()));
        if let Some(material) = &material {
            write_file(&format!("{explanation_dir}/material.md"), material)?;
        }

        ctx.write(|s| {
            s.sections
                .get_or_insert_with(BTreeMap::new)
                .insert(self.idx, sections.remove(&self.idx).unwrap_or_default());
            if material.is_some() {
                s.material = material;
            }
        })
        .await;
        Ok(())
    }

    fn key(&self) -> &str {
        &self.key
    }

    fn outputs(&self, _: &NodeCtx<ExplanationStore>) -> &[ExplanationField] {
        &[]
    }

    async fn next(
        &self,
        ctx: &NodeCtx<ExplanationStore>,
    ) -> Option<Vec<Box<dyn TaskNode<ExplanationStore>>>> {
        let count = ctx
            .read(|s| s.outline.as_ref().map(|o| o.subtopics().len()))
            .await?;
        if self.idx + 1 < count {
            Some(vec![Box::new(Write::new(self.idx + 1))])
        } else {
            Some(vec![Box::new(PlanLessons)])
        }
    }

    async fn is_done(&self, ctx: &NodeCtx<ExplanationStore>) -> bool {
        ctx.read(|s| has_index(&s.sections, self.idx)).await
    }
}
