use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};

pub mod artifact;
pub mod progress;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Explanation {
    pub source: Source,
    pub lessons: Vec<Lesson>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Source {
    Problem,
    Topic,
    Document,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum ExplanationSource {
    Problem {
        problem_resource_id: i64,
        solution_resource_id: i64,
    },
    Topic {
        topic: String,
    },
    Document {
        resource_id: i64,
    },
}

impl ExplanationSource {
    pub fn kind(&self) -> Source {
        match self {
            ExplanationSource::Problem { .. } => Source::Problem,
            ExplanationSource::Topic { .. } => Source::Topic,
            ExplanationSource::Document { .. } => Source::Document,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Lesson {
    pub title: String,
    pub question: String,
    pub lands_on: Vec<String>,
    pub nodes: Vec<DiscoveryNode>,
    pub order: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiscoveryNode {
    pub id: String,
    pub kind: NodeKind,
    pub from: Sources,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub work: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub see: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub why: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub so: Option<String>,
    #[serde(rename = "we can", default, skip_serializing_if = "Option::is_none")]
    pub we_can: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum NodeKind {
    Rough,
    Observation,
    Conclusion,
    Idea,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(untagged)]
pub enum Sources {
    One(String),
    Many(Vec<String>),
}

impl Sources {
    pub fn ids(&self) -> Vec<&str> {
        match self {
            Sources::One(id) => vec![id.as_str()],
            Sources::Many(ids) => ids.iter().map(String::as_str).collect(),
        }
    }
}

impl NodeKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            NodeKind::Rough => "rough",
            NodeKind::Observation => "observation",
            NodeKind::Conclusion => "conclusion",
            NodeKind::Idea => "idea",
        }
    }

    fn allowed_sources(&self) -> &'static [&'static str] {
        match self {
            NodeKind::Rough => &["problem", "idea", "rough"],
            NodeKind::Observation => &["rough"],
            NodeKind::Conclusion => &["observation"],
            NodeKind::Idea => &["conclusion", "idea"],
        }
    }
}

impl DiscoveryNode {
    pub fn headline(&self) -> &str {
        match self.kind {
            NodeKind::Rough => self.why.as_deref(),
            NodeKind::Observation => self.see.as_deref(),
            NodeKind::Conclusion => self.so.as_deref(),
            NodeKind::Idea => self.we_can.as_deref(),
        }
        .unwrap_or_default()
    }
}

impl Lesson {
    pub fn new(
        title: String,
        question: String,
        lands_on: Vec<String>,
        nodes: Vec<DiscoveryNode>,
    ) -> Self {
        let order = teaching_order(&nodes);
        Self {
            title,
            question,
            lands_on,
            nodes,
            order,
        }
    }

    pub fn get_step_count(&self) -> usize {
        self.order.len()
    }

    pub fn get_node(&self, step_idx: usize) -> Option<&DiscoveryNode> {
        let id = self.order.get(step_idx)?;
        self.nodes.iter().find(|n| &n.id == id)
    }
}

impl Explanation {
    pub fn get_lesson(&self, lesson_idx: usize) -> Option<&Lesson> {
        self.lessons.get(lesson_idx)
    }

    pub fn get_node(&self, lesson_idx: usize, step_idx: usize) -> Option<&DiscoveryNode> {
        self.get_lesson(lesson_idx)?.get_node(step_idx)
    }
}

/// Checks the graph's shape only (edge rules, order). Not the content.
pub fn validate(nodes: &[DiscoveryNode]) -> Vec<String> {
    let mut problems = Vec::new();
    let mut seen: HashMap<&str, &str> = HashMap::new();
    for n in nodes {
        let sources = n.from.ids();
        for s in &sources {
            let src_kind = if *s == "problem" {
                Some("problem")
            } else {
                seen.get(s).copied()
            };
            match src_kind {
                None => problems.push(format!("{}: from {s}, which is not an earlier node", n.id)),
                Some(k) if !n.kind.allowed_sources().contains(&k) => problems.push(format!(
                    "{} ({}): may not come from {s} ({k})",
                    n.id,
                    n.kind.as_str()
                )),
                _ => {}
            }
        }
        if sources.is_empty() {
            problems.push(format!("{}: has no `from`", n.id));
        }
        seen.insert(&n.id, n.kind.as_str());
    }
    problems
}

/// Depth-first: after a node, go to its children; explain a child's missing parents first.
pub fn teaching_order(nodes: &[DiscoveryNode]) -> Vec<String> {
    let mut walk = Walk {
        by_id: nodes.iter().map(|n| (n.id.as_str(), n)).collect(),
        children: nodes.iter().map(|n| (n.id.as_str(), Vec::new())).collect(),
        done: HashSet::new(),
        placing: HashSet::new(),
        order: Vec::new(),
    };
    for n in nodes {
        for s in n.from.ids() {
            if let Some(c) = walk.children.get_mut(s) {
                c.push(&n.id);
            }
        }
    }
    for n in nodes {
        walk.visit(&n.id);
    }
    walk.order
}

struct Walk<'a> {
    by_id: HashMap<&'a str, &'a DiscoveryNode>,
    children: HashMap<&'a str, Vec<&'a str>>,
    done: HashSet<&'a str>,
    placing: HashSet<&'a str>,
    order: Vec<String>,
}

impl<'a> Walk<'a> {
    fn visit(&mut self, nid: &'a str) {
        if self.done.contains(nid) {
            return;
        }
        self.place(nid);
        for c in self.children[nid].clone() {
            self.visit(c);
        }
    }

    fn place(&mut self, nid: &'a str) {
        if self.done.contains(nid) || !self.placing.insert(nid) {
            return;
        }
        for s in self.by_id[nid].from.ids() {
            if let Some((&key, _)) = self.by_id.get_key_value(s) {
                self.place(key);
            }
        }
        self.done.insert(nid);
        self.order.push(nid.to_string());
    }
}
