import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const PREVIEW = 96;

function summary(value: unknown): string {
  if (Array.isArray(value)) return `[${value.length}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).length}}`;
  return "";
}

function isLong(s: string): boolean {
  return s.length > PREVIEW || s.includes("\n");
}

function Scalar({ value }: { value: unknown }) {
  if (value === null || value === undefined) return <span className="italic text-text-tertiary/70">null</span>;
  if (typeof value === "boolean") return <span className="font-display italic text-text-secondary">{String(value)}</span>;
  if (typeof value === "number") return <span className="tabular-nums text-foreground">{value}</span>;
  return <span className="break-words text-foreground/80">“{String(value)}”</span>;
}

function LongString({ name, text }: { name: string; text: string }) {
  const [open, setOpen] = useState(false);
  const lines = text.split("\n").length;
  const oneLine = text.replace(/\s+/g, " ").trim();
  return (
    <div>
      <button type="button" onClick={() => setOpen((v) => !v)} className="group flex w-full min-w-0 items-start gap-1.5 text-left">
        <ChevronRight
          className={cn(
            "mt-[3px] h-3 w-3 shrink-0 text-text-tertiary transition-transform duration-200",
            open && "rotate-90",
          )}
        />
        <span className="shrink-0 text-text-secondary group-hover:text-foreground">{name}</span>
        <span className="shrink-0 text-text-tertiary/50">:</span>
        {!open && <span className="min-w-0 truncate text-foreground/70">“{oneLine.slice(0, PREVIEW)}…”</span>}
        <span className="ml-auto shrink-0 pl-3 label-whisper text-text-tertiary/70">
          {lines > 1 ? `${lines} lines` : `${text.length.toLocaleString()} chars`}
        </span>
      </button>
      {open && (
        <pre className="mt-1.5 mb-2 ml-[18px] max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border/30 bg-background/70 p-3 text-foreground/80 animate-fade-in">
          {text}
        </pre>
      )}
    </div>
  );
}

function Entry({ name, value, depth }: { name: string; value: unknown; depth: number }) {
  const nested = value !== null && typeof value === "object";
  const [open, setOpen] = useState(depth < 1);

  if (typeof value === "string" && isLong(value)) return <LongString name={name} text={value} />;

  if (!nested) {
    return (
      <div className="flex min-w-0 items-start gap-1.5">
        <span className="w-3 shrink-0" />
        <span className="shrink-0 text-text-secondary">{name}</span>
        <span className="text-text-tertiary/50">:</span>
        <Scalar value={value} />
      </div>
    );
  }

  const entries = Array.isArray(value)
    ? value.map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);

  return (
    <div>
      <button type="button" onClick={() => setOpen((v) => !v)} className="group flex items-start gap-1.5 text-left">
        <ChevronRight
          className={cn(
            "mt-[3px] h-3 w-3 shrink-0 text-text-tertiary transition-transform duration-200",
            open && "rotate-90",
          )}
        />
        <span className="text-text-secondary group-hover:text-foreground">{name}</span>
        <span className="text-text-tertiary/60">{summary(value)}</span>
      </button>
      {open && (
        <div className="ml-[5px] border-l border-border/40 pl-3">
          {entries.length === 0 ? (
            <span className="italic text-text-tertiary/60">empty</span>
          ) : (
            entries.map(([k, v]) => <Entry key={k} name={k} value={v} depth={depth + 1} />)
          )}
        </div>
      )}
    </div>
  );
}

/** A quiet, collapsible reading of a JSON value. */
export function JsonTree({ value }: { value: unknown }) {
  if (
    value === null ||
    value === undefined ||
    (typeof value === "object" && Object.keys(value as object).length === 0)
  ) {
    return <p className="font-display text-sm italic text-text-tertiary">Nothing written yet.</p>;
  }
  if (typeof value !== "object") return <Scalar value={value} />;
  const entries = Array.isArray(value)
    ? value.map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);
  return (
    <div className="space-y-0.5 font-mono text-[11.5px] leading-relaxed">
      {entries.map(([k, v]) => (
        <Entry key={k} name={k} value={v} depth={0} />
      ))}
    </div>
  );
}
