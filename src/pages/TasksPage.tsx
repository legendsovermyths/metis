import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { RotateCcw, X } from "lucide-react";
import { useTasks } from "@/context/TasksContext";
import { getTask, type BackgroundTask } from "@/lib/service";
import { cn } from "@/lib/utils";
import { mastheadStyle, useMasthead } from "@/lib/editorial";
import { Watermark } from "@/components/Watermark";
import { TaskRail, ThinkingDots } from "@/components/tasks/TaskRail";
import { useNow, useSubjectLookup } from "@/components/tasks/hooks";
import { useTaskActions } from "@/components/tasks/useTaskActions";
import {
  formatDuration,
  prettyError,
  runningPhrase,
  settledCount,
  taskKind,
  taskSubject,
  timeAgo,
  type SubjectLookup,
} from "@/components/tasks/taskMeta";

function SectionRule({ label, count, note }: { label: string; count: number; note?: string }) {
  return (
    <div className="mb-1 flex items-center gap-4">
      <span className="label-whisper shrink-0 text-text-tertiary">{label}</span>
      <span className="label-whisper shrink-0 text-text-tertiary/60 tabular-nums">
        {count}
        {note && <span className="ml-1 text-text-tertiary/50">· {note}</span>}
      </span>
      <div className="h-px flex-1 bg-border/30" />
    </div>
  );
}

function TaskRow({
  task,
  lookup,
  now,
  delay,
  busy,
  onRetry,
  onDelete,
}: {
  task: BackgroundTask;
  lookup: SubjectLookup;
  now: number;
  delay: number;
  busy: boolean;
  onRetry: () => void;
  onDelete: () => void;
}) {
  const navigate = useNavigate();
  const kind = taskKind(task.name);
  const subject = taskSubject(task, lookup);
  const active = task.status === "Running" || task.status === "Pending";
  const failed = task.status === "Failed";
  const settled = settledCount(task.nodes);
  const phrase = runningPhrase(task);

  let meta: React.ReactNode;
  if (task.status === "Pending") {
    meta = <span>waiting for a free hand · queued {timeAgo(task.created_at, now)}</span>;
  } else if (task.status === "Running") {
    meta = (
      <span className="flex items-center gap-2">
        <ThinkingDots amber />
        <span>{phrase ?? "at work"}</span>
        <span className="text-text-tertiary/50">·</span>
        <span className="tabular-nums">{formatDuration(now - task.created_at)}</span>
      </span>
    );
  } else if (failed) {
    meta = (
      <span className="line-clamp-1 text-destructive/75">
        {task.error ? prettyError(task.error.split("\n")[0]) : "stalled"}
      </span>
    );
  } else {
    meta = (
      <span>
        finished {timeAgo(task.updated_at, now)}
        <span className="text-text-tertiary/50"> · </span>
        took <span className="tabular-nums">{formatDuration(task.updated_at - task.created_at)}</span>
      </span>
    );
  }

  return (
    <div
      className="group relative border-b border-border/20 last:border-0 animate-blur-in opacity-0"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => navigate(`/tasks/${task.id}`)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            navigate(`/tasks/${task.id}`);
          }
        }}
        className="-mx-2 flex w-full cursor-pointer select-none items-start gap-5 rounded-lg px-2 py-6 text-left transition-colors duration-200 hover:bg-surface-hover/40 focus:outline-none focus-visible:bg-surface-hover/40"
      >
        <span
          className={cn(
            "w-8 shrink-0 pt-0.5 font-display text-3xl italic leading-none select-none transition-opacity duration-200",
            failed && "text-destructive/60",
          )}
          style={
            failed
              ? undefined
              : { color: "hsl(var(--amber))", opacity: active ? 0.75 : 0.35 }
          }
        >
          {kind.glyph}
        </span>

        <div className="min-w-0 flex-1 pr-14">
          <div className="flex items-baseline justify-between gap-4">
            <p className="truncate font-display text-sm italic leading-snug text-foreground">
              {subject.title}
            </p>
            {task.nodes.total > 0 && (
              <span className="shrink-0 label-whisper text-text-tertiary tabular-nums">
                {settled}/{task.nodes.total}
              </span>
            )}
          </div>
          <p className="mt-1 flex items-center gap-2 leading-snug">
            <span className="label-whisper text-text-tertiary/90">{kind.kind}</span>
            <span className="text-text-tertiary/40" aria-hidden>·</span>
            <span className="truncate font-display text-xs italic text-text-tertiary">{subject.detail}</span>
          </p>
          <TaskRail nodes={task.nodes} pending={active} className="mt-3" />
          <div className="mt-2.5 text-[11px] leading-snug text-text-tertiary">{meta}</div>
        </div>
      </div>

      {!active && (
        <div className="absolute right-1 top-1/2 z-10 flex -translate-y-1/2 items-center gap-0.5 opacity-0 transition-all duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
          {failed && (
            <button
              onClick={onRetry}
              disabled={busy}
              className="grid h-8 w-8 scale-90 place-items-center rounded-full text-text-tertiary transition-all duration-200 hover:text-foreground group-hover:scale-100 disabled:opacity-40"
              aria-label="Retry task"
              title="Take it up again"
            >
              <RotateCcw className={cn("h-3.5 w-3.5", busy && "animate-spin")} strokeWidth={1.5} />
            </button>
          )}
          <button
            onClick={onDelete}
            disabled={busy}
            className="grid h-8 w-8 scale-90 place-items-center rounded-full text-text-tertiary transition-all duration-200 hover:text-foreground group-hover:scale-100 disabled:opacity-40"
            aria-label="Delete task"
            title="Strike from the record"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      )}
    </div>
  );
}

/** One quiet line for the always-on housekeeping task. */
function Housekeeping({ task, now }: { task: BackgroundTask; now: number }) {
  const [store, setStore] = useState<{ deleted?: number; last_checked?: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getTask(task.id)
      .then((t) => !cancelled && setStore((t.store ?? null) as typeof store))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [task.id, task.updated_at]);

  const failed = task.status === "Failed";
  const swept = store?.deleted ?? 0;
  const checked = store?.last_checked;

  return (
    <Link
      to={`/tasks/${task.id}`}
      className="group mt-12 flex items-center gap-4 rounded-lg py-3 text-text-tertiary transition-colors hover:text-foreground animate-blur-in"
    >
      <span className="font-display text-lg italic leading-none" style={{ color: "hsl(var(--amber))", opacity: 0.45 }}>
        ◇
      </span>
      <span className="label-whisper shrink-0">Housekeeping</span>
      <div className="h-px flex-1 bg-border/25" />
      <span className={cn("font-display text-xs italic", failed && "text-destructive/70")}>
        {failed
          ? "stalled — open to take it up again"
          : `${swept} old ${swept === 1 ? "record" : "records"} swept${checked ? ` · last looked ${timeAgo(checked, now)}` : ""}`}
      </span>
    </Link>
  );
}

export default function TasksPage() {
  const masthead = useMasthead();
  const { tasks, loading } = useTasks();
  const lookup = useSubjectLookup();
  const actions = useTaskActions();

  const { running, failed, finished, housekeeping } = useMemo(() => {
    const visible = tasks.filter((t) => t.name !== "cleanup");
    return {
      running: visible.filter((t) => t.status === "Running" || t.status === "Pending"),
      failed: visible.filter((t) => t.status === "Failed"),
      finished: visible.filter((t) => t.status === "Completed"),
      housekeeping: tasks.find((t) => t.name === "cleanup") ?? null,
    };
  }, [tasks]);

  const now = useNow(running.length > 0);
  const empty = !loading && running.length + failed.length + finished.length === 0;

  const sections: { key: string; label: string; note?: string; items: BackgroundTask[] }[] = [
    { key: "running", label: "At work", items: running },
    { key: "failed", label: "Stalled", items: failed },
    { key: "finished", label: "Finished", note: "kept five days", items: finished },
  ];

  let index = 0;

  return (
    <div className="paper-texture relative min-h-[calc(100vh-57px)] overflow-hidden flex flex-col pb-20 md:pb-0">
      <Watermark />
      <div className="relative mx-auto w-full max-w-3xl flex-1 flex flex-col px-6 md:px-8">
        <header className="pt-8 md:pt-10">
          <div className="flex items-baseline justify-between text-text-tertiary" style={mastheadStyle}>
            <span>Metis · The Scriptorium</span>
            <span className="hidden sm:inline">
              {masthead.weekday} · {masthead.day} {masthead.month} · {masthead.yearRoman}
            </span>
          </div>
          <div className="mt-3 h-px w-full bg-border/40" />
        </header>

        <main className="flex-1 py-10 md:py-12">
          <section className="mb-12 animate-blur-in">
            <p className="label-whisper text-text-tertiary mb-3">Behind the page</p>
            <h1 className="display-hero text-5xl text-foreground">Scriptorium</h1>
            <div
              className="h-px w-12 mt-5 mb-4 animate-reveal-line"
              style={{ backgroundColor: "hsl(var(--amber))", transformOrigin: "left" }}
            />
            <p className="font-display italic text-base text-text-secondary leading-relaxed max-w-md">
              Where Metis works while you read — journeys charted, discoveries traced, passages drafted.
            </p>
          </section>

          {actions.error && (
            <div className="mb-8 flex items-start justify-between gap-4 rounded-xl border border-destructive/25 bg-destructive/[0.04] px-4 py-3 text-sm text-destructive/90 animate-blur-in">
              <span>{actions.error}</span>
              <button onClick={actions.clearError} className="label-whisper text-text-tertiary hover:text-foreground">
                dismiss
              </button>
            </div>
          )}

          {loading && tasks.length === 0 && (
            <div className="flex justify-center py-16 text-text-tertiary">
              <ThinkingDots className="[&>span]:h-1.5 [&>span]:w-1.5 gap-1" />
            </div>
          )}

          {empty && (
            <div className="flex flex-col items-center py-20 text-center animate-blur-in-settle">
              <span className="display-hero text-[8rem] text-foreground/[0.06] select-none leading-none mb-6">∴</span>
              <p className="font-display italic text-base text-foreground/70 max-w-sm leading-relaxed mb-2">
                The scriptorium is quiet.
              </p>
              <p className="text-sm text-text-tertiary max-w-xs leading-relaxed">
                When Metis charts a journey, traces a problem, or drafts the next passages, the work appears here.
              </p>
            </div>
          )}

          {!empty &&
            sections.map(
              (section) =>
                section.items.length > 0 && (
                  <section key={section.key} className="mb-12 last:mb-0">
                    <SectionRule label={section.label} count={section.items.length} note={section.note} />
                    {section.items.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        lookup={lookup}
                        now={now}
                        delay={Math.min(index++ * 45, 360)}
                        busy={actions.busy === task.id}
                        onRetry={() => void actions.retry(task.id)}
                        onDelete={() => actions.askDelete({ id: task.id, title: taskSubject(task, lookup).title })}
                      />
                    ))}
                  </section>
                ),
            )}

          {housekeeping && <Housekeeping task={housekeeping} now={now} />}
        </main>

        <footer className="pb-8 md:pb-10">
          <div className="h-px w-full bg-border/30 mb-4" />
          <div className="flex items-baseline justify-between text-text-tertiary" style={mastheadStyle}>
            <span>μῆτις · gr. mêtis — cunning intelligence</span>
            <span>—  fol. ix  —</span>
          </div>
        </footer>
      </div>
      {actions.dialog}
    </div>
  );
}
