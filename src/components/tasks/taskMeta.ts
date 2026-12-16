import type {
  BackgroundTask,
  ExplanationSource,
  NodeCounts,
  NodeStatus,
  TaskDetail,
} from "@/lib/service";

/** How each task type reads in the scriptorium: a byline kind, a verb, and an identity glyph. */
export const TASK_KINDS: Record<string, { kind: string; action: string; glyph: string }> = {
  create_journey: { kind: "Journey", action: "charting a journey", glyph: "∑" },
  create_explanation: { kind: "Explanation", action: "tracing the discovery", glyph: "∂" },
  draft_dialogue: { kind: "Passages", action: "drafting passages", glyph: "ψ" },
  cleanup: { kind: "Housekeeping", action: "sweeping old records", glyph: "◇" },
};

export function taskKind(name: string) {
  return TASK_KINDS[name] ?? { kind: name.replace(/_/g, " "), action: "at work", glyph: "◈" };
}

/**
 * Node stages: a short label for the graph and a phrase for "what's happening now".
 * `each` is the phrase for a fanned-out node, with `{n}` standing for its number.
 */
const NODE_STAGES: Record<string, { label: string; phrase: string; each?: string }> = {
  create_dir: { label: "Prepare folio", phrase: "setting out the folio" },
  extract_content: { label: "Read chapter", phrase: "reading the chapter" },
  extract_topics: { label: "Find topics", phrase: "finding the topics" },
  generate_journey: { label: "Chart arcs", phrase: "charting the arcs" },
  create_topic_map: { label: "Draw topic map", phrase: "drawing the topic map" },
  load_problem: { label: "Gather problem", phrase: "reading the problem" },
  load_document: { label: "Read document", phrase: "reading the document" },
  outline: { label: "Outline", phrase: "outlining the material" },
  write: { label: "Write", phrase: "writing the material", each: "writing section {n}" },
  plan: { label: "Pose lessons", phrase: "posing the lessons" },
  discover: { label: "Discover", phrase: "tracing the discovery", each: "tracing lesson {n}" },
  draft: { label: "Narrate", phrase: "writing the passage", each: "writing passage {n}" },
  curate: { label: "Lay out board", phrase: "laying out the board", each: "laying out board {n}" },
  illustrate: { label: "Illustrate", phrase: "drawing the figure", each: "drawing figure {n}" },
  enhance: { label: "Stage", phrase: "staging the passage", each: "staging passage {n}" },
  finalize: { label: "Bind", phrase: "binding the passage", each: "binding passage {n}" },
  compose_question: { label: "Pose question", phrase: "posing a question", each: "posing question {n}" },
  prune: { label: "Prune", phrase: "sweeping old records" },
};

export interface NodeName {
  stage: string;
  label: string;
  phrase: string;
  /** 1-based index for fanned-out nodes (`draft/0` → 1). */
  index: number | null;
}

function humanize(stage: string): string {
  const s = stage.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function nodeName(key: string): NodeName {
  const [stage, idx] = key.split("/");
  const meta = NODE_STAGES[stage];
  const index = idx != null && /^\d+$/.test(idx) ? Number(idx) + 1 : null;
  const base = meta?.phrase ?? humanize(stage).toLowerCase();
  const phrase =
    index == null ? base : meta?.each ? meta.each.replace("{n}", String(index)) : `${base} ${index}`;
  return { stage, label: meta?.label ?? humanize(stage), phrase, index };
}

/** "writing passage 3" for the first running node, if any. */
export function runningPhrase(task: Pick<BackgroundTask, "running">): string | null {
  const key = [...task.running].sort()[0];
  return key ? nodeName(key).phrase : null;
}

export type NodeState = "waiting" | "queued" | "running" | "skipped" | "done" | "failed";

export function nodeState(status: NodeStatus): NodeState {
  if (typeof status === "object") return "failed";
  return status.toLowerCase() as NodeState;
}

export function nodeFailure(status: NodeStatus): string | null {
  return typeof status === "object" ? status.Failed : null;
}

export const NODE_STATE_LABEL: Record<NodeState, string> = {
  waiting: "waiting",
  queued: "queued",
  running: "at work",
  skipped: "carried over",
  done: "done",
  failed: "failed",
};

/** Settled nodes count as progress: done, or carried over from an earlier run. */
export function settledCount(n: NodeCounts): number {
  return n.done + n.skipped;
}

export function countsOf(task: TaskDetail): NodeCounts {
  const counts: NodeCounts = { total: 0, waiting: 0, queued: 0, running: 0, done: 0, skipped: 0, failed: 0 };
  for (const record of Object.values(task.graph?.nodes ?? {})) {
    counts.total += 1;
    counts[nodeState(record.status)] += 1;
  }
  return counts;
}

// -- Subjects: what a task is about, resolved from its params --

export interface SubjectLookup {
  resource: (id: number) => string | undefined;
  chapter: (resourceId: number, chapterId: number) => string | undefined;
  journey: (id: number) => string | undefined;
  explanation: (id: number) => string | undefined;
}

export interface TaskSubject {
  /** What the task is about — a chapter, a problem, a study. */
  title: string;
  /** Italic byline detail after the kind. */
  detail: string;
  /** Where the result lives, when it already exists. */
  link: string | null;
}

function num(v: unknown): number | null {
  return typeof v === "number" ? v : null;
}

type DraftReference =
  | { Journey: { journey_id: number; arc_idx: number; topic_idx: number } }
  | { Explanation: { explanation_id: number; lesson_idx: number; step_idx: number } };

export function taskSubject(
  task: Pick<BackgroundTask, "name" | "params">,
  lookup: SubjectLookup,
): TaskSubject {
  const params = task.params ?? {};
  const kind = taskKind(task.name);
  switch (task.name) {
    case "create_journey": {
      const rid = num(params.resource_id);
      const cid = num(params.chapter_id);
      const book = rid != null ? lookup.resource(rid) : undefined;
      const chapter = rid != null && cid != null ? lookup.chapter(rid, cid) : undefined;
      return {
        title: chapter || book || "A new journey",
        detail: book && chapter ? `charting from ${book}` : kind.action,
        link: null,
      };
    }
    case "create_explanation": {
      const source = params.source as ExplanationSource | undefined;
      if (source?.kind === "topic") {
        return { title: source.topic || "A new concept", detail: "writing the concept", link: null };
      }
      if (source?.kind === "document") {
        const doc = lookup.resource(source.resource_id);
        return { title: doc || "A new concept", detail: "studying the document", link: null };
      }
      const problem = source ? lookup.resource(source.problem_resource_id) : undefined;
      return { title: problem || "A new problem", detail: kind.action, link: null };
    }
    case "draft_dialogue": {
      const count = num(params.num_dialogues);
      const ref = params.dialogue_reference as DraftReference | undefined;
      const passages = count != null ? `${count} ${count === 1 ? "passage" : "passages"}` : "passages";
      if (ref && typeof ref === "object" && "Explanation" in ref) {
        const { explanation_id: id, lesson_idx, step_idx } = ref.Explanation;
        return {
          title: lookup.explanation(id) || "An explanation",
          detail: `drafting ${passages} from lesson ${lesson_idx + 1}, step ${step_idx + 1}`,
          link: `/explanations/${id}`,
        };
      }
      if (ref && typeof ref === "object" && "Journey" in ref) {
        const { journey_id: id, arc_idx, topic_idx } = ref.Journey;
        return {
          title: lookup.journey(id) || "A journey",
          detail: `drafting ${passages} from arc ${arc_idx + 1}, topic ${topic_idx + 1}`,
          link: `/journeys/${id}`,
        };
      }
      return { title: "A study", detail: `drafting ${passages}`, link: null };
    }
    case "cleanup":
      return { title: "Housekeeping", detail: kind.action, link: null };
    default:
      return { title: kind.kind, detail: kind.action, link: null };
  }
}

// -- Time --

export function nowSecs(): number {
  return Math.floor(Date.now() / 1000);
}

export function formatDuration(secs: number): string {
  const s = Math.max(0, Math.round(secs));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${String(m % 60).padStart(2, "0")}m`;
}

export function timeAgo(ts: number, now = nowSecs()): string {
  const d = Math.max(0, now - ts);
  if (d < 45) return "just now";
  if (d < 3600) return `${Math.round(d / 60)}m ago`;
  if (d < 86400) return `${Math.round(d / 3600)}h ago`;
  const days = Math.round(d / 86400);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

export function clockTime(ts: number): string {
  return new Date(ts * 1000).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/** Task errors arrive as `node_key: message`; lead with the step's name instead. */
export function prettyError(error: string): string {
  const m = error.match(/^([a-z_]+(?:\/\d+)?): ([\s\S]*)$/);
  if (!m) return error;
  const n = nodeName(m[1]);
  return `${n.label}${n.index != null ? ` ${n.index}` : ""} — ${m[2]}`;
}
