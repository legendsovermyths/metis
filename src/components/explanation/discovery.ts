import type { DiscoveryKind, DiscoveryNode, ExplanationProgress, Lesson } from "@/lib/service";

export const PROBLEM_ID = "problem";

export const KIND_LABEL: Record<DiscoveryKind, string> = {
  rough: "Rough work",
  observation: "Observation",
  conclusion: "Conclusion",
  idea: "Idea",
};

/** The field each kind leads with — its headline. */
const HEADLINE_FIELD: Record<DiscoveryKind, keyof DiscoveryNode> = {
  rough: "why",
  observation: "see",
  conclusion: "so",
  idea: "we can",
};

/** Body fields in reading order, with the label each carries on the page. */
const FIELDS: { key: keyof DiscoveryNode; label: string }[] = [
  { key: "see", label: "We notice" },
  { key: "so", label: "So" },
  { key: "we can", label: "We can" },
  { key: "why", label: "Why" },
  { key: "work", label: "The working" },
];

/** Everything a node says beyond its headline, in reading order. */
export function bodyFields(node: DiscoveryNode): { label: string; text: string }[] {
  const lead = HEADLINE_FIELD[node.kind];
  return FIELDS.filter(({ key }) => key !== lead && typeof node[key] === "string" && node[key])
    .map(({ key, label }) => ({ label, text: node[key] as string }));
}

/** A node's sources; `"problem"` stands for the problem statement itself. */
export function sourcesOf(node: DiscoveryNode): string[] {
  return Array.isArray(node.from) ? node.from : [node.from];
}

export type StepState = "done" | "current" | "ahead";

export interface DiscoveryIndex {
  byId: Map<string, DiscoveryNode>;
  /** Position in teaching order. */
  position: Map<string, number>;
  children: Map<string, string[]>;
}

export function indexDiscovery(e: Lesson): DiscoveryIndex {
  const byId = new Map(e.nodes.map((n) => [n.id, n]));
  const position = new Map(e.order.map((id, i) => [id, i]));
  const children = new Map<string, string[]>();
  for (const n of e.nodes) {
    for (const s of sourcesOf(n)) {
      const list = children.get(s) ?? [];
      list.push(n.id);
      children.set(s, list);
    }
  }
  return { byId, position, children };
}

/** All nodes a node rests on, transitively (the problem excluded). */
export function ancestorsOf(index: DiscoveryIndex, id: string): Set<string> {
  const out = new Set<string>();
  const stack = [...(index.byId.get(id) ? sourcesOf(index.byId.get(id)!) : [])];
  while (stack.length) {
    const s = stack.pop()!;
    if (s === PROBLEM_ID || out.has(s)) continue;
    out.add(s);
    const n = index.byId.get(s);
    if (n) stack.push(...sourcesOf(n));
  }
  return out;
}

/**
 * Where each node stands for the reader: walked, the one being walked, or ahead.
 * `walked` is how many steps of the teaching order are complete.
 */
export function stepStates(
  e: Lesson,
  walked: number,
  complete: boolean,
  current: string | null,
): Map<string, StepState> {
  const states = new Map<string, StepState>();
  e.order.forEach((id, i) => states.set(id, complete || i < walked ? "done" : "ahead"));
  if (current && !complete) states.set(current, "current");
  return states;
}

/** How many steps of a lesson the reader has walked. */
export function walkedIn(progress: ExplanationProgress, lessonIdx: number, lesson: Lesson): number {
  if (progress.is_complete || progress.lesson_idx > lessonIdx) return lesson.order.length;
  return progress.lesson_idx === lessonIdx ? progress.step_idx : 0;
}

export const STEP_STATE_LABEL: Record<StepState, string> = {
  done: "walked",
  current: "you are here",
  ahead: "ahead",
};
