"use client";

import { useMemo, useState } from "react";
import { DISPLAY } from "@/components/landing/Display";
import { VoicePicker } from "@/features/exercises/basics/voiceChoice";
import { localDate, startDay } from "@/features/plan/model/schedule";
import { dayWords } from "@/features/plan/model/today";
import { EMPTY_STATE, type PlanAnswers } from "@/features/plan/model/types";
import { memoryPlanStore } from "@/features/plan/store/memoryPlanStore";
import { PlanStoreProvider } from "@/features/plan/store/usePlan";
import { DayPanel } from "@/features/plan/ui/WeekView";
import { memoryProgressStore } from "@/features/progress/memoryProgressStore";
import { ProgressStoreProvider } from "@/features/progress/useProgress";
import { FixedLabelRoot } from "@/features/theory/useLabelSystem";
import { seedCandidates, simulate } from "../model/composeLab";

/*
 * The plan the answers on the left would get today: the real composer (`explainDay`, through the compose lab's
 * `simulate`) over the seed blocks in the code, for a new player (no ratings), drawn as /plan draws a day. Kept in
 * memory: nothing is stored. "Another plan" is the next try of the day (another seed), as Get another plan on /plan.
 */
export default function PlanPreview({ answers }: { answers: PlanAnswers }) {
  const date = useMemo(() => localDate(), []);
  const [attempt, setAttempt] = useState(0);
  const blocks = useMemo(() => seedCandidates(answers.areas), [answers.areas]);
  const day = useMemo(
    () => (answers.areas.length ? simulate({ answers, date, days: 1, seed: `questionnaire-${attempt}`, rating: "none" }, blocks)[0].day : null),
    [answers, date, attempt, blocks],
  );
  const plan = useMemo(() => {
    if (!day?.exercises.length) return null;
    let n = 0;
    const words = dayWords(date, day.exercises);
    return startDay(EMPTY_STATE, day, { date, attempt, ...words }, () => `preview-${attempt}-${n++}`).current!;
  }, [day, date, attempt]);
  const stores = useMemo(() => ({ plan: memoryPlanStore(EMPTY_STATE), progress: memoryProgressStore() }), []);

  if (!answers.areas.length) return <p className="text-xs text-slate-500">No area chosen</p>;
  if (!plan) return <p className="text-xs text-slate-500">The seed library has no exercises for these answers.</p>;
  const total = plan.config.days[0].exercises.reduce((s, e) => s + e.minutes, 0);
  const theme = plan.config.days[0].theme;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
        <button type="button" onClick={() => setAttempt((a) => a + 1)} className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800">Another plan</button>
        <span>Try {attempt + 1} · {plan.config.days[0].exercises.length} exercises · {total} of {answers.minutes} min{day?.short ? " · short: the seed library has no more for these steps" : ""}</span>
      </div>
      <p className="text-xs text-slate-500">Steps: {day?.steps.join(", ") || "none"}</p>
      <VoicePicker data={plan.config}>
        <PlanStoreProvider store={stores.plan}>
          <ProgressStoreProvider store={stores.progress}>
            <FixedLabelRoot value="scale">
              <div className="[&_.bleed]:mx-0">
                <DayPanel
                  key={plan.id}
                  plan={plan}
                  day={0}
                  heading={<h3 className="text-2xl text-slate-50" style={DISPLAY}>{plan.config.title}{theme ? `: ${theme}` : ""}</h3>}
                  timerLabel=""
                  autoStart={false}
                  readOnly
                />
              </div>
            </FixedLabelRoot>
          </ProgressStoreProvider>
        </PlanStoreProvider>
      </VoicePicker>
    </div>
  );
}
