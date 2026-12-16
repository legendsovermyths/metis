use async_trait::async_trait;

use crate::{
    agent::{
        director::tools::{
            CreateConceptTool, CreateExplainerTool, CreateJourneyTool, GetAllResourcesTool,
            GetAvailableBooksTool, GetNotesTool, GetResourceContentTool, GetResourceStructureTool,
            GetStudentProfileTool, IngestResourceTool, SetDoneTool, SetNotesTool,
        },
        Agent, AgentResponse,
    },
    app::events::EventHistory,
    app::AppContext,
    error::Result,
    llm_client::{
        factory::{ClientType, LLMClientFactory},
        llm_client::LLMChatClient,
        tool::Tool,
    },
    prompts::get_prompt_provider,
};

pub mod tools;

pub struct Director<'a> {
    client: Box<dyn LLMChatClient + 'a>,
}

impl<'a> Director<'a> {
    pub fn new(context: &'a AppContext) -> Self {
        let mut client = LLMClientFactory::get_chat_client(ClientType::GeminiHydrogen, context);
        for tool in Self::tools() {
            client.add_tool(tool);
        }
        client.set_system_prompt(get_prompt_provider().get_director_system_prompt());
        Self { client }
    }

    fn tools() -> Vec<Box<dyn Tool>> {
        vec![
            Box::new(GetStudentProfileTool),
            Box::new(IngestResourceTool),
            Box::new(GetAllResourcesTool),
            Box::new(GetResourceContentTool),
            Box::new(GetResourceStructureTool),
            Box::new(GetAvailableBooksTool),
            Box::new(SetNotesTool),
            Box::new(GetNotesTool),
            Box::new(SetDoneTool),
            Box::new(CreateJourneyTool),
            Box::new(CreateExplainerTool),
            Box::new(CreateConceptTool),
        ]
    }
}

#[async_trait]
impl<'a> Agent for Director<'a> {
    async fn generate(&mut self, message: Option<String>) -> Result<AgentResponse> {
        if let Some(message) = message {
            let response = self.client.generate(message).await?.text();
            return Ok(AgentResponse::with(response)?);
        }
        Err(crate::error::MetisError::AgentError(
            "Message is required for the director agent".to_string(),
        ))
    }
    async fn get_event_history(&mut self) -> EventHistory {
        self.client.get_event_history()
    }
    async fn set_event_history(&mut self, history: EventHistory) {
        self.client.set_event_history(history);
    }
}
