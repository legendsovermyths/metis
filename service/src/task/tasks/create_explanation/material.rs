use std::fs;

use serde::{de::DeserializeOwned, Deserialize, Serialize};

use crate::{
    error::{MetisError, Result},
    llm_client::factory::{ClientType, LLMClientFactory},
    utils::{format::sanitize_json, narrator::lesson_brief_path},
};

#[derive(Clone, Serialize, Deserialize)]
pub struct Outline {
    pub title: String,
    pub topics: Vec<OutlineTopic>,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct OutlineTopic {
    pub title: String,
    pub subtopics: Vec<Subtopic>,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct Subtopic {
    pub title: String,
    pub contains: String,
}

impl Outline {
    pub fn subtopics(&self) -> Vec<(&OutlineTopic, &Subtopic)> {
        self.topics
            .iter()
            .flat_map(|t| t.subtopics.iter().map(move |s| (t, s)))
            .collect()
    }
}

#[derive(Clone, Serialize, Deserialize)]
pub struct LessonPlan {
    pub title: String,
    pub question: String,
    pub lands_on: Vec<String>,
    #[serde(default)]
    pub why: String,
    pub pages: (usize, usize),
}

#[derive(Deserialize)]
pub struct Plan {
    pub lessons: Vec<LessonPlan>,
}

pub async fn ask<T: DeserializeOwned>(system: String, user: String) -> Result<T> {
    let mut client = LLMClientFactory::get_client(ClientType::GeminiNeon);
    client.set_json_mode(true);
    client.set_system_prompt(system);
    let response = client.generate(user).await?;
    serde_json::from_str(&sanitize_json(&response.text()))
        .map_err(|e| MetisError::JsonError(e.to_string()))
}

pub fn new_explanation_dir() -> Result<String> {
    let dir = crate::utils::paths::explanations_dir()
        .join(uuid::Uuid::new_v4().to_string())
        .to_string_lossy()
        .into_owned();
    fs::create_dir_all(format!("{dir}/lessons"))
        .map_err(|e| MetisError::UtilsError(e.to_string()))?;
    Ok(dir)
}

pub fn write_file(path: &str, content: &str) -> Result<()> {
    fs::write(path, content).map_err(|e| MetisError::UtilsError(e.to_string()))
}

pub fn reader(subject: &str, profile: &str, notes: &str) -> String {
    format!("## Topic\n\n{subject}\n\n## The reader\n\n{profile}\n\n## Notes\n\n{notes}\n")
}

pub fn writer_message(
    reader: &str,
    outline: &Outline,
    previous: Option<&str>,
    idx: usize,
) -> Result<String> {
    let (topic, subtopic) = outline.subtopics()[idx];
    Ok(format!(
        "{reader}\n## The outline\n\n{}\n\n## The previous subtopic\n\n{}\n\n## Write this subtopic now\n\nTopic: {}\n\n{}\n",
        serde_json::to_string_pretty(outline)?,
        previous.unwrap_or("Nothing yet: this is the first subtopic."),
        topic.title,
        serde_json::to_string_pretty(subtopic)?,
    ))
}

pub fn assemble(outline: &Outline, sections: &[String]) -> String {
    let mut material = format!("# {}\n\n", outline.title);
    let mut current = "";
    for (i, ((topic, _), content)) in outline.subtopics().iter().zip(sections).enumerate() {
        material.push_str(&format!("<!-- PAGE {} -->\n\n", i + 1));
        if topic.title != current {
            material.push_str(&format!("## {}\n\n", topic.title));
            current = &topic.title;
        }
        material.push_str(&format!("{}\n\n", content.trim()));
    }
    material
}

fn excerpt(material: &str, (start, end): (usize, usize)) -> String {
    let mut out = String::new();
    for page in start..=end {
        let marker = format!("<!-- PAGE {page} -->");
        let Some(from) = material.find(&marker) else {
            continue;
        };
        let next = format!("<!-- PAGE {} -->", page + 1);
        let to = material[from..]
            .find(&next)
            .map_or(material.len(), |i| from + i);
        out.push_str(&material[from..to]);
    }
    if out.trim().is_empty() {
        material.trim().to_string()
    } else {
        out.trim().to_string()
    }
}

pub fn lesson_brief(lesson: &LessonPlan, earlier: &[LessonPlan], material: &str) -> String {
    let known = if earlier.is_empty() {
        "- Only the ordinary prerequisites of this topic.".to_string()
    } else {
        earlier
            .iter()
            .enumerate()
            .map(|(i, e)| format!("- L{} {}: {}", i + 1, e.title, e.lands_on.join("; ")))
            .collect::<Vec<_>>()
            .join("\n")
    };
    let lands = lesson
        .lands_on
        .iter()
        .map(|x| format!("- {x}"))
        .collect::<Vec<_>>()
        .join("\n");
    format!(
        "## Problem\n\n{}\n\n## What the student already knows\n\n{known}\n\n## Solution\n\nThe solution arrives at:\n\n{lands}\n\nThe material's treatment, for reference:\n\n{}\n",
        lesson.question,
        excerpt(material, lesson.pages),
    )
}

pub fn write_brief(explanation_dir: &str, lesson_idx: usize, brief: &str) -> Result<()> {
    write_file(&lesson_brief_path(explanation_dir, lesson_idx), brief)
}
