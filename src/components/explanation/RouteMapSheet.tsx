import { useEffect, useMemo, useState } from "react";
import * as SheetPrimitive from "@radix-ui/react-dialog";
import { Waypoints, X } from "lucide-react";
import type { ExplanationArtifacts } from "@/lib/service";
import { nodeHeadline } from "@/lib/service";
import { MathInline } from "@/lib/markdown";
import { cn } from "@/lib/utils";
import { DiscoveryMap } from "./DiscoveryMap";
import { DiscoveryNodeCard } from "./DiscoveryNodeCard";
import { KindLegend } from "./KindMark";
import { KIND_LABEL, ancestorsOf, indexDiscovery, stepStates, walkedIn } from "./discovery";

/**
 * "Where are we?" — a drawer over the teaching hall that places the passage
 * being read on the map of the discovery, with the steps it rests on lit.
 */
export function RouteMapSheet({
  artifact,
  readerLesson,
  readerStep,
}: {
  artifact: ExplanationArtifacts;
  /** Lesson of the passage on screen. */
  readerLesson: number;
  /** Teaching-order index of the passage on screen, within its lesson. */
  readerStep: number;
}) {
  const [open, setOpen] = useState(false);
  const lessons = artifact.explanation.lessons;
  const lessonIdx = Math.min(readerLesson, lessons.length - 1);
  const lesson = lessons[lessonIdx];
  const walked = walkedIn(artifact.progress, lessonIdx, lesson);
  const hereId = lesson.order[Math.min(readerStep, lesson.order.length - 1)] ?? null;
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (open) setPicked(null);
  }, [open, hereId]);

  const index = useMemo(() => indexDiscovery(lesson), [lesson]);
  const states = useMemo(() => {
    const s = stepStates(lesson, walked, false, null);
    if (hereId) s.set(hereId, "current");
    return s;
  }, [lesson, walked, hereId]);
  const lit = useMemo(() => (hereId ? ancestorsOf(index, hereId) : undefined), [index, hereId]);

  const here = hereId ? index.byId.get(hereId) : undefined;
  const selectedId = picked ?? hereId;
  const selected = selectedId ? index.byId.get(selectedId) : undefined;

  return (
    <SheetPrimitive.Root open={open} onOpenChange={setOpen}>
      <SheetPrimitive.Trigger asChild>
        <button
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-full text-text-tertiary transition-colors hover:text-foreground",
            open && "text-foreground",
          )}
          aria-label="Where are we on the route?"
          title="Where are we?"
        >
          <Waypoints className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </SheetPrimitive.Trigger>
      <SheetPrimitive.Portal>
        <SheetPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/[0.08] backdrop-blur-[1px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <SheetPrimitive.Content
          className={cn(
            "fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col border-l border-border/40 bg-background/95 shadow-large backdrop-blur-xl sm:max-w-[30rem]",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right data-[state=closed]:duration-300 data-[state=open]:duration-500",
          )}
        >
          <header className="relative px-7 pt-7 pb-5">
            <p className="label-whisper mb-2 text-text-tertiary">
              {lessons.length > 1
                ? `Lesson ${lessonIdx + 1} of ${lessons.length} · ${lesson.title}`
                : "The route so far"}
            </p>
            <SheetPrimitive.Title className="font-display text-2xl italic text-foreground">
              Where we are
            </SheetPrimitive.Title>
            <div
              className="mt-3 mb-3 h-px w-10 animate-reveal-line"
              style={{ backgroundColor: "hsl(var(--amber))", transformOrigin: "left" }}
            />
            <SheetPrimitive.Description asChild>
              <div className="font-display text-sm italic leading-relaxed text-text-secondary">
                {here ? (
                  <>
                    <span className="label-whisper not-italic mr-2 text-amber">
                      {KIND_LABEL[here.kind]} · {here.id}
                    </span>
                    <span className="line-clamp-3">
                      <MathInline>{nodeHeadline(here)}</MathInline>
                    </span>
                  </>
                ) : (
                  "The route lies ahead."
                )}
              </div>
            </SheetPrimitive.Description>
            <SheetPrimitive.Close
              className="absolute right-5 top-5 grid h-8 w-8 place-items-center rounded-full text-text-tertiary transition-colors hover:text-foreground focus:outline-none"
              aria-label="Close"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </SheetPrimitive.Close>
          </header>

          <div className="flex-1 overflow-y-auto px-5 pb-8">
            {lit && lit.size > 0 && (
              <p className="mb-3 px-2 font-display text-xs italic text-text-tertiary">
                Lit: the {lit.size} {lit.size === 1 ? "step" : "steps"} this one rests on.
              </p>
            )}
            <div className="rounded-xl border border-border/30 bg-card/40 p-3">
              <DiscoveryMap
                lesson={lesson}
                states={states}
                selected={selectedId}
                onSelect={setPicked}
                lit={lit}
                compact
              />
            </div>
            <div className="mt-3 px-2">
              <KindLegend />
            </div>
            {selected && selected.id !== hereId && (
              <div className="mt-8 px-2">
                <DiscoveryNodeCard
                  node={selected}
                  lesson={lesson}
                  index={index}
                  states={states}
                  onSelect={setPicked}
                />
              </div>
            )}
          </div>
        </SheetPrimitive.Content>
      </SheetPrimitive.Portal>
    </SheetPrimitive.Root>
  );
}
