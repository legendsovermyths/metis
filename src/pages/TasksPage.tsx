import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTasks } from "@/context/TasksContext";
import { getTask, type BackgroundTask } from "@/lib/service";
import { cn } from "@/lib/utils";
import { ThinkingDots } from "@/components/tasks/TaskRail";
import { TaskPane } from "@/components/tasks/TaskPane";
import { useNow, useSubjectLookup } from "@/components/tasks/hooks";
import {
  formatDuration,
  prettyError,
  runningPhrase,
  taskKind,
  taskSubject,
  timeAgo,
  type SubjectLookup,
} from "@/components/tasks/taskMeta";

function TaskRow({
  task,
  lookup,
  now,
  selected,
  onOpen,
}: {
  task: BackgroundTask;
  lookup: SubjectLookup;
  now: number;
  selected: boolean;
  onOpen: () => void;
}) {
  const kind = taskKind(task.name);
  const subject = taskSubject(task, lookup);
  const active = task.status === "Running" || task.status === "Pending";
  const failed = task.status === "Failed";
  const phrase = runningPhrase(task);

  let meta: React.ReactNode;
  if (task.status === "Pending") {
    meta = <span>queued {timeAgo(task.created_at, now)}</span>;
  } else if (task.status === "Running") {
    meta = (
      <span className="flex items-center gap-1.5">
        <ThinkingDots amber />
        <span className="truncate">{phrase ?? "at work"}</span>
        <span className="text-text-tertiary/50">·</span>
        <span className="tabular-nums">{formatDuration(now - task.created_at)}</span>
      </span>
    );
  } else if (failed) {
    meta = (
      <span className="block truncate text-destructive/75">
        {task.error ? prettyError(task.error.split("\n")[0]) : "stalled"}
      </span>
    );
  } else {
    meta = <span>finished {timeAgo(task.updated_at, now)}</span>;
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:bg-surface-hover/60",
        selected ? "bg-surface-hover/70" : "hover:bg-surface-hover/40",
      )}
    >
      <span
        className={cn("w-5 shrink-0 font-display text-lg italic leading-6", failed && "text-destructive/60")}
        style={failed ? undefined : { color: "hsl(var(--amber))", opacity: active ? 0.8 : 0.4 }}
        aria-hidden
      >
        {kind.glyph}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm leading-6 text-foreground">{subject.title}</p>
        <div className="mt-0.5 truncate text-xs leading-5 text-text-tertiary">{meta}</div>
      </div>
    </button>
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
      className="flex items-center gap-3 border-t border-border/30 px-6 py-4 text-text-tertiary transition-colors hover:text-foreground"
    >
      <span className="font-display text-lg italic leading-none" style={{ color: "hsl(var(--amber))", opacity: 0.45 }}>
        ◇
      </span>
      <span className="shrink-0 text-xs">Housekeeping</span>
      <span className={cn("ml-auto truncate text-xs", failed && "text-destructive/70")}>
        {failed
          ? "stalled — open to take it up again"
          : `${swept} swept${checked ? ` · ${timeAgo(checked, now)}` : ""}`}
      </span>
    </Link>
  );
}

export default function TasksPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { tasks, loading } = useTasks();
  const lookup = useSubjectLookup();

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
  const first = running[0] ?? failed[0] ?? finished[0] ?? null;

  useEffect(() => {
    if (!id && first) navigate(`/tasks/${first.id}`, { replace: true });
  }, [id, first, navigate]);

  const sections: { key: string; label: string; items: BackgroundTask[] }[] = [
    { key: "running", label: "At work", items: running },
    { key: "failed", label: "Stalled", items: failed },
    { key: "finished", label: "Finished", items: finished },
  ];
  const empty = !loading && running.length + failed.length + finished.length === 0;

  return (
    <div className="flex h-[calc(100vh-57px)] w-full overflow-hidden bg-background">
      <aside className="flex w-80 shrink-0 flex-col border-r border-border/30">
        <div className="px-6 pt-7 pb-5">
          <p className="label-whisper text-text-tertiary">Behind the page</p>
          <h1 className="display-hero mt-1 text-2xl text-foreground">Scriptorium</h1>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-6">
          {loading && tasks.length === 0 && (
            <div className="flex justify-center py-10 text-text-tertiary">
              <ThinkingDots />
            </div>
          )}
          {empty && (
            <p className="px-3 py-6 font-display text-sm italic text-text-tertiary">Nothing at work.</p>
          )}
          {sections.map(
            (section) =>
              section.items.length > 0 && (
                <section key={section.key} className="mb-6">
                  <p className="mb-1 flex items-baseline gap-2 px-3 text-xs text-text-tertiary">
                    {section.label}
                    <span className="tabular-nums text-text-tertiary/60">{section.items.length}</span>
                  </p>
                  {section.items.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      lookup={lookup}
                      now={now}
                      selected={task.id === id}
                      onOpen={() => navigate(`/tasks/${task.id}`)}
                    />
                  ))}
                </section>
              ),
          )}
        </div>
        {housekeeping && <Housekeeping task={housekeeping} now={now} />}
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        {id ? (
          <TaskPane key={id} id={id} onDeleted={() => navigate("/tasks", { replace: true })} />
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <p className="font-display text-sm italic text-text-tertiary">
              {empty ? "When Metis builds something, the work appears here." : "Choose a task."}
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
