import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { useTasks } from "@/context/TasksContext";
import { getTask, type TaskDetail } from "@/lib/service";
import { cn } from "@/lib/utils";
import { mastheadStyle } from "@/lib/editorial";
import { Watermark } from "@/components/Watermark";
import { TaskGraph, TaskGraphLegend } from "@/components/tasks/TaskGraph";
import { NodeInspector } from "@/components/tasks/NodeInspector";
import { JsonTree } from "@/components/tasks/JsonTree";
import { TaskRail, ThinkingDots } from "@/components/tasks/TaskRail";
import { useNow, useSubjectLookup } from "@/components/tasks/hooks";
import { useTaskActions } from "@/components/tasks/useTaskActions";
import {
  clockTime,
  countsOf,
  formatDuration,
  nodeName,
  nodeState,
  prettyError,
  settledCount,
  taskKind,
  taskSubject,
  timeAgo,
} from "@/components/tasks/taskMeta";

type Tab = "work" | "params" | "store";

const TABS: { id: Tab; label: string }[] = [
  { id: "work", label: "The work" },
  { id: "params", label: "Instructions" },
  { id: "store", label: "Ledger" },
];

function firstWith(task: TaskDetail, state: string): string | null {
  const entry = Object.entries(task.graph?.nodes ?? {}).find(([, r]) => nodeState(r.status) === state);
  return entry ? entry[0] : null;
}

function statusSentence(task: TaskDetail, now: number): string {
  const counts = countsOf(task);
  const settled = settledCount(counts);
  if (task.name === "cleanup" && task.status === "Running") {
    const swept = (task.store as { deleted?: number } | null)?.deleted ?? 0;
    return `Keeps watch, sweeping finished work older than five days — ${swept} ${swept === 1 ? "record" : "records"} so far.`;
  }
  switch (task.status) {
    case "Pending":
      return "Waiting for a free hand.";
    case "Running": {
      const at = firstWith(task, "running");
      const phrase = at ? nodeName(at).phrase : null;
      return `At work for ${formatDuration(now - task.created_at)}${phrase ? `, ${phrase}` : ""} — ${settled} of ${counts.total} steps settled.`;
    }
    case "Failed": {
      const at = firstWith(task, "failed");
      if (!at) return "Stalled before it could begin.";
      const record = task.graph!.nodes[at];
      const n = nodeName(at);
      const tries = record.attempts;
      return `Stalled at ${n.label.toLowerCase()}${n.index != null ? ` ${n.index}` : ""}${tries > 0 ? ` after ${tries} ${tries === 1 ? "try" : "tries"}` : ""}.`;
    }
    case "Completed":
      return `Finished in ${formatDuration(task.updated_at - task.created_at)}, ${timeAgo(task.updated_at, now)}.`;
  }
}

export default function TaskDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { onTaskUpdate, onTaskDone, onTaskError } = useTasks();
  const lookup = useSubjectLookup();
  const actions = useTaskActions(() => navigate("/tasks"));

  const [task, setTask] = useState<TaskDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("work");
  const [selected, setSelected] = useState<string | null>(null);
  const userPicked = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      setTask(await getTask(id));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    userPicked.current = false;
    void load();
  }, [load]);

  useEffect(() => {
    const schedule = (taskId: string) => {
      if (taskId !== id || timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        void load();
      }, 150);
    };
    const offs = [
      onTaskUpdate(schedule),
      onTaskDone((e) => schedule(e.task_id)),
      onTaskError(schedule),
    ];
    return () => {
      offs.forEach((off) => off());
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [id, load, onTaskUpdate, onTaskDone, onTaskError]);

  // Follow the work until the reader picks a node themselves.
  useEffect(() => {
    if (!task || userPicked.current) return;
    setSelected(firstWith(task, "running") ?? firstWith(task, "failed") ?? null);
  }, [task]);

  const pick = (key: string) => {
    userPicked.current = true;
    setSelected(key);
  };

  const live = task?.status === "Running" || task?.status === "Pending";
  const now = useNow(live);
  const counts = useMemo(() => (task ? countsOf(task) : null), [task]);

  if (loading) {
    return (
      <div className="flex min-h-[calc(100vh-57px)] items-center justify-center paper-texture text-text-tertiary">
        <ThinkingDots className="gap-1 [&>span]:h-1.5 [&>span]:w-1.5" />
      </div>
    );
  }

  if (!task) {
    return (
      <div className="flex min-h-[calc(100vh-57px)] flex-col items-center justify-center gap-4 paper-texture px-6 text-center">
        <span className="display-hero text-[6rem] leading-none text-foreground/[0.06] select-none">∅</span>
        <p className="font-display italic text-text-secondary">{error || "This account is no longer in the record."}</p>
        <Link to="/tasks" className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
          Return to the scriptorium
        </Link>
      </div>
    );
  }

  const kind = taskKind(task.name);
  const subject = taskSubject(task, lookup);
  const failed = task.status === "Failed";
  const finished = task.status === "Completed" || failed;
  const graph = task.graph;
  const hasGraph = graph && Object.keys(graph.nodes).length > 0;

  return (
    <div className="paper-texture relative min-h-[calc(100vh-57px)] overflow-hidden flex flex-col pb-20 md:pb-0">
      <Watermark />
      <div className="relative mx-auto w-full max-w-6xl flex-1 flex flex-col px-6 md:px-8">
        <header className="pt-8 md:pt-10">
          <div className="flex items-baseline justify-between text-text-tertiary" style={mastheadStyle}>
            <span>Metis · The Scriptorium</span>
            <span className="hidden sm:inline tabular-nums">Folio {task.id.slice(0, 8)}</span>
          </div>
          <div className="mt-3 h-px w-full bg-border/40" />
        </header>

        <main className="flex-1 py-10 md:py-12">
          <Link
            to="/tasks"
            className="mb-10 inline-flex items-center gap-1.5 text-text-tertiary transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="label-whisper">Return to the scriptorium</span>
          </Link>

          {/* Hero */}
          <section className="mb-10 flex flex-col gap-8 md:flex-row md:items-end md:justify-between animate-blur-in">
            <div className="relative min-w-0 max-w-2xl">
              <span
                className="pointer-events-none absolute -top-12 -left-3 select-none font-display italic leading-none"
                style={{ fontSize: "9rem", color: "hsl(var(--foreground) / 0.035)" }}
                aria-hidden
              >
                {kind.glyph}
              </span>
              <p className="label-whisper relative mb-3 text-text-tertiary">{kind.kind}</p>
              <h1 className="display-hero relative text-4xl md:text-5xl text-foreground text-balance leading-tight">
                {subject.title}
              </h1>
              <div
                className="relative h-px w-12 mt-5 mb-4 animate-reveal-line"
                style={{ backgroundColor: "hsl(var(--amber))", transformOrigin: "left" }}
              />
              <p
                className={cn(
                  "relative flex items-center gap-2 font-display text-base italic leading-relaxed",
                  failed ? "text-destructive/80" : "text-text-secondary",
                )}
              >
                {task.status === "Running" && <ThinkingDots amber className="shrink-0" />}
                {statusSentence(task, now)}
              </p>
              <p className="relative mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-text-tertiary">
                <span className="label-whisper">Began {clockTime(task.created_at)}</span>
                <span className="text-text-tertiary/40">·</span>
                <span className="label-whisper">{timeAgo(task.created_at, now)}</span>
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {subject.link && (
                <Link
                  to={subject.link}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-border/50 px-4 py-2 text-text-secondary transition-all duration-200 hover:border-amber/40 hover:text-foreground"
                >
                  <span className="font-display text-sm italic">Open the study</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              )}
              {finished && (
                <button
                  onClick={() => actions.askDelete({ id: task.id, title: subject.title })}
                  disabled={actions.busy === task.id}
                  className="rounded-full px-4 py-2 font-display text-sm italic text-text-tertiary transition-colors hover:text-foreground disabled:opacity-40"
                >
                  Strike from the record
                </button>
              )}
              {failed && (
                <button
                  onClick={() => void actions.retry(task.id)}
                  disabled={actions.busy === task.id}
                  className="group inline-flex items-center gap-2.5 rounded-full bg-foreground px-6 py-2.5 text-background shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-medium disabled:translate-y-0 disabled:opacity-60"
                >
                  {actions.busy === task.id ? (
                    <ThinkingDots />
                  ) : (
                    <span className="font-display text-sm italic">Take it up again</span>
                  )}
                </button>
              )}
            </div>
          </section>

          {counts && counts.total > 0 && (
            <div className="mb-10 flex items-center gap-4">
              <TaskRail nodes={counts} pending={live} className="flex-1" />
              <span className="label-whisper shrink-0 text-text-tertiary tabular-nums">
                {settledCount(counts)}/{counts.total} steps
              </span>
            </div>
          )}

          {(failed && task.error && !firstWith(task, "failed")) || actions.error ? (
            <div className="mb-10 rounded-xl border border-destructive/20 bg-destructive/[0.04] p-5 animate-blur-in">
              <p className="label-whisper mb-2 text-destructive/80">What went wrong</p>
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-foreground/75">
                {actions.error ?? prettyError(task.error ?? "")}
              </pre>
            </div>
          ) : null}

          {/* Tabs */}
          <nav className="mb-8 flex items-center gap-7 border-b border-border/30">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "-mb-px border-b pb-3 transition-colors duration-200",
                  tab === t.id
                    ? "border-amber text-foreground"
                    : "border-transparent text-text-tertiary hover:text-foreground",
                )}
              >
                <span className="font-display text-sm italic">{t.label}</span>
              </button>
            ))}
          </nav>

          {tab === "work" && (
            <div key="work" className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_19rem] animate-fade-in">
              <div className="min-w-0">
                <div className="rounded-xl border border-border/30 bg-card/40 p-6 shadow-soft">
                  {hasGraph ? (
                    <TaskGraph graph={graph!} now={now} selected={selected} onSelect={pick} />
                  ) : (
                    <div className="flex flex-col items-center py-16 text-center">
                      <span className="display-hero text-[5rem] leading-none text-foreground/[0.06] select-none">◇</span>
                      <p className="mt-3 font-display text-sm italic text-foreground/60">
                        No steps taken yet. The first will appear the moment it begins.
                      </p>
                    </div>
                  )}
                </div>
                {hasGraph && (
                  <div className="mt-4 px-1">
                    <TaskGraphLegend />
                  </div>
                )}
              </div>
              <aside className="max-w-md lg:sticky lg:top-[4.5rem] lg:max-w-none lg:self-start">
                {hasGraph && (
                  <NodeInspector graph={graph!} nodeKey={selected} now={now} onSelect={pick} />
                )}
              </aside>
            </div>
          )}

          {tab === "params" && (
            <div key="params" className="max-w-3xl rounded-xl bg-surface p-6 animate-fade-in">
              <JsonTree value={task.params} />
            </div>
          )}

          {tab === "store" && (
            <div key="store" className="max-w-3xl animate-fade-in">
              <p className="mb-4 font-display text-sm italic text-text-tertiary">
                What the work has written down so far — the state it resumes from.
              </p>
              <div className="rounded-xl bg-surface p-6">
                <JsonTree value={task.store} />
              </div>
            </div>
          )}
        </main>

        <footer className="pb-8 md:pb-10">
          <div className="h-px w-full bg-border/30 mb-4" />
          <div className="flex items-baseline justify-between text-text-tertiary" style={mastheadStyle}>
            <span>μῆτις · gr. mêtis — cunning intelligence</span>
            <span>—  fol. x  —</span>
          </div>
        </footer>
      </div>
      {actions.dialog}
    </div>
  );
}
