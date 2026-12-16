import dagre from "dagre";

export interface DagNodeInput {
  id: string;
  width: number;
  height: number;
}

export interface PlacedNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DagLayout {
  nodes: Map<string, PlacedNode>;
  edges: { from: string; to: string }[];
  width: number;
  height: number;
}

/** Lay out a DAG with dagre. Edges to unknown nodes and duplicates are dropped. */
export function layoutDag(
  nodes: DagNodeInput[],
  edges: { from: string; to: string }[],
  opts: { rankdir: "LR" | "TB"; nodesep: number; ranksep: number; margin?: number },
): DagLayout {
  const g = new dagre.graphlib.Graph();
  const margin = opts.margin ?? 8;
  g.setGraph({
    rankdir: opts.rankdir,
    nodesep: opts.nodesep,
    ranksep: opts.ranksep,
    marginx: margin,
    marginy: margin,
  });
  g.setDefaultEdgeLabel(() => ({}));
  const ids = new Set(nodes.map((n) => n.id));
  nodes.forEach((n) => g.setNode(n.id, { width: n.width, height: n.height }));
  const seen = new Set<string>();
  const kept: { from: string; to: string }[] = [];
  for (const e of edges) {
    const k = `${e.from}→${e.to}`;
    if (seen.has(k) || !ids.has(e.from) || !ids.has(e.to) || e.from === e.to) continue;
    seen.add(k);
    kept.push(e);
    g.setEdge(e.from, e.to);
  }
  dagre.layout(g);
  const placed = new Map<string, PlacedNode>();
  nodes.forEach((n) => {
    const p = g.node(n.id);
    placed.set(n.id, { id: n.id, x: p?.x ?? 0, y: p?.y ?? 0, width: n.width, height: n.height });
  });
  const gg = g.graph();
  return { nodes: placed, edges: kept, width: gg.width ?? 0, height: gg.height ?? 0 };
}

/** A soft S-curve from one node's outgoing side to the next node's incoming side. */
export function flowPath(from: PlacedNode, to: PlacedNode, rankdir: "LR" | "TB", gap = 3) {
  if (rankdir === "LR") {
    const sx = from.x + from.width / 2 + gap;
    const sy = from.y;
    const ex = to.x - to.width / 2 - gap;
    const ey = to.y;
    const dx = Math.max(24, (ex - sx) / 2);
    return { d: `M${sx},${sy} C${sx + dx},${sy} ${ex - dx},${ey} ${ex},${ey}`, ex, ey };
  }
  const sx = from.x;
  const sy = from.y + from.height / 2 + gap;
  const ex = to.x;
  const ey = to.y - to.height / 2 - gap;
  const dy = Math.max(20, (ey - sy) / 2);
  return { d: `M${sx},${sy} C${sx},${sy + dy} ${ex},${ey - dy} ${ex},${ey}`, ex, ey };
}
