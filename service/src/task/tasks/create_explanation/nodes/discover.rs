use async_trait::async_trait;

use crate::{
    app::explanation::{validate, DiscoveryNode, Explanation},
    error::{MetisError, Result},
    llm_client::factory::{ClientType, LLMClientFactory},
    prompts::get_prompt_provider,
    task::{
        ctx::NodeCtx,
        node::TaskNode,
        store::require,
        tasks::create_explanation::{ExplanationField, ExplanationStore},
    },
    utils::format::sanitize_json,
};

#[derive(serde::Deserialize)]
struct DiscoveryOutput {
    nodes: Vec<DiscoveryNode>,
}

pub struct Discover;

#[async_trait]
impl TaskNode<ExplanationStore> for Discover {
    async fn execute(&self, ctx: &NodeCtx<ExplanationStore>) -> Result<()> {
        let reference_material = ctx
            .read(|s| require(&s.reference_material, "reference_material"))
            .await?;

        let mut client = LLMClientFactory::get_client(ClientType::GeminiNeon);
        client.set_json_mode(true);
        client.set_system_prompt(get_prompt_provider().get_explanation_discovery_prompt());

        let response = client.generate(format!("{reference_material}\n")).await?;
        let output: DiscoveryOutput = serde_json::from_str(&sanitize_json(&response.text()))
            .map_err(|e| MetisError::JsonError(e.to_string()))?;

        let problems = validate(&output.nodes);
        if !problems.is_empty() {
            return Err(MetisError::AgentError(format!(
                "discovery graph has shape problems: {}",
                problems.join("; ")
            )));
        }

        ctx.write(|s| s.discovery = Some(Explanation::new(output.nodes)))
            .await;
        Ok(())
    }

    fn key(&self) -> &str {
        "discover"
    }

    fn outputs(&self, _: &NodeCtx<ExplanationStore>) -> &[ExplanationField] {
        &[ExplanationField::discovery]
    }

    async fn next(
        &self,
        _: &NodeCtx<ExplanationStore>,
    ) -> Option<Vec<Box<dyn TaskNode<ExplanationStore>>>> {
        None
    }
}
