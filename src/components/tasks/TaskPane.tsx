import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useTasks } from "@/context/TasksContext";
import { getTask, type TaskDetail } from "@/lib/service";
import { cn } from "@/lib/utils";
import { TaskGraph, TaskGraphLegend } from "./TaskGraph";
import { NodeInspector } from "./NodeInspector";
import { JsonTree } from "./JsonTree";
import { TaskRail, ThinkingDots } from "./TaskRail";
import { useNow, useSubjectLookup } from "./hooks";
import { useTaskActions } from "./useTaskActions";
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
} from "./taskMeta";

type Tab = "work" | "params" | "store";

const TABS: { id: Tab; label: string }[] = [
  { id: "work", label: "Graph" },
  { id: "params", label: "Params" },
  { id: "store", label: "Store" },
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

export function TaskPane({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const { onTaskUpdate, onTaskDone, onTaskError } = useTasks();
  const lookup = useSubjectLookup();
  const actions = useTaskActions(onDeleted);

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
      <div className="flex flex-1 items-center justify-center text-text-tertiary">
        <ThinkingDots className="gap-1 [&>span]:h-1.5 [&>span]:w-1.5" />
      </div>
    );
  }

  if (!task) {
    return (
      <div className="flex flex-1 items-center justify-center px-6 text-center">
        <p className="font-display italic text-text-secondary">{error || "This task is no longer in the record."}</p>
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
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-col gap-4 border-b border-border/30 px-8 pt-7 pb-5 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <p className="label-whisper mb-2 text-text-tertiary">
            {kind.kind}
            <span className="mx-2 text-text-tertiary/40">·</span>
            <span className="tabular-nums normal-case tracking-normal">{task.id.slice(0, 8)}</span>
          </p>
          <h2 className="display-hero truncate text-3xl leading-tight text-foreground">{subject.title}</h2>
          <p
            className={cn(
              "mt-2 flex items-center gap-2 font-display text-sm italic",
              failed ? "text-destructive/80" : "text-text-secondary",
            )}
          >
            {task.status === "Running" && <ThinkingDots amber className="shrink-0" />}
            {statusSentence(task, now)}
            <span className="text-text-tertiary/40">·</span>
            <span className="text-text-tertiary">began {clockTime(task.created_at)}</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {subject.link && (
            <Link
              to={subject.link}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border/50 px-3.5 py-2 text-sm text-text-secondary transition-colors hover:border-foreground/20 hover:text-foreground"
            >
              Open the study
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
          {finished && (
            <button
              onClick={() => actions.askDelete({ id: task.id, title: subject.title })}
              disabled={actions.busy === task.id}
              className="rounded-lg px-3.5 py-2 text-sm text-text-tertiary transition-colors hover:text-foreground disabled:opacity-40"
            >
              Delete
            </button>
          )}
          {failed && (
            <button
              onClick={() => void actions.retry(task.id)}
              disabled={actions.busy === task.id}
              className="inline-flex items-center rounded-lg bg-foreground px-4 py-2 text-sm text-background transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {actions.busy === task.id ? <ThinkingDots /> : "Retry"}
            </button>
          )}
        </div>
      </header>

      {counts && counts.total > 0 && (
        <div className="flex items-center gap-4 border-b border-border/20 px-8 py-3">
          <TaskRail nodes={counts} pending={live} className="flex-1" />
          <span className="shrink-0 text-xs text-text-tertiary tabular-nums">
            {settledCount(counts)}/{counts.total} nodes
          </span>
        </div>
      )}

      {((failed && task.error && !firstWith(task, "failed")) || actions.error) && (
        <div className="border-b border-destructive/20 bg-destructive/[0.04] px-8 py-4">
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-foreground/75">
            {actions.error ?? prettyError(task.error ?? "")}
          </pre>
        </div>
      )}

      <nav className="flex items-center gap-6 border-b border-border/30 px-8">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "-mb-px border-b py-3 text-sm transition-colors",
              tab === t.id ? "border-amber text-foreground" : "border-transparent text-text-tertiary hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "work" && (
        <div className="flex min-h-0 flex-1">
          <div className="relative min-w-0 flex-1 overflow-auto bg-surface/40">
            {hasGraph ? (
              <div className="p-10">
                <TaskGraph graph={graph!} now={now} selected={selected} onSelect={pick} />
              </div>
            ) : (
              <p className="p-10 font-display text-sm italic text-text-tertiary">
                No nodes yet. The first appears the moment it begins.
              </p>
            )}
            {hasGraph && (
              <div className="sticky bottom-0 left-0 border-t border-border/20 bg-background/85 px-8 py-3 backdrop-blur">
                <TaskGraphLegend />
              </div>
            )}
          </div>
          {hasGraph && (
            <aside className="w-80 shrink-0 overflow-y-auto border-l border-border/30 px-6 py-6">
              <NodeInspector graph={graph!} nodeKey={selected} now={now} onSelect={pick} />
            </aside>
          )}
        </div>
      )}

      {tab !== "work" && (
        <div className="min-h-0 flex-1 overflow-auto px-8 py-6">
          <div className="max-w-5xl rounded-xl bg-surface p-6">
            <JsonTree value={tab === "params" ? task.params : task.store} />
          </div>
        </div>
      )}
      {actions.dialog}
    </div>
  );
}
