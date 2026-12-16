import { useEffect, useMemo, useState } from "react";
import { useTasks } from "@/context/TasksContext";
import {
  getAllExplanations,
  getAllJourneys,
  getAllResources,
  type ExplanationRow,
  type JourneyRow,
  type Resource,
} from "@/lib/service";
import { resourceStructure } from "@/lib/resources";
import { nowSecs, type SubjectLookup } from "./taskMeta";

interface Titles {
  resources: Map<number, string>;
  chapters: Map<number, string[]>;
  journeys: Map<number, string>;
  explanations: Map<number, string>;
}

const EMPTY: Titles = {
  resources: new Map(),
  chapters: new Map(),
  journeys: new Map(),
  explanations: new Map(),
};

/** Titles of books, journeys and explanations, so task params read as names rather than ids. */
export function useSubjectLookup(): SubjectLookup {
  const { onTaskDone } = useTasks();
  const [titles, setTitles] = useState<Titles>(EMPTY);
  const [version, setVersion] = useState(0);

  useEffect(() => onTaskDone(() => setVersion((v) => v + 1)), [onTaskDone]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getAllResources().catch((): Resource[] => []),
      getAllJourneys().catch((): JourneyRow[] => []),
      getAllExplanations().catch((): ExplanationRow[] => []),
    ]).then(([resources, journeys, explanations]) => {
      if (cancelled) return;
      setTitles({
        resources: new Map(
          resources.filter((r) => r.id != null).map((r) => [r.id as number, r.title]),
        ),
        chapters: new Map(
          resources.flatMap((r) => {
            const structure = resourceStructure(r.resource_type);
            return r.id != null && structure.type === "chapters"
              ? [[r.id, structure.chapters.map((c) => c.title)] as const]
              : [];
          }),
        ),
        journeys: new Map(
          journeys.map((j) => [j.id, j.journey.journey_title || j.chapter_title]),
        ),
        explanations: new Map(explanations.map((e) => [e.id, e.title])),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [version]);

  return useMemo(
    () => ({
      resource: (id) => titles.resources.get(id) || undefined,
      chapter: (resourceId, chapterId) => titles.chapters.get(resourceId)?.[chapterId] || undefined,
      journey: (id) => titles.journeys.get(id) || undefined,
      explanation: (id) => titles.explanations.get(id) || undefined,
    }),
    [titles],
  );
}

/** Seconds since the epoch, re-rendering every `intervalMs` while `live`. */
export function useNow(live: boolean, intervalMs = 1000): number {
  const [now, setNow] = useState(nowSecs);
  useEffect(() => {
    if (!live) return;
    setNow(nowSecs());
    const id = setInterval(() => setNow(nowSecs()), intervalMs);
    return () => clearInterval(id);
  }, [live, intervalMs]);
  return now;
}
