import { Link, useLocation } from "react-router-dom";
import { Feather } from "lucide-react";
import { useTasks } from "@/context/TasksContext";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { cn } from "@/lib/utils";
import { TaskRail, ThinkingDots } from "./TaskRail";
import { useSubjectLookup } from "./hooks";
import { runningPhrase, taskKind, taskSubject } from "./taskMeta";

const NUMBERS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

function handsAtWork(n: number): string {
  if (n === 0) return "All quiet.";
  const word = NUMBERS[n] ?? String(n);
  return `${word} ${n === 1 ? "hand" : "hands"} at work.`;
}

/** The nav's quill: a pulse while Metis works in the background, a glance on hover, the Scriptorium on click. */
export function ScriptoriumIndicator() {
  const location = useLocation();
  const { active, tasks } = useTasks();
  const lookup = useSubjectLookup();
  const stalled = tasks.filter((t) => t.status === "Failed" && t.name !== "cleanup").length;
  const isHere = location.pathname.startsWith("/tasks");
  const working = active.length > 0;

  return (
    <HoverCard openDelay={120} closeDelay={100}>
      <HoverCardTrigger asChild>
        <Link
          to="/tasks"
          aria-label="The Scriptorium"
          className={cn(
            "relative hidden items-center justify-center rounded-lg p-2 transition-colors duration-200 md:flex",
            isHere || working ? "text-foreground" : "text-text-tertiary hover:text-foreground",
          )}
        >
          <Feather className="h-[18px] w-[18px]" strokeWidth={isHere ? 2 : 1.5} />
          {working && (
            <span
              className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full animate-pulse-soft"
              style={{ backgroundColor: "hsl(var(--amber))" }}
            />
          )}
        </Link>
      </HoverCardTrigger>
      <HoverCardContent
        align="end"
        sideOffset={10}
        className="w-80 overflow-hidden rounded-lg border-border/50 bg-card/95 p-0 shadow-large backdrop-blur-xl"
      >
        <div className="px-5 pt-4 pb-3">
          <p className="label-whisper mb-1.5 text-text-tertiary">The Scriptorium</p>
          <p className="font-display text-base italic text-foreground">
            {handsAtWork(active.length)}
            {stalled > 0 && (
              <span className="ml-2 text-sm text-destructive/75">{stalled} stalled</span>
            )}
          </p>
        </div>

        {working && (
          <div className="max-h-72 overflow-y-auto border-t border-border/30">
            {active.map((task, i) => {
              const subject = taskSubject(task, lookup);
              const phrase = runningPhrase(task);
              return (
                <Link
                  key={task.id}
                  to={`/tasks/${task.id}`}
                  className="block border-b border-border/20 px-5 py-3.5 transition-colors last:border-0 hover:bg-surface-hover/40 animate-blur-in opacity-0"
                  style={{ animationDelay: `${Math.min(i * 45, 300)}ms` }}
                >
                  <p className="truncate font-display text-sm italic text-foreground">{subject.title}</p>
                  <p className="mt-1 flex items-center gap-2 text-text-tertiary">
                    <span className="label-whisper">{taskKind(task.name).kind}</span>
                    <span className="text-text-tertiary/40">·</span>
                    <span className="flex min-w-0 items-center gap-1.5 font-display text-xs italic">
                      {task.status === "Running" && <ThinkingDots amber className="shrink-0" />}
                      <span className="truncate">
                        {task.status === "Pending" ? "waiting for a free hand" : (phrase ?? subject.detail)}
                      </span>
                    </span>
                  </p>
                  <TaskRail nodes={task.nodes} pending className="mt-2.5" />
                </Link>
              );
            })}
          </div>
        )}

        <Link
          to="/tasks"
          className="flex items-center justify-between border-t border-border/30 bg-surface/40 px-5 py-2.5 text-text-tertiary transition-colors hover:text-foreground"
        >
          <span className="font-display text-xs italic">Open the scriptorium →</span>
          <span className="label-whisper text-text-tertiary/60">⌘⇧T</span>
        </Link>
      </HoverCardContent>
    </HoverCard>
  );
}
