import {
  explanationCounts,
  journeyCounts,
  type ExplanationRow,
  type JourneyRow,
} from "@/lib/service";

export type StudyKind = "Journey" | "Explanation";

/**
 * A teachable thing, projected to one shape the library can render and file.
 * Journeys and explanations are kinds of Study; new kinds add an adapter here,
 * never a new page.
 */
export interface StudyItem {
  key: string;
  kind: StudyKind;
  id: number;
  title: string;
  kindLabel: string;
  subtitle: string | null;
  folderId: number | null;
  createdAt: number;
  /** How far through, 0..1. */
  progress: number;
  /** Where the reader is, in the study's own terms ("lesson 2 of 9"); null when not begun. */
  position: string | null;
}

function ratio(completed: number, total: number): number {
  return total > 0 ? Math.min(completed / total, 1) : 0;
}

export function journeyToStudy(row: JourneyRow): StudyItem {
  const { completed, total } = journeyCounts(row);
  const arcs = row.journey.arcs.length;
  const done = total > 0 && completed >= total;
  return {
    key: `journey-${row.id}`,
    kind: "Journey",
    id: row.id,
    title: row.journey.journey_title || row.chapter_title || "Untitled journey",
    kindLabel: "Journey",
    subtitle: row.chapter_title ? `from ${row.chapter_title}` : null,
    folderId: row.folder_id ?? null,
    createdAt: row.created_at,
    progress: ratio(completed, total),
    position: done ? "finished" : completed > 0 ? `arc ${row.progress.arc_idx + 1} of ${arcs}` : null,
  };
}

export function explanationToStudy(row: ExplanationRow): StudyItem {
  const { completed, total } = explanationCounts(row);
  const concept = row.explanation.source !== "problem";
  const lessons = row.explanation.lessons.length;
  const done = row.progress.is_complete;
  return {
    key: `explanation-${row.id}`,
    kind: "Explanation",
    id: row.id,
    title: row.title || (concept ? "Untitled concept" : "Untitled explanation"),
    kindLabel: concept ? "Concept" : "Explanation",
    subtitle: concept ? `${lessons} ${lessons === 1 ? "lesson" : "lessons"}` : "a worked problem",
    folderId: row.folder_id ?? null,
    createdAt: row.created_at,
    progress: ratio(completed, total),
    position: done
      ? "finished"
      : concept && completed > 0
        ? `lesson ${row.progress.lesson_idx + 1} of ${lessons}`
        : completed > 0
          ? "under way"
          : null,
  };
}
