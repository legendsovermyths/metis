import { useState } from "react";
import type { TaskGraph } from "@/lib/service";
import { cn } from "@/lib/utils";
import { ThinkingDots } from "./TaskRail";
import {
  NODE_STATE_LABEL,
  clockTime,
  formatDuration,
  nodeFailure,
  nodeName,
  nodeState,
} from "./taskMeta";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <span className="label-whisper text-text-tertiary">{label}</span>
      <span className="text-right text-xs text-text-secondary tabular-nums">{children}</span>
    </div>
  );
}

function NodeChip({ id, onSelect }: { id: string; onSelect: (k: string) => void }) {
  const n = nodeName(id);
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      className="inline-flex items-center gap-1 rounded-full border border-border/50 px-2.5 py-0.5 text-[11px] text-text-secondary transition-colors hover:border-amber/40 hover:text-foreground"
    >
      {n.label}
      {n.index != null && <span className="font-display italic text-text-tertiary">{n.index}</span>}
    </button>
  );
}

/** Everything known about one node: its state, timing, lineage and last error. */
export function NodeInspector({
  graph,
  nodeKey,
  now,
  onSelect,
}: {
  graph: TaskGraph;
  nodeKey: string | null;
  now: number;
  onSelect: (key: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const record = nodeKey ? graph.nodes[nodeKey] : undefined;

  if (!nodeKey || !record) {
    return (
      <div className="flex flex-col items-center py-10 text-center">
        <span className="display-hero text-[4rem] leading-none text-foreground/[0.06] select-none">◇</span>
        <p className="mt-3 max-w-[14rem] font-display text-sm italic leading-relaxed text-foreground/60">
          Choose a step in the graph to read its account.
        </p>
      </div>
    );
  }

  const state = nodeState(record.status);
  const name = nodeName(nodeKey);
  const failure = nodeFailure(record.status);
  const error = failure || record.last_error;
  const children = Object.entries(graph.nodes)
    .filter(([, r]) => r.parents.includes(nodeKey))
    .map(([k]) => k);
  const parents = [...new Set(record.parents)];
  const elapsed = record.started_at != null ? (record.ended_at ?? now) - record.started_at : null;

  return (
    <div key={nodeKey} className="animate-blur-in">
      <p className="label-whisper mb-2 text-text-tertiary">
        {name.index != null ? `Step · passage ${name.index}` : "Step"}
      </p>
      <h3 className="font-display text-2xl italic leading-tight text-foreground">{name.label}</h3>
      <div
        className="mt-3 mb-1 h-px w-8 animate-reveal-line"
        style={{ backgroundColor: "hsl(var(--amber))", transformOrigin: "left" }}
      />
      <p className="flex items-center gap-2 font-display text-sm italic text-text-secondary">
        {state === "running" && <ThinkingDots amber />}
        {name.phrase.charAt(0).toUpperCase() + name.phrase.slice(1)}
        <span className="text-text-tertiary/60">·</span>
        <span className={cn(state === "failed" && "text-destructive/80")}>{NODE_STATE_LABEL[state]}</span>
      </p>

      <div className="mt-5 divide-y divide-border/30 border-y border-border/30">
        <Row label="Attempts">{record.attempts || "—"}</Row>
        <Row label="Began">{record.started_at != null ? clockTime(record.started_at) : "—"}</Row>
        <Row label="Ended">{record.ended_at != null ? clockTime(record.ended_at) : "—"}</Row>
        <Row label={state === "running" ? "Elapsed" : "Took"}>
          {elapsed != null ? formatDuration(elapsed) : "—"}
        </Row>
      </div>

      {(parents.length > 0 || children.length > 0) && (
        <div className="mt-5 space-y-4">
          {parents.length > 0 && (
            <div>
              <p className="label-whisper mb-2 text-text-tertiary">Follows</p>
              <div className="flex flex-wrap gap-1.5">
                {parents.map((p) => <NodeChip key={p} id={p} onSelect={onSelect} />)}
              </div>
            </div>
          )}
          {children.length > 0 && (
            <div>
              <p className="label-whisper mb-2 text-text-tertiary">Leads to</p>
              <div className="flex flex-wrap gap-1.5">
                {children.map((c) => <NodeChip key={c} id={c} onSelect={onSelect} />)}
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-xl border border-destructive/20 bg-destructive/[0.04] p-4">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="label-whisper text-destructive/80">
              {failure ? "What went wrong" : "Last stumble"}
            </span>
            {error.length > 280 && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="label-whisper text-text-tertiary hover:text-foreground"
              >
                {expanded ? "less" : "more"}
              </button>
            )}
          </div>
          <pre
            className={cn(
              "whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-foreground/75",
              !expanded && "line-clamp-6",
            )}
          >
            {error}
          </pre>
        </div>
      )}
    </div>
  );
}
