import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  listTasks,
  subscribeTaskEvents,
  type BackgroundTask,
  type TaskDoneEvent,
  type TaskName,
} from "@/lib/service";

type DoneListener = (event: TaskDoneEvent) => void;
type ErrorListener = (taskId: string) => void;
type UpdateListener = (taskId: string) => void;

interface TasksContextValue {
  /** Recent tasks of every status, newest first (housekeeping included). */
  tasks: BackgroundTask[];
  loading: boolean;
  /** Pending or running work the user cares about (housekeeping excluded). */
  active: BackgroundTask[];
  /** Active tasks of a specific type. */
  byType: (name: TaskName) => BackgroundTask[];
  /** Find an active task by its dedup identity (e.g. `path:/foo.pdf`). */
  byIdentity: (identity: string) => BackgroundTask | undefined;
  /** Force-refresh from backend (useful after spawning a task). */
  refresh: () => Promise<void>;
  /** Subscribe to `task:done` payloads — fires for every completion. */
  onTaskDone: (listener: DoneListener) => () => void;
  /** Subscribe to `task:error` — fires with the failed task id. */
  onTaskError: (listener: ErrorListener) => () => void;
  /** Subscribe to `task:update` — fires with the id of any task whose state was written. */
  onTaskUpdate: (listener: UpdateListener) => () => void;
}

const TasksCtx = createContext<TasksContextValue | null>(null);

const ACTIVE_STATUSES = new Set(["Pending", "Running"]);
/** Graph writes arrive in bursts (mark, attempt, admit…); coalesce them into one fetch. */
const REFRESH_DEBOUNCE_MS = 200;

function useListeners<L extends (arg: never) => void>() {
  const ref = useRef<Set<L>>(new Set());
  const subscribe = useCallback((listener: L) => {
    ref.current.add(listener);
    return () => {
      ref.current.delete(listener);
    };
  }, []);
  const emit = useCallback((arg: Parameters<L>[0]) => {
    ref.current.forEach((l) => {
      try {
        l(arg);
      } catch (e) {
        console.error("[Metis] task listener threw:", e);
      }
    });
  }, []);
  return { subscribe, emit };
}

export function TasksProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<BackgroundTask[]>([]);
  const [loading, setLoading] = useState(true);
  const { subscribe: onTaskDone, emit: emitDone } = useListeners<DoneListener>();
  const { subscribe: onTaskError, emit: emitError } = useListeners<ErrorListener>();
  const { subscribe: onTaskUpdate, emit: emitUpdate } = useListeners<UpdateListener>();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    try {
      setTasks(await listTasks());
    } catch (e) {
      console.error("[Metis] failed to list tasks:", e);
    }
  }, []);

  const scheduleRefresh = useCallback(() => {
    if (timerRef.current) return;
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void refresh();
    }, REFRESH_DEBOUNCE_MS);
  }, [refresh]);

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    let cancelled = false;

    (async () => {
      unlisten = await subscribeTaskEvents({
        onUpdate: (event) => {
          scheduleRefresh();
          emitUpdate(event.task_id);
        },
        onDone: (event) => {
          void refresh();
          emitDone(event);
        },
        onError: (taskId) => {
          void refresh();
          emitError(taskId);
        },
      });
      await refresh();
      if (!cancelled) setLoading(false);
    })().catch((e) => {
      console.error("[Metis] TasksProvider init failed:", e);
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
      if (unlisten) unlisten();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [refresh, scheduleRefresh, emitDone, emitError, emitUpdate]);

  const value = useMemo<TasksContextValue>(() => {
    const active = tasks.filter((t) => ACTIVE_STATUSES.has(t.status) && t.name !== "cleanup");
    return {
      tasks,
      loading,
      active,
      byType: (name) => active.filter((t) => t.name === name),
      byIdentity: (identity) => active.find((t) => t.identity === identity),
      refresh,
      onTaskDone,
      onTaskError,
      onTaskUpdate,
    };
  }, [tasks, loading, refresh, onTaskDone, onTaskError, onTaskUpdate]);

  return <TasksCtx.Provider value={value}>{children}</TasksCtx.Provider>;
}

export function useTasks(): TasksContextValue {
  const value = useContext(TasksCtx);
  if (!value) {
    throw new Error("useTasks must be used within TasksProvider");
  }
  return value;
}
