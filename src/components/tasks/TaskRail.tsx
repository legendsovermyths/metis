import type { NodeCounts } from "@/lib/service";
import { cn } from "@/lib/utils";

type Track = "settled" | "carried" | "running" | "failed" | "open";

const MAX_TRACKS = 48;

function tracksOf(n: NodeCounts): Track[] {
  return [
    ...Array<Track>(n.done).fill("settled"),
    ...Array<Track>(n.skipped).fill("carried"),
    ...Array<Track>(n.running).fill("running"),
    ...Array<Track>(n.failed).fill("failed"),
    ...Array<Track>(n.queued + n.waiting).fill("open"),
  ];
}

/**
 * The task rail: one equal-width track per node known so far, the same
 * signature as a study's progress rail. Settled work fills in amber, the
 * node at work breathes, a failure is struck in red. Before any node is
 * admitted it idles as a quiet placeholder.
 */
export function TaskRail({
  nodes,
  pending = false,
  className,
}: {
  nodes: NodeCounts;
  pending?: boolean;
  className?: string;
}) {
  if (nodes.total === 0) {
    return (
      <div className={cn("flex gap-[3px]", className)} aria-hidden>
        {[0, 1, 2].map((k) => (
          <div
            key={k}
            className={cn("h-[3px] flex-1 rounded-full bg-surface", pending && "animate-pulse")}
            style={{ animationDelay: `${k * 100}ms` }}
          />
        ))}
      </div>
    );
  }

  if (nodes.total > MAX_TRACKS) {
    const pct = (v: number) => `${(v / nodes.total) * 100}%`;
    return (
      <div className={cn("flex h-[3px] overflow-hidden rounded-full bg-surface", className)} aria-hidden>
        <div style={{ width: pct(nodes.done + nodes.skipped), backgroundColor: "hsl(var(--amber))", opacity: 0.65 }} />
        <div className="animate-pulse-soft" style={{ width: pct(nodes.running), backgroundColor: "hsl(var(--amber))" }} />
        <div className="bg-destructive/50" style={{ width: pct(nodes.failed) }} />
      </div>
    );
  }

  return (
    <div className={cn("flex gap-[3px]", className)} aria-hidden>
      {tracksOf(nodes).map((track, i) => (
        <div key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-surface">
          {track === "settled" && (
            <div className="h-full w-full rounded-full" style={{ backgroundColor: "hsl(var(--amber))", opacity: 0.65 }} />
          )}
          {track === "carried" && (
            <div className="h-full w-full rounded-full" style={{ backgroundColor: "hsl(var(--amber))", opacity: 0.3 }} />
          )}
          {track === "running" && (
            <div
              className="h-full w-full rounded-full animate-shimmer"
              style={{
                backgroundImage:
                  "linear-gradient(90deg, hsl(var(--amber) / 0.12), hsl(var(--amber) / 0.85), hsl(var(--amber) / 0.12))",
                backgroundSize: "200% 100%",
              }}
            />
          )}
          {track === "failed" && <div className="h-full w-full rounded-full bg-destructive/55" />}
        </div>
      ))}
    </div>
  );
}

export function ThinkingDots({ className, amber = false }: { className?: string; amber?: boolean }) {
  const dot = "thinking-dot h-1 w-1 rounded-full";
  const style = amber ? { backgroundColor: "hsl(var(--amber))" } : undefined;
  return (
    <span className={cn("flex items-center gap-0.5", className)} aria-hidden>
      <span className={cn(dot, !amber && "bg-current")} style={style} />
      <span className={cn(dot, !amber && "bg-current")} style={style} />
      <span className={cn(dot, !amber && "bg-current")} style={style} />
    </span>
  );
}
