import { useParams, Link, useNavigate } from "react-router-dom";
import { Watermark } from "@/components/Watermark";
import { ArrowLeft, ArrowRight, Check, ChevronDown } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  explanationCounts,
  getExplanation,
  lessonSteps,
  nodeHeadline,
  teachingInit,
  type ExplanationRow,
} from "@/lib/service";
import { journeyGlyph } from "@/lib/editorial";
import { MathInline, MathMarkdown, PROSE_CLASSES } from "@/lib/markdown";
import { DiscoveryMap } from "@/components/explanation/DiscoveryMap";
import { DiscoveryNodeCard } from "@/components/explanation/DiscoveryNodeCard";
import { KindLegend, KindMark } from "@/components/explanation/KindMark";
import { MaterialSheet } from "@/components/explanation/MaterialSheet";
import {
  KIND_LABEL,
  PROBLEM_ID,
  bodyFields,
  indexDiscovery,
  sourcesOf,
  stepStates,
  walkedIn,
} from "@/components/explanation/discovery";

type View = "route" | "map";

export default function ExplanationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const numericId = id !== undefined ? Number(id) : NaN;
  const [row, setRow] = useState<ExplanationRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [view, setView] = useState<View>("route");
  const [openStep, setOpenStep] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [lessonPick, setLessonPick] = useState<number | null>(null);

  useEffect(() => {
    if (!Number.isFinite(numericId)) {
      setLoading(false);
      setError("Invalid explanation");
      return;
    }
    setLoading(true);
    setError(null);
    getExplanation(numericId)
      .then(setRow)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [numericId]);

  const lessons = row?.explanation.lessons ?? [];
  const multi = lessons.length > 1;
  const concept = !!row && row.explanation.source !== "problem";
  const { completed: completedSteps, total: totalSteps } = row
    ? explanationCounts(row)
    : { completed: 0, total: 0 };
  const allDone = totalSteps > 0 && completedSteps >= totalSteps;
  const progressRatio = totalSteps > 0 ? completedSteps / totalSteps : 0;

  const glyph = useMemo(() => (row ? journeyGlyph(row.id) : ""), [row]);

  const readingLesson = row && !row.progress.is_complete ? row.progress.lesson_idx : 0;
  const lessonIdx = Math.min(lessonPick ?? readingLesson, Math.max(lessons.length - 1, 0));
  const lesson = lessons[lessonIdx];
  const steps = useMemo(() => (lesson ? lessonSteps(lesson) : []), [lesson]);
  const walked = row && lesson ? walkedIn(row.progress, lessonIdx, lesson) : 0;
  const lessonDone = !!lesson && lesson.order.length > 0 && walked >= lesson.order.length;
  const isHere = !!row && !row.progress.is_complete && row.progress.lesson_idx === lessonIdx;
  const currentId = isHere && lesson ? (lesson.order[walked] ?? null) : null;
  const index = useMemo(() => (lesson ? indexDiscovery(lesson) : null), [lesson]);
  const states = useMemo(
    () => (lesson ? stepStates(lesson, walked, lessonDone, currentId) : new Map()),
    [lesson, walked, lessonDone, currentId],
  );
  const selectedId = picked ?? currentId ?? lesson?.order[0] ?? null;
  const selectedNode = selectedId && index ? index.byId.get(selectedId) : undefined;

  const chooseLesson = (i: number) => {
    setLessonPick(i);
    setOpenStep(null);
    setPicked(null);
  };

  const handleContinue = async () => {
    if (starting) return;
    setStarting(true);
    try {
      await teachingInit("Explanation", numericId);
      navigate("/teach");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[calc(100vh-57px)] items-center justify-center gap-1 paper-texture text-text-tertiary">
        <span className="thinking-dot h-1.5 w-1.5 rounded-full bg-current opacity-40" />
        <span className="thinking-dot h-1.5 w-1.5 rounded-full bg-current opacity-40" />
        <span className="thinking-dot h-1.5 w-1.5 rounded-full bg-current opacity-40" />
      </div>
    );
  }

  if (error || !row) {
    return (
      <div className="flex min-h-[calc(100vh-57px)] flex-col items-center justify-center gap-4 paper-texture px-6">
        <p className="text-text-secondary">{error || "Explanation not found"}</p>
        <Link to="/studies" className="text-sm font-medium text-foreground underline-offset-4 hover:underline">
          Return to the study
        </Link>
      </div>
    );
  }

  const title = row.title || (concept ? "Untitled concept" : "Untitled explanation");
  const progressLabel = multi
    ? allDone
      ? `${lessons.length} lessons walked`
      : `lesson ${row.progress.lesson_idx + 1} of ${lessons.length}`
    : `step ${completedSteps} of ${totalSteps}`;

  const continueButton = (
    <Button
      onClick={() => void handleContinue()}
      disabled={starting}
      className="rounded-xl px-6 shadow-soft"
    >
      {starting ? (
        <>
          <span className="mr-2 flex items-center gap-0.5">
            <span className="thinking-dot h-1 w-1 rounded-full bg-current" />
            <span className="thinking-dot h-1 w-1 rounded-full bg-current" />
            <span className="thinking-dot h-1 w-1 rounded-full bg-current" />
          </span>
          Starting…
        </>
      ) : allDone ? (
        <>
          <Check className="mr-2 h-4 w-4" />
          Revisit
        </>
      ) : completedSteps > 0 ? (
        <>
          Continue
          <ArrowRight className="ml-2 h-4 w-4" />
        </>
      ) : (
        <>
          Begin the walk
          <ArrowRight className="ml-2 h-4 w-4" />
        </>
      )}
    </Button>
  );

  return (
    <div className="paper-texture relative min-h-[calc(100vh-57px)] overflow-hidden spread:overflow-visible px-6 py-8 pb-32 spread:pb-8">
      <Watermark />
      <div className="mx-auto max-w-2xl spread:grid spread:max-w-[84rem] spread:grid-cols-[minmax(0,28rem)_minmax(0,48rem)] spread:gap-x-32 spread:items-start">

        {/* ── Verso: the title page (sticky on a spread) ── */}
        <div className="spread:sticky spread:top-[4.5rem] spread:self-start">
        {/* Back nav */}
        <Link
          to="/studies"
          className="mb-10 inline-flex items-center gap-1.5 text-text-tertiary transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="label-whisper">Return to the study</span>
        </Link>

        {/* Header — explanation glyph watermark behind */}
        <header className="relative mb-12 animate-blur-in">
          <span
            className="pointer-events-none absolute -top-10 -right-4 select-none font-display italic leading-none"
            style={{ fontSize: "clamp(10rem, 22vw, 18rem)", color: "hsl(var(--foreground) / 0.035)" }}
            aria-hidden
          >
            {glyph}
          </span>

          <p className="label-whisper text-text-tertiary mb-4 relative z-10">
            {concept ? "A concept" : "A worked problem"}
          </p>
          <h1 className="display-hero text-4xl md:text-5xl text-foreground leading-tight mb-0 relative z-10">
            {title}
          </h1>
          <div
            className="h-px w-12 mt-5 mb-5 animate-reveal-line relative z-10"
            style={{ backgroundColor: "hsl(var(--amber))", transformOrigin: "left" }}
          />
          <p className="font-display italic text-base text-text-secondary leading-relaxed relative z-10 max-w-md">
            {concept
              ? "Each lesson is a question; each answer, an idea you find for yourself."
              : "The route from first grasp to the applied result, worked one step at a time."}
          </p>
          <p className="label-whisper text-text-tertiary tabular-nums relative z-10 mt-3">
            {multi && `${lessons.length} lessons · `}
            {totalSteps > 0 ? `${totalSteps} ${totalSteps === 1 ? "step" : "steps"}` : "no steps yet"}
          </p>
          {concept && (
            <MaterialSheet
              explanationId={row.id}
              title={title}
              trigger={
                <button className="group relative z-10 mt-5 inline-flex items-center gap-1.5 font-display text-sm italic text-text-secondary transition-colors hover:text-foreground">
                  Read the material
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              }
            />
          )}
        </header>

        {/* Verso action — the spread's title page carries progress + CTA;
            below the breakpoint this is hidden and the fixed bar does the job. */}
        {steps.length > 0 && (
          <div className="mt-2 hidden animate-blur-in spread:block">
            <div className="mb-4 flex items-baseline gap-3">
              <span className="font-display italic text-xs text-text-tertiary tabular-nums">
                {progressLabel}
              </span>
              <div className="relative h-px flex-1 overflow-hidden bg-border/30">
                {totalSteps > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 transition-[width] duration-700 ease-out"
                    style={{ width: `${progressRatio * 100}%`, backgroundColor: "hsl(var(--amber))", opacity: 0.7 }}
                  />
                )}
              </div>
            </div>
            {continueButton}
          </div>
        )}

        {view === "map" && selectedNode && index && (
          <DiscoveryNodeCard
            node={selectedNode}
            lesson={lesson}
            index={index}
            states={states}
            onSelect={setPicked}
            className="mt-14 hidden max-h-[calc(100vh-24rem)] overflow-y-auto pr-2 spread:block"
          />
        )}
        </div>

        {/* ── Recto: the route ── */}
        <div>

        {multi && (
          <section className="mb-14 animate-blur-in">
            <div className="mb-1 flex items-baseline gap-4">
              <span className="label-whisper text-text-tertiary">The Lessons</span>
              <div className="h-px flex-1 bg-border/30" />
              <span className="label-whisper text-text-tertiary tabular-nums">
                {lessons.length} questions
              </span>
            </div>
            <ol>
              {lessons.map((l, i) => {
                const w = walkedIn(row.progress, i, l);
                const done = l.order.length > 0 && w >= l.order.length;
                const here = !row.progress.is_complete && row.progress.lesson_idx === i;
                const chosen = i === lessonIdx;
                return (
                  <li key={i} className="border-b border-border/15 last:border-0">
                    <button
                      type="button"
                      onClick={() => chooseLesson(i)}
                      aria-current={chosen ? "true" : undefined}
                      className="group flex w-full items-baseline gap-4 py-4 text-left"
                    >
                      <span
                        className={cn(
                          "w-6 shrink-0 font-display italic tabular-nums transition-colors",
                          chosen ? "text-amber" : "text-text-tertiary group-hover:text-foreground",
                        )}
                      >
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            "block font-display text-[1.05rem] italic leading-snug transition-colors",
                            chosen ? "text-foreground" : "text-foreground/75 group-hover:text-foreground",
                          )}
                        >
                          <MathInline>{l.title}</MathInline>
                        </span>
                        {chosen && l.question && (
                          <span className="mt-2 block font-display text-sm italic leading-relaxed text-text-secondary animate-blur-in">
                            <MathInline>{l.question}</MathInline>
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-display text-[11px] italic tabular-nums text-text-tertiary">
                        {here ? (
                          <span className="text-amber">you are here</span>
                        ) : done ? (
                          <span className="inline-flex items-center gap-1">
                            <Check className="h-3 w-3" style={{ color: "hsl(var(--amber))", opacity: 0.7 }} />
                            walked
                          </span>
                        ) : (
                          `${l.order.length} steps`
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {steps.length === 0 ? (
          <p className="mt-4 font-display italic text-sm text-text-secondary animate-blur-in">
            This explanation has no steps yet.
          </p>
        ) : (
          <>
            {/* Section header: Route | Map */}
            <div className="mb-2 flex items-baseline gap-5">
              {(["route", "map"] as View[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={cn(
                    "-mb-px border-b pb-1 transition-colors duration-200",
                    view === v
                      ? "border-amber text-foreground"
                      : "border-transparent text-text-tertiary hover:text-foreground",
                  )}
                >
                  <span className="label-whisper">{v === "route" ? "The Route" : "The Map"}</span>
                </button>
              ))}
              <div className="h-px flex-1 bg-border/30" />
              <span className="label-whisper text-text-tertiary tabular-nums">
                {multi && `lesson ${lessonIdx + 1} · `}
                {walked}/{steps.length} steps
              </span>
            </div>

            {view === "route" && (
              <div key={`route-${lessonIdx}`} className="relative mt-4 animate-fade-in">
                <div className="absolute left-[4px] top-3 bottom-3 w-px bg-border/25" />

                {steps.map((step, i) => {
                  const done = i < walked || lessonDone;
                  const current = step.id === currentId;
                  const state = current ? "current" : done ? "done" : "ahead";
                  const open = done && openStep === step.id;
                  const sources = sourcesOf(step);
                  return (
                    <div
                      key={step.id}
                      className="relative flex gap-6 pb-9 last:pb-0 animate-blur-in opacity-0"
                      style={{ animationDelay: `${Math.min(i * 60, 400)}ms` }}
                    >
                      <span className="relative z-10 mt-[7px] shrink-0 rounded-full bg-background" aria-hidden>
                        <KindMark kind={step.kind} state={state} />
                      </span>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          disabled={!done}
                          onClick={() => setOpenStep(open ? null : step.id)}
                          className={cn("group block w-full text-left", done && "cursor-pointer")}
                          aria-expanded={done ? open : undefined}
                        >
                          <div className="flex items-baseline justify-between gap-3">
                            <span
                              className={cn("label-whisper", current ? "text-amber" : "text-text-tertiary")}
                              style={{ opacity: done && !current ? 0.7 : 1 }}
                            >
                              {KIND_LABEL[step.kind]} · {step.id}
                            </span>
                            {done && (
                              <span className="flex shrink-0 items-center gap-1.5 font-display text-[11px] italic text-text-tertiary transition-colors group-hover:text-foreground">
                                <Check className="h-3 w-3" style={{ color: "hsl(var(--amber))", opacity: 0.7 }} />
                                {open ? "close" : "read again"}
                                <ChevronDown
                                  className={cn("h-3 w-3 transition-transform duration-300", open && "rotate-180")}
                                />
                              </span>
                            )}
                            {current && (
                              <span className="shrink-0 font-display text-[11px] italic text-amber">you are here</span>
                            )}
                          </div>

                          <h3
                            className={cn(
                              "mt-1.5 font-display text-lg italic leading-snug transition-colors",
                              done && !current ? "text-text-secondary group-hover:text-foreground" : "text-foreground",
                              state === "ahead" && "text-foreground/75",
                            )}
                          >
                            <MathInline>{nodeHeadline(step)}</MathInline>
                          </h3>

                          <p className="mt-1.5 font-display text-xs italic text-text-tertiary/80">
                            from{" "}
                            {sources
                              .map((src) => (src === PROBLEM_ID ? "the problem" : src))
                              .join(" · ")}
                          </p>
                        </button>

                        {open && (
                          <div className="mt-5 space-y-4 border-l border-border/40 pl-5 animate-blur-in">
                            {bodyFields(step).map((f) => (
                              <section key={f.label}>
                                <p className="label-whisper mb-1.5 text-text-tertiary">{f.label}</p>
                                <div
                                  className={cn(
                                    PROSE_CLASSES,
                                    "prose-sm prose-p:text-[0.95rem] prose-p:leading-relaxed prose-p:text-foreground/80 prose-li:text-[0.95rem]",
                                  )}
                                >
                                  <MathMarkdown>{f.text}</MathMarkdown>
                                </div>
                              </section>
                            ))}
                            {bodyFields(step).length === 0 && (
                              <p className="font-display text-sm italic text-text-tertiary">
                                The headline says it all.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {view === "map" && index && (
              <div key={`map-${lessonIdx}`} className="mt-6 animate-fade-in">
                <p className="mb-5 max-w-lg font-display text-sm italic leading-relaxed text-text-tertiary">
                  The discovery as it was found — each step drawn from the ones above it. Choose any step to
                  read it closely.
                </p>
                <div className="rounded-xl border border-border/30 bg-card/30 p-4 shadow-soft md:p-6">
                  <DiscoveryMap
                    lesson={lesson}
                    states={states}
                    selected={selectedId}
                    onSelect={setPicked}
                  />
                </div>
                <div className="mt-4 px-1">
                  <KindLegend />
                </div>
                {selectedNode && (
                  <DiscoveryNodeCard
                    node={selectedNode}
                    lesson={lesson}
                    index={index}
                    states={states}
                    onSelect={setPicked}
                    className="mt-10 spread:hidden"
                  />
                )}
              </div>
            )}
          </>
        )}
        </div>
      </div>

      {/* Fixed action bar — narrow only; the spread lifts this into the verso */}
      {steps.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-background/90 backdrop-blur-xl spread:hidden">
          <div className="relative h-px w-full overflow-hidden bg-border/30">
            {totalSteps > 0 && (
              <div
                className="absolute inset-y-0 left-0 transition-[width] duration-700 ease-out"
                style={{
                  width: `${progressRatio * 100}%`,
                  backgroundColor: "hsl(var(--amber))",
                  opacity: 0.7,
                }}
              />
            )}
          </div>
          <div className="mx-auto flex max-w-2xl items-center justify-between px-6 py-3">
            <span className="font-display italic text-xs text-text-tertiary tabular-nums">
              {progressLabel}
            </span>
            {continueButton}
          </div>
        </div>
      )}
    </div>
  );
}
