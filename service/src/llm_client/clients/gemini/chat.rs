use std::collections::HashMap;

use async_trait::async_trait;
use reqwest::Client;
use serde_json::{json, Value};

use crate::{
    app::{
        events::{Event, EventHistory, EventType},
        AppContext,
    },
    constants::VERTEX_BASE_URL,
    error::{MetisError, Result},
    llm_client::{
        clients::gemini::auth::{get_access_token, load_service_account, ServiceAccount},
        llm_client::{LLMChatClient, LLMResponse},
        tool::Tool,
    },
};

pub struct GeminiChat<'a> {
    client: Client,
    system_prompt: String,
    model_name: String,
    tools_map: HashMap<String, Box<dyn Tool>>,
    tool_description: Vec<Value>,
    event_history: EventHistory,
    context: &'a AppContext,
    contents: Vec<Value>,
    sa: ServiceAccount,
}

impl<'a> GeminiChat<'a> {
    pub fn with_model(model: &str, context: &'a AppContext) -> Self {
        let sa = load_service_account().expect("VERTEX_AI_SERVICE_ACCOUNT must be set");
        Self {
            client: Client::new(),
            system_prompt: String::new(),
            model_name: model.to_string(),
            tools_map: HashMap::new(),
            tool_description: Vec::new(),
            event_history: EventHistory::new(),
            context,
            contents: Vec::new(),
            sa,
        }
    }

    fn vertex_url(&self) -> String {
        format!(
            "{}/v1/projects/{}/locations/global/publishers/google/models/{}:generateContent",
            VERTEX_BASE_URL, self.sa.project_id, self.model_name
        )
    }

    fn build_request(&self) -> Value {
        json!({
            "systemInstruction": {
                "parts": [{"text": self.system_prompt}]
            },
            "contents": self.contents,
            "tools": [{
                "function_declarations": self.tool_description
            }]
        })
    }

    fn update_tool_description(&mut self) {
        let mut tool_description = Vec::new();
        for (_, tool) in self.tools_map.iter() {
            let params = tool.parameters();
            let mut tool_json = json!({
                "name": tool.name(),
                "description": tool.description(),
            });
            if !params.is_empty() {
                let mut properties = json!({});
                let mut required: Vec<String> = Vec::new();
                for param in params.iter() {
                    properties[&param.name] = json!({
                        "type": param.parameter_type,
                        "description": param.description,
                    });
                    required.push(param.name.clone());
                }
                tool_json["parameters"] = json!({
                    "type": "object",
                    "properties": properties,
                    "required": required,
                });
            }
            tool_description.push(tool_json);
        }
        self.tool_description = tool_description;
    }

    fn collect_function_calls(parts: &Value) -> Vec<(String, Value)> {
        let mut calls = Vec::new();
        if let Some(arr) = parts.as_array() {
            for part in arr {
                if let Some(fc) = part.get("functionCall") {
                    let name = fc
                        .get("name")
                        .and_then(|n| n.as_str())
                        .unwrap_or("")
                        .to_string();
                    let args = fc.get("args").cloned().unwrap_or(json!({}));
                    calls.push((name, args));
                }
            }
        }
        calls
    }

    fn extract_text(parts: &Value) -> Option<String> {
        if let Some(arr) = parts.as_array() {
            for part in arr {
                if part
                    .get("thought")
                    .and_then(|t| t.as_bool())
                    .unwrap_or(false)
                {
                    continue;
                }
                if let Some(text) = part.get("text").and_then(|t| t.as_str()) {
                    if !text.trim().is_empty() {
                        return Some(text.to_string());
                    }
                }
            }
        }
        None
    }

    fn parse_response(&self, response: Value) -> Result<Value> {
        let model_content = response
            .get("candidates")
            .and_then(|c| c.get(0))
            .ok_or(MetisError::JsonError(
                "No candidates in response".to_string(),
            ))?
            .get("content")
            .ok_or(MetisError::JsonError("No content in response".to_string()))?
            .clone();
        Ok(model_content)
    }

    async fn call_api(&self) -> Result<Value> {
        let token = get_access_token(&self.sa).await?;
        let request = self.build_request();
        let response = self
            .client
            .post(self.vertex_url())
            .bearer_auth(&token)
            .header("Content-Type", "application/json")
            .json(&request)
            .send()
            .await?;

        let status = response.status();
        if !status.is_success() {
            let body = response.text().await.unwrap_or_default();
            return Err(MetisError::HttpError(format!("{status}: {body}")));
        }
        let response: Value = response.json().await?;
        self.parse_response(response)
    }

    async fn execute_function_calls(
        &mut self,
        function_calls: &[(String, Value)],
    ) -> Result<Vec<Value>> {
        let mut response_parts: Vec<Value> = Vec::new();

        for (name, args) in function_calls {
            let fn_event = Event::new(name, EventType::FunctionCall, &args.to_string());
            crate::logs::record(&fn_event);
            self.event_history.events.push(fn_event);

            let tool = self
                .tools_map
                .get(name)
                .ok_or(MetisError::ToolError(format!("Unknown tool: {name}")))?;
            let result = tool.execute(args.clone(), &self.context).await?;

            let result_event = Event::new(name, EventType::FunctionResponse, &result.to_string());
            crate::logs::record(&result_event);
            self.event_history.events.push(result_event);

            response_parts.push(json!({"functionResponse": {"name": name, "response": result}}));
        }

        Ok(response_parts)
    }

    async fn run(&mut self, event: Event) -> Result<LLMResponse> {
        crate::logs::record(&event);
        self.event_history.events.push(event.clone());
        self.contents
            .push(json!({"role": "user", "parts": [{"text": event.content}]}));

        loop {
            let model_content = self.call_api().await?;
            let parts = model_content
                .get("parts")
                .ok_or(MetisError::JsonError("No parts in response".to_string()))?;

            let function_calls = Self::collect_function_calls(parts);

            if !function_calls.is_empty() {
                self.contents.push(model_content);
                let response_parts = self.execute_function_calls(&function_calls).await?;
                self.contents
                    .push(json!({"role": "user", "parts": response_parts}));
                continue;
            }

            if let Some(text) = Self::extract_text(parts) {
                self.contents.push(model_content);
                let event = Event::new("model", EventType::LlmMessage, &text);
                crate::logs::record(&event);
                self.event_history.events.push(event);
                return Ok(LLMResponse::from(text));
            }

            crate::warn!(
                "[gemini_chat] No usable text in model response. Raw parts: {}",
                parts
            );
            self.contents.push(model_content);
            let event = Event::new("model", EventType::LlmMessage, "");
            crate::logs::record(&event);
            self.event_history.events.push(event);
            return Ok(LLMResponse::from(""));
        }
    }

    fn rebuild_contents_from_history(&mut self) {
        let mut contents: Vec<Value> = Vec::new();
        for event in &self.event_history.events {
            match event.event_type {
                EventType::UserMessage | EventType::UserRequest => {
                    contents.push(json!({"role": "user", "parts": [{"text": event.content}]}));
                }
                EventType::LlmMessage => {
                    contents.push(json!({"role": "model", "parts": [{"text": event.content}]}));
                }
                EventType::FunctionCall => {
                    let args: Value = serde_json::from_str(&event.content).unwrap_or(json!({}));
                    contents.push(json!({
                        "role": "model",
                        "parts": [{"functionCall": {"name": event.name, "args": args}}]
                    }));
                }
                EventType::FunctionResponse => {
                    let response: Value =
                        serde_json::from_str(&event.content).unwrap_or(json!(event.content));
                    contents.push(json!({
                        "role": "user",
                        "parts": [{"functionResponse": {"name": event.name, "response": response}}]
                    }));
                }
            }
        }
        self.contents = contents;
    }
}

#[async_trait]
impl<'a> LLMChatClient for GeminiChat<'a> {
    async fn generate(&mut self, message: String) -> Result<LLMResponse> {
        self.run(Event::new("user", EventType::UserMessage, &message))
            .await
    }

    fn add_tool(&mut self, tool: Box<dyn Tool>) {
        self.tools_map.insert(tool.name().to_string(), tool);
        self.update_tool_description();
    }

    fn set_system_prompt(&mut self, prompt: String) {
        self.system_prompt = prompt;
    }

    fn get_event_history(&self) -> EventHistory {
        self.event_history.clone()
    }

    fn set_event_history(&mut self, history: EventHistory) {
        self.event_history = history;
        self.rebuild_contents_from_history();
    }
}
