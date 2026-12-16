import type { DiscoveryKind } from "@/lib/service";
import type { StepState } from "./discovery";

const TONE: Record<StepState, string> = {
  done: "hsl(var(--foreground) / 0.7)",
  current: "hsl(var(--amber))",
  ahead: "hsl(var(--foreground) / 0.3)",
};

/**
 * A node's kind as a shape, never a colour (amber is reserved for "you are here"):
 * rough work is a dashed ring, an observation an open ring, a conclusion a
 * filled disc, an idea a diamond.
 */
export function KindMark({
  kind,
  state = "done",
  size = 10,
}: {
  kind: DiscoveryKind;
  state?: StepState;
  size?: number;
}) {
  const c = TONE[state];
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" className="shrink-0" aria-hidden>
      {kind === "rough" && (
        <circle cx="5" cy="5" r="3.8" fill="none" stroke={c} strokeWidth="1.2" strokeDasharray="1.6 1.4" />
      )}
      {kind === "observation" && <circle cx="5" cy="5" r="3.6" fill="none" stroke={c} strokeWidth="1.3" />}
      {kind === "conclusion" && <circle cx="5" cy="5" r="3.8" fill={c} />}
      {kind === "idea" && <path d="M5 0.8 L9.2 5 L5 9.2 L0.8 5 Z" fill={c} />}
    </svg>
  );
}

export function KindLegend() {
  const kinds: [DiscoveryKind, string][] = [
    ["rough", "rough work"],
    ["observation", "observation"],
    ["conclusion", "conclusion"],
    ["idea", "idea"],
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {kinds.map(([kind, label]) => (
        <span key={kind} className="flex items-center gap-1.5">
          <KindMark kind={kind} />
          <span className="label-whisper text-text-tertiary">{label}</span>
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "hsl(var(--amber))" }} />
        <span className="label-whisper text-text-tertiary">you are here</span>
      </span>
    </div>
  );
}
