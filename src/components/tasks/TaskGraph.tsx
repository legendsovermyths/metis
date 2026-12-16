import { useMemo } from "react";
import type { TaskGraph as TaskGraphData } from "@/lib/service";
import { flowPath, layoutDag } from "@/lib/dag";
import { cn } from "@/lib/utils";
import { FitCanvas } from "@/components/FitCanvas";
import { ThinkingDots } from "./TaskRail";
import { formatDuration, nodeName, nodeState, type NodeState } from "./taskMeta";

const NODE_W = 184;
const NODE_H = 56;

const STAGE_ORDER = ["create_dir", "extract_content", "extract_topics", "generate_journey", "create_topic_map",
  "load_material", "discover", "draft", "compose_question", "curate", "illustrate", "enhance", "finalize", "prune"];

function sortKeys(keys: string[]): string[] {
  const rank = (k: string) => {
    const n = nodeName(k);
    const s = STAGE_ORDER.indexOf(n.stage);
    return [(n.index ?? 0), s < 0 ? 99 : s] as const;
  };
  return [...keys].sort((a, b) => {
    const [ai, as] = rank(a);
    const [bi, bs] = rank(b);
    return ai - bi || as - bs || a.localeCompare(b);
  });
}

function edgeTone(child: NodeState): { stroke: string; flow: boolean; dashed: boolean } {
  switch (child) {
    case "running":
      return { stroke: "hsl(var(--amber) / 0.75)", flow: true, dashed: false };
    case "done":
    case "skipped":
      return { stroke: "hsl(var(--foreground) / 0.28)", flow: false, dashed: false };
    case "failed":
      return { stroke: "hsl(var(--destructive) / 0.45)", flow: false, dashed: false };
    default:
      return { stroke: "hsl(var(--border))", flow: false, dashed: true };
  }
}

function Marker({ state }: { state: NodeState }) {
  const base = "block h-2 w-2 shrink-0 rounded-full";
  switch (state) {
    case "running":
      return <span className={cn(base, "animate-pulse-soft")} style={{ backgroundColor: "hsl(var(--amber))" }} />;
    case "done":
      return <span className={cn(base, "bg-foreground/70")} />;
    case "skipped":
      return <span className={cn(base, "bg-foreground/25")} />;
    case "failed":
      return <span className={cn(base, "bg-destructive/80")} />;
    case "queued":
      return <span className={cn(base, "border border-foreground/40 animate-pulse-soft")} />;
    default:
      return <span className={cn(base, "border border-dashed border-foreground/30")} />;
  }
}

/**
 * A task's node graph, read left to right. Nodes are small paper slips keyed by
 * state; the edge into a node at work flows in amber.
 */
export function TaskGraph({
  graph,
  now,
  selected,
  onSelect,
}: {
  graph: TaskGraphData;
  now: number;
  selected: string | null;
  onSelect: (key: string) => void;
}) {
  const layout = useMemo(() => {
    const keys = sortKeys(Object.keys(graph.nodes));
    return layoutDag(
      keys.map((id) => ({ id, width: NODE_W, height: NODE_H })),
      keys.flatMap((k) => graph.nodes[k].parents.map((p) => ({ from: p, to: k }))),
      { rankdir: "LR", nodesep: 18, ranksep: 56, margin: 12 },
    );
  }, [graph]);

  const states = useMemo(() => {
    const m = new Map<string, NodeState>();
    for (const [k, r] of Object.entries(graph.nodes)) m.set(k, nodeState(r.status));
    return m;
  }, [graph]);

  return (
    <FitCanvas width={layout.width} height={layout.height} minScale={0.8}>
      <svg
        width={layout.width}
        height={layout.height}
        className="pointer-events-none absolute inset-0 overflow-visible"
        aria-hidden
      >
        {layout.edges.map(({ from, to }) => {
          const f = layout.nodes.get(from)!;
          const t = layout.nodes.get(to)!;
          const { d, ex, ey } = flowPath(f, t, "LR");
          const tone = edgeTone(states.get(to) ?? "waiting");
          const touchesSelection = selected === from || selected === to;
          return (
            <g key={`${from}→${to}`}>
              <path
                d={d}
                fill="none"
                stroke={tone.stroke}
                strokeWidth={touchesSelection ? 1.6 : 1}
                strokeLinecap="round"
                strokeDasharray={tone.dashed ? "2 4" : undefined}
                className={cn("transition-[stroke] duration-500", tone.flow && "edge-flow")}
              />
              <circle cx={ex} cy={ey} r={1.8} fill={tone.stroke} />
            </g>
          );
        })}
      </svg>

      {[...layout.nodes.values()].map((p, i) => {
        const record = graph.nodes[p.id];
        const state = states.get(p.id) ?? "waiting";
        const name = nodeName(p.id);
        const isSelected = selected === p.id;
        const elapsed =
          record.started_at != null ? (record.ended_at ?? now) - record.started_at : null;

        let meta: React.ReactNode;
        if (state === "running") {
          meta = (
            <span className="flex items-center gap-1.5">
              <ThinkingDots amber />
              <span className="tabular-nums">{elapsed != null ? formatDuration(elapsed) : "at work"}</span>
              {record.attempts > 1 && <span>· try {record.attempts}</span>}
            </span>
          );
        } else if (state === "done") {
          meta = (
            <span className="tabular-nums">
              {elapsed != null ? formatDuration(elapsed) : "done"}
              {record.attempts > 1 && ` · ${record.attempts} tries`}
            </span>
          );
        } else if (state === "failed") {
          meta = <span>failed{record.attempts > 0 && ` · ${record.attempts} ${record.attempts === 1 ? "try" : "tries"}`}</span>;
        } else if (state === "skipped") {
          meta = <span>carried over</span>;
        } else {
          meta = <span>{state}</span>;
        }

        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelect(p.id)}
            className={cn(
              "absolute flex flex-col justify-center gap-1 rounded-lg border px-3 text-left",
              "transition-[background-color,border-color,box-shadow,opacity] duration-300 animate-blur-in opacity-0",
              "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/30",
              state === "waiting" && "border-dashed border-border/70 bg-background/40",
              state === "queued" && "border-border/60 bg-card/70",
              state === "running" && "border-amber/45 bg-amber-soft/50 shadow-soft",
              state === "done" && "border-border/50 bg-card shadow-soft hover:shadow-medium",
              state === "skipped" && "border-border/40 bg-card/60",
              state === "failed" && "border-destructive/35 bg-destructive/[0.04] shadow-soft",
              isSelected && "ring-1 ring-foreground/25 shadow-medium",
            )}
            style={{
              left: p.x - p.width / 2,
              top: p.y - p.height / 2,
              width: p.width,
              height: p.height,
              animationDelay: `${Math.min(i * 35, 420)}ms`,
            }}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Marker state={state} />
              <span
                className={cn(
                  "truncate text-[12.5px] font-medium leading-none",
                  state === "waiting" || state === "skipped" ? "text-text-tertiary" : "text-foreground",
                )}
              >
                {name.label}
              </span>
              {name.index != null && (
                <span className="shrink-0 font-display text-xs italic leading-none text-text-tertiary">
                  {name.index}
                </span>
              )}
            </span>
            <span
              className={cn(
                "pl-4 text-[10.5px] leading-none",
                state === "failed" ? "text-destructive/80" : "text-text-tertiary",
              )}
            >
              {meta}
            </span>
          </button>
        );
      })}
    </FitCanvas>
  );
}

export function TaskGraphLegend() {
  const items: [NodeState, string][] = [
    ["done", "done"],
    ["running", "at work"],
    ["queued", "queued"],
    ["waiting", "waiting"],
    ["skipped", "carried over"],
    ["failed", "failed"],
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {items.map(([state, label]) => (
        <span key={state} className="flex items-center gap-1.5">
          <Marker state={state} />
          <span className="label-whisper text-text-tertiary">{label}</span>
        </span>
      ))}
    </div>
  );
}
