import type { DiscoveryNode, Explanation } from "@/lib/service";
import { nodeHeadline } from "@/lib/service";
import { MathInline, MathMarkdown, PROSE_CLASSES } from "@/lib/markdown";
import { cn } from "@/lib/utils";
import { KindMark } from "./KindMark";
import {
  KIND_LABEL,
  PROBLEM_ID,
  STEP_STATE_LABEL,
  bodyFields,
  sourcesOf,
  type DiscoveryIndex,
  type StepState,
} from "./discovery";

function NodeChip({
  id,
  index,
  states,
  onSelect,
}: {
  id: string;
  index: DiscoveryIndex;
  states: Map<string, StepState>;
  onSelect: (id: string) => void;
}) {
  if (id === PROBLEM_ID) {
    return (
      <span className="inline-flex items-center rounded-full border border-border/40 bg-surface px-2.5 py-0.5 font-display text-[11px] italic text-text-secondary">
        the problem
      </span>
    );
  }
  const node = index.byId.get(id);
  if (!node) return null;
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      className="inline-flex items-center gap-1.5 rounded-full border border-border/50 px-2.5 py-0.5 transition-colors hover:border-amber/40"
    >
      <KindMark kind={node.kind} state={states.get(id) ?? "ahead"} size={8} />
      <span className="font-display text-[11px] italic text-text-secondary">{id}</span>
    </button>
  );
}

/**
 * One step of the discovery, read closely. A walked step opens its full
 * working; a step not yet walked shows only its headline, so the route
 * keeps its surprises.
 */
export function DiscoveryNodeCard({
  node,
  explanation,
  index,
  states,
  onSelect,
  className,
}: {
  node: DiscoveryNode;
  explanation: Explanation;
  index: DiscoveryIndex;
  states: Map<string, StepState>;
  onSelect: (id: string) => void;
  className?: string;
}) {
  const state = states.get(node.id) ?? "ahead";
  const step = explanation.order.indexOf(node.id);
  const fields = state === "done" ? bodyFields(node) : [];
  const sources = sourcesOf(node);
  const leadsTo = index.children.get(node.id) ?? [];

  return (
    <article key={node.id} className={cn("animate-blur-in", className)}>
      <p className="mb-2 flex items-center gap-2">
        <KindMark kind={node.kind} state={state} />
        <span className="label-whisper text-text-tertiary">
          {KIND_LABEL[node.kind]} · {node.id}
          {step >= 0 && ` · step ${step + 1}`}
        </span>
        <span
          className={cn(
            "ml-auto font-display text-[11px] italic",
            state === "current" ? "text-amber" : "text-text-tertiary",
          )}
        >
          {STEP_STATE_LABEL[state]}
        </span>
      </p>

      <h3
        className={cn(
          "font-display text-lg italic leading-snug",
          state === "ahead" ? "text-text-secondary" : "text-foreground",
        )}
      >
        <MathInline>{nodeHeadline(node)}</MathInline>
      </h3>
      <div
        className="mt-3 mb-4 h-px w-8 animate-reveal-line"
        style={{ backgroundColor: "hsl(var(--amber))", transformOrigin: "left" }}
      />

      {fields.length > 0 && (
        <div className="space-y-4">
          {fields.map((f) => (
            <section key={f.label}>
              <p className="label-whisper mb-1.5 text-text-tertiary">{f.label}</p>
              <div className={cn(PROSE_CLASSES, "prose-sm prose-p:text-[0.9rem] prose-p:leading-relaxed prose-p:text-foreground/80 prose-li:text-[0.9rem]")}>
                <MathMarkdown>{f.text}</MathMarkdown>
              </div>
            </section>
          ))}
        </div>
      )}

      {state !== "done" && (
        <p className="font-display text-sm italic leading-relaxed text-text-tertiary">
          {state === "current"
            ? "You're walking this step now. Its full working opens here once it's behind you."
            : "Still ahead. Its working opens once you've walked it."}
        </p>
      )}

      <div className="mt-6 space-y-3 border-t border-border/30 pt-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="label-whisper mr-1 text-text-tertiary">Rests on</span>
          {sources.map((s) => (
            <NodeChip key={s} id={s} index={index} states={states} onSelect={onSelect} />
          ))}
        </div>
        {leadsTo.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="label-whisper mr-1 text-text-tertiary">Leads to</span>
            {leadsTo.map((c) => (
              <NodeChip key={c} id={c} index={index} states={states} onSelect={onSelect} />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
