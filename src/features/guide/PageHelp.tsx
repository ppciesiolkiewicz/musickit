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

/** The words on the tour button; PageShell's "New here?" notice names the button by them. */
export const TOUR_LABEL = "Show me around";

/**
 * The page's help cluster for the title row: the tour button and the hints "?" (which shows only inside a HintProvider).
 * The View switch is its own component (`ViewSwitch`). On every page the tour button carries its words, "Show me around",
 * and until it is first pressed on that page it is filled in the accent colour and wobbles; after that it keeps the
 * words and turns neutral.
 */
export default function PageHelp({ pageId, tour = [] }: { pageId: string; tour?: TourStep[] }) {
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
        <AttentionRing active={!seen} wide>
          <Button size="sm" className={`rounded-full! whitespace-nowrap ${seen ? "" : "border-sky-500! bg-sky-500! font-semibold! text-slate-950! shadow-md shadow-sky-500/20 hover:bg-sky-400!"}`} onClick={startTour} title="Show me around this page">
            <TourIcon size={14} />{TOUR_LABEL}
          </Button>
        </AttentionRing>
      )}
      <HintToggle />
      <Tour steps={steps ?? []} open={steps !== null} onClose={() => setSteps(null)} />
    </div>
  );
}
