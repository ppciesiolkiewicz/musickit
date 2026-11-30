"use client";

import { useState } from "react";
import { AttentionRing, Button, HintToggle, Tour } from "@/components/ui";
import { visibleSteps, type TourStep } from "./tour";
import { useCoverage } from "./useCoverage";
import { useLevel } from "./useLevel";
import { useTourSeen } from "./useTourSeen";

function present(target: string): boolean {
  return !!document.querySelector(`[data-tour="${CSS.escape(target)}"]`);
}

/** The compass on the tour button. */
export function TourIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="8" cy="8" r="6.25" />
      <path d="M10.5 5.5 9 9 5.5 10.5 7 7Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** The words on the labelled tour button (`nudge`); PageShell's "New here?" notice names the button by them. */
export const TOUR_LABEL = "Show me around";

/**
 * The page's help cluster for the title row: the tour button (wobbling until it is first clicked) and the hints "?"
 * (which shows only inside a HintProvider). The View switch is its own component (`ViewSwitch`). With `nudge` (a page
 * with much on it, where a new player may need the tour) the button carries its words, "Show me around", and is filled
 * in the accent colour until it is first pressed; after that it keeps the words and turns neutral.
 */
export default function PageHelp({ pageId, tour = [], nudge = false }: { pageId: string; tour?: TourStep[]; nudge?: boolean }) {
  const { level } = useLevel(pageId);
  const [seen, markSeen] = useTourSeen(pageId);
  const [steps, setSteps] = useState<TourStep[] | null>(null);
  useCoverage({ tourSteps: tour.length }, { kind: "page", id: pageId });

  const startTour = () => {
    markSeen();
    const shown = visibleSteps(tour, level, present);
    if (shown.length) setSteps(shown);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {tour.length > 0 && (
        <AttentionRing active={!seen} wide={nudge}>
          {nudge ? (
            <Button size="sm" className={`rounded-full! whitespace-nowrap ${seen ? "" : "border-sky-500! bg-sky-500! font-semibold! text-slate-950! shadow-md shadow-sky-500/20 hover:bg-sky-400!"}`} onClick={startTour} title="Show me around this page">
              <TourIcon size={14} />{TOUR_LABEL}
            </Button>
          ) : (
            <Button size="icon-sm" className="rounded-full!" onClick={startTour} title="Show me around this page" aria-label="Show me around this page">
              <TourIcon />
            </Button>
          )}
        </AttentionRing>
      )}
      <HintToggle />
      <Tour steps={steps ?? []} open={steps !== null} onClose={() => setSteps(null)} />
    </div>
  );
}
