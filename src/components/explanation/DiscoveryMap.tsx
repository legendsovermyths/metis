import { useMemo } from "react";
import { flowPath, layoutDag } from "@/lib/dag";
import { MathInline } from "@/lib/markdown";
import { cn } from "@/lib/utils";
import { FitCanvas } from "@/components/FitCanvas";
import { nodeHeadline, type Explanation } from "@/lib/service";
import { KindMark } from "./KindMark";
import { PROBLEM_ID, sourcesOf, type StepState } from "./discovery";

const SIZES = {
  full: { w: 212, h: 78, nodesep: 22, ranksep: 46, root: { w: 132, h: 34 } },
  compact: { w: 172, h: 70, nodesep: 14, ranksep: 32, root: { w: 112, h: 30 } },
};

/**
 * The discovery as it was found: the problem at the top, rough work beneath
 * it, observations and conclusions descending to the idea. Walked steps are
 * inked, the step being walked is amber, the road ahead is pencilled.
 * With `lit`, the steps the current one rests on stay bright and the rest recede.
 */
export function DiscoveryMap({
  explanation,
  states,
  selected,
  onSelect,
  lit,
  compact = false,
}: {
  explanation: Explanation;
  states: Map<string, StepState>;
  selected: string | null;
  onSelect: (id: string) => void;
  lit?: Set<string>;
  compact?: boolean;
}) {
  const size = compact ? SIZES.compact : SIZES.full;

  const layout = useMemo(() => {
    const ordered = [...explanation.nodes].sort(
      (a, b) => explanation.order.indexOf(a.id) - explanation.order.indexOf(b.id),
    );
    return layoutDag(
      [
        { id: PROBLEM_ID, width: size.root.w, height: size.root.h },
        ...ordered.map((n) => ({ id: n.id, width: size.w, height: size.h })),
      ],
      ordered.flatMap((n) => sourcesOf(n).map((s) => ({ from: s, to: n.id }))),
      { rankdir: "TB", nodesep: size.nodesep, ranksep: size.ranksep, margin: 10 },
    );
  }, [explanation, size]);

  const current = useMemo(
    () => [...states.entries()].find(([, s]) => s === "current")?.[0] ?? null,
    [states],
  );
  const bright = (id: string) => !lit || id === PROBLEM_ID || id === current || lit.has(id);

  return (
    <FitCanvas width={layout.width} height={layout.height} minScale={compact ? 0.62 : 0.7}>
      <svg
        width={layout.width}
        height={layout.height}
        className="pointer-events-none absolute inset-0 overflow-visible"
        aria-hidden
      >
        {layout.edges.map(({ from, to }) => {
          const f = layout.nodes.get(from)!;
          const t = layout.nodes.get(to)!;
          const { d, ex, ey } = flowPath(f, t, "TB");
          const toState = states.get(to) ?? "ahead";
          const onPath = bright(from) && bright(to);
          let stroke = "hsl(var(--border))";
          if (toState === "current") stroke = "hsl(var(--amber) / 0.7)";
          else if (toState === "done") stroke = "hsl(var(--foreground) / 0.26)";
          const emphasised = selected === from || selected === to;
          return (
            <g key={`${from}→${to}`} className="transition-opacity duration-500" opacity={onPath ? 1 : 0.35}>
              <path
                d={d}
                fill="none"
                stroke={stroke}
                strokeWidth={emphasised || toState === "current" ? 1.6 : 1}
                strokeDasharray={toState === "ahead" ? "2 4" : undefined}
                strokeLinecap="round"
              />
              <circle cx={ex} cy={ey} r={1.8} fill={stroke} />
            </g>
          );
        })}
      </svg>

      {/* The problem — the root everything grows from */}
      {(() => {
        const p = layout.nodes.get(PROBLEM_ID)!;
        return (
          <div
            className="absolute flex items-center justify-center rounded-full border border-border/50 bg-surface animate-blur-in opacity-0"
            style={{ left: p.x - p.width / 2, top: p.y - p.height / 2, width: p.width, height: p.height }}
          >
            <span className="font-display text-xs italic text-text-secondary">The problem</span>
          </div>
        );
      })()}

      {explanation.nodes.map((node) => {
        const p = layout.nodes.get(node.id);
        if (!p) return null;
        const state = states.get(node.id) ?? "ahead";
        const isSelected = selected === node.id;
        const dim = !bright(node.id);
        const step = explanation.order.indexOf(node.id);
        return (
          <div
            key={node.id}
            className="absolute transition-opacity duration-500"
            style={{
              left: p.x - p.width / 2,
              top: p.y - p.height / 2,
              width: p.width,
              height: p.height,
              opacity: dim ? 0.4 : 1,
            }}
          >
            <button
              type="button"
              onClick={() => onSelect(node.id)}
              className={cn(
                "flex h-full w-full flex-col gap-1.5 overflow-hidden rounded-lg border text-left",
                "transition-[background-color,border-color,box-shadow] duration-500 animate-blur-in opacity-0",
                "focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/30",
                compact ? "px-2.5 py-2" : "px-3 py-2.5",
                state === "done" && "border-border/50 bg-card shadow-soft hover:shadow-medium",
                state === "current" && "border-amber/50 bg-amber-soft/60 shadow-medium",
                state === "ahead" && "border-dashed border-border/70 bg-background/50 hover:bg-card/70",
                isSelected && "ring-1 ring-foreground/25",
              )}
              style={{ animationDelay: `${Math.min(Math.max(step, 0) * 30, 500)}ms` }}
            >
              <span className="flex items-center gap-1.5">
                <KindMark kind={node.kind} state={state} />
                <span
                  className={cn(
                    "font-display text-xs italic leading-none",
                    state === "current" ? "text-amber" : "text-text-tertiary",
                  )}
                >
                  {node.id}
                </span>
                {step >= 0 && (
                  <span className="ml-auto label-whisper leading-none text-text-tertiary/70 tabular-nums">
                    {step + 1}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  "line-clamp-2 leading-snug [&_.katex]:text-[0.95em]",
                  compact ? "text-[11px]" : "text-[12px]",
                  state === "ahead" ? "text-text-tertiary" : "text-foreground/85",
                )}
              >
                <MathInline>{nodeHeadline(node)}</MathInline>
              </span>
            </button>
          </div>
        );
      })}
    </FitCanvas>
  );
}
