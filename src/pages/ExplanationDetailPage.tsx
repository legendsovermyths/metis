import { useParams, Link, useNavigate } from "react-router-dom";
import { Watermark } from "@/components/Watermark";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  explanationCounts,
  explanationRef,
  getAllDialogues,
  getExplanation,
  teachingInit,
  type Dialogue,
  type ExplanationRow,
} from "@/lib/service";
import { journeyGlyph } from "@/lib/editorial";
import { MathInline } from "@/lib/markdown";
import { MaterialSheet } from "@/components/explanation/MaterialSheet";

function opening(content: string): string {
  const para =
    content
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .find((p) => p && !p.startsWith("$$") && !p.startsWith("#")) ?? "";
  if (para.length <= 320) return para;
  const cut = para.lastIndexOf(". ", 320);
  return cut > 80 ? para.slice(0, cut + 1) : para;
}

function PassageList({
  passages,
  here,
  onOpen,
  compact,
}: {
  passages: Dialogue[];
  here: number | null;
  onOpen: (d: Dialogue) => void;
  compact?: boolean;
}) {
  return (
    <ol className={compact ? "mt-3 space-y-1" : ""}>
      {passages.map((d, i) => {
        const current = d.id === here;
        return (
          <li key={d.id ?? i}>
            <button
              onClick={() => onOpen(d)}
              className={cn(
                "group flex w-full items-baseline gap-4 text-left transition-colors",
                compact ? "py-1" : "border-b border-border/15 py-3",
              )}
            >
              {!compact && (
                <span className="w-6 shrink-0 font-display text-sm italic tabular-nums text-text-tertiary">
                  {i + 1}
                </span>
              )}
              <span
                className={cn(
                  "min-w-0 flex-1 font-display italic leading-snug transition-colors group-hover:text-foreground",
                  compact ? "text-sm" : "text-[1.02rem]",
                  current ? "text-foreground" : "text-text-secondary",
                )}
              >
                <MathInline>{d.heading || `Passage ${i + 1}`}</MathInline>
              </span>
              {current && !compact && (
                <span className="shrink-0 font-display text-xs italic text-amber">you are here</span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export default function ExplanationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const numericId = id !== undefined ? Number(id) : NaN;
  const [row, setRow] = useState<ExplanationRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [passages, setPassages] = useState<Dialogue[]>([]);

  useEffect(() => {
    if (!Number.isFinite(numericId)) {
      setLoading(false);
      setError("Invalid explanation");
      return;
    }
    setLoading(true);
    setError(null);
    getAllDialogues("Explanation", numericId)
      .then(setPassages)
      .catch(() => setPassages([]));
    getExplanation(numericId)
      .then(setRow)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [numericId]);

  const glyph = useMemo(() => (row ? journeyGlyph(row.id) : ""), [row]);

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

  const openPassage = async (d: Dialogue) => {
    if (starting || d.id == null) return;
    setStarting(true);
    try {
      await teachingInit("Explanation", numericId);
      navigate("/teach", { state: { dialogueId: d.id } });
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

  const lessons = row.explanation.lessons;
  const concept = row.explanation.source !== "problem";
  const { completed, total } = explanationCounts(row);
  const done = row.progress.is_complete;
  const begun = completed > 0 || done;
  const progress = done ? 1 : total > 0 ? completed / total : 0;
  const current = row.progress.lesson_idx;
  const title = row.title || (concept ? "Untitled concept" : "Untitled explanation");

  const last = passages.length > 0 ? passages[passages.length - 1] : null;
  const passageHere = done ? null : (last?.id ?? null);
  const byLesson = (i: number) => passages.filter((d) => explanationRef(d.reference)?.lesson_idx === i);
  const read = passages.length;

  const position = done
    ? "Walked to the end"
    : concept
      ? begun
        ? `Lesson ${current + 1} of ${lessons.length}`
        : `${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"}`
      : read > 0
        ? `${read} ${read === 1 ? "passage" : "passages"} in`
        : "Not yet begun";

  return (
    <div className="paper-texture relative min-h-[calc(100vh-57px)] overflow-hidden px-6 py-8 pb-24">
      <Watermark />
      <div className="relative mx-auto max-w-2xl">
        <Link
          to="/studies"
          className="mb-12 inline-flex items-center gap-1.5 text-text-tertiary transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="label-whisper">Return to the study</span>
        </Link>

        <header className="relative animate-blur-in">
          <span
            className="pointer-events-none absolute -top-10 -right-4 select-none font-display italic leading-none"
            style={{ fontSize: "clamp(10rem, 22vw, 18rem)", color: "hsl(var(--foreground) / 0.035)" }}
            aria-hidden
          >
            {glyph}
          </span>
          <p className="label-whisper relative z-10 mb-4 text-text-tertiary">
            {concept ? "A concept" : "A worked problem"}
          </p>
          <h1 className="display-hero relative z-10 text-4xl leading-tight text-foreground md:text-5xl">{title}</h1>
          <div
            className="relative z-10 mt-5 mb-5 h-px w-12 animate-reveal-line"
            style={{ backgroundColor: "hsl(var(--amber))", transformOrigin: "left" }}
          />
          <p className="relative z-10 max-w-md font-display text-base italic leading-relaxed text-text-secondary">
            {concept
              ? "Each lesson is a question; each answer, an idea you find for yourself."
              : "How someone could have found this solution, walked from the problem itself."}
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

        <section className="mt-12 animate-blur-in">
          <div className="mb-5 flex items-baseline gap-4">
            <span className="font-display text-sm italic text-text-tertiary">{position}</span>
            <div className="relative h-px flex-1 bg-border/30">
              <div
                className="absolute inset-y-0 left-0 transition-[width] duration-700 ease-out"
                style={{ width: `${progress * 100}%`, backgroundColor: "hsl(var(--amber))", opacity: 0.7 }}
              />
            </div>
          </div>
          {!done && last && (
            <button
              onClick={() => void openPassage(last)}
              className="group mb-6 block w-full border-l pl-5 text-left"
              style={{ borderColor: "hsl(var(--amber) / 0.5)" }}
            >
              <span className="label-whisper text-text-tertiary">Where you left off</span>
              <p className="mt-2 font-display text-lg italic leading-snug text-foreground">
                <MathInline>{last.heading}</MathInline>
              </p>
              <p className="mt-2 line-clamp-3 text-[0.95rem] leading-relaxed text-text-secondary">
                <MathInline>{opening(last.content)}</MathInline>
              </p>
            </button>
          )}
          <Button onClick={() => void handleContinue()} disabled={starting} className="rounded-xl px-6 shadow-soft">
            {starting ? (
              <>
                <span className="mr-2 flex items-center gap-0.5">
                  <span className="thinking-dot h-1 w-1 rounded-full bg-current" />
                  <span className="thinking-dot h-1 w-1 rounded-full bg-current" />
                  <span className="thinking-dot h-1 w-1 rounded-full bg-current" />
                </span>
                Starting…
              </>
            ) : done ? (
              <>
                <Check className="mr-2 h-4 w-4" />
                Revisit
              </>
            ) : (
              <>
                {begun ? "Continue" : concept ? "Begin the first lesson" : "Begin"}
                <ArrowRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </section>

        {concept && lessons.length > 0 && (
          <section className="mt-16 animate-blur-in">
            <div className="mb-1 flex items-baseline gap-4">
              <span className="label-whisper text-text-tertiary">The lessons</span>
              <div className="h-px flex-1 bg-border/30" />
            </div>
            <ol>
              {lessons.map((lesson, i) => {
                const walked = done || i < current;
                const here = !done && i === current;
                return (
                  <li key={i} className="flex items-baseline gap-4 border-b border-border/15 py-5 last:border-0">
                    <span
                      className={cn(
                        "w-6 shrink-0 font-display italic tabular-nums",
                        here ? "text-amber" : "text-text-tertiary",
                      )}
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "font-display text-[1.05rem] italic leading-snug",
                          here ? "text-foreground" : walked ? "text-text-secondary" : "text-foreground/75",
                        )}
                      >
                        <MathInline>{lesson.title}</MathInline>
                      </p>
                      {here && lesson.question && (
                        <p className="mt-2 font-display text-sm italic leading-relaxed text-text-secondary">
                          <MathInline>{lesson.question}</MathInline>
                        </p>
                      )}
                      {(walked || here) && byLesson(i).length > 0 && (
                        <PassageList
                          passages={byLesson(i)}
                          here={here ? passageHere : null}
                          onOpen={openPassage}
                          compact
                        />
                      )}
                    </div>
                    {walked && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: "hsl(var(--amber))", opacity: 0.7 }}
                        aria-label="walked"
                      />
                    )}
                    {here && <span className="shrink-0 font-display text-xs italic text-amber">you are here</span>}
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {!concept && read > 0 && (
          <section className="mt-16 animate-blur-in">
            <div className="mb-1 flex items-baseline gap-4">
              <span className="label-whisper text-text-tertiary">The path so far</span>
              <div className="h-px flex-1 bg-border/30" />
            </div>
            <PassageList passages={passages} here={passageHere} onOpen={openPassage} />
          </section>
        )}
      </div>
    </div>
  );
}
