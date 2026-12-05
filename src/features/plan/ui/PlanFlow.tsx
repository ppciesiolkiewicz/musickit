"use client";

import { useEffect, useState } from "react";
import { StepModal, type ModalStep } from "@/components/ui";
import { beginnerAnswers, migrateAnswers } from "../intake/answers";
import { AREAS } from "../model/concepts";
import type { PlanAnswers, StoredPlan } from "../model/types";
import { questionSteps } from "../intake/ui/Questionnaire";

/** The flow in progress, kept for the tab's life so a reload or a hot reload reopens it where it was. */
export const FLOW_KEY = "musickit.plan.flow";
type Saved = { mode: "start"; draft: PlanAnswers; step: number; beginner?: boolean };

/** The saved flow, if any (sessionStorage can be blocked). A flow saved by the week's review ("next", gone) is not one. */
export function savedFlow(): Saved | null {
  try {
    const s = JSON.parse(window.sessionStorage.getItem(FLOW_KEY) ?? "null") as Saved | null;
    return s && s.mode === "start" && s.draft ? { ...s, draft: migrateAnswers(s.draft) } : null;
  } catch {
    return null;
  }
}

export function clearFlow(): void {
  try {
    window.sessionStorage.removeItem(FLOW_KEY);
  } catch {
    /* ignore */
  }
}

/** The finish button, named in the closing step's words. */
const FINISH = "Save my answers";

/** "Guitar", "Guitar and Voice", "Guitar, Voice and Theory & ear". */
const areaList = (ids: PlanAnswers["areas"]): string => {
  const names = AREAS.filter((a) => ids.includes(a.id)).map((a) => a.label);
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
};

/**
 * The questionnaire for a plan, as one step modal. "I'm a complete beginner" on the first screen skips the rest: the
 * flow is that screen and the closing one, and finishing stores `beginnerAnswers` (every topic of the chosen areas at
 * "Not yet"). Pressing it moves on to the closing screen at once; Back and a second press bring the questions back. No plan is made here: the last screen says attunr puts today's plan
 * together from the answers (the page does, `useTodayPlan`, once `onAnswers` has stored them), or, opened with today's
 * plan there (`current`, the page's Change my answers), that attunr makes a new plan for today from the new answers (the
 * page asks with Get another plan's request, `onAnswers`). Finishing hands `onAnswers` the answers.
 */
export default function PlanFlow({ answers, current, onAnswers, onClose }: {
  answers: PlanAnswers;
  current: StoredPlan | null;
  onAnswers: (answers: PlanAnswers) => void;
  onClose: () => void;
}) {
  // resume a saved flow, otherwise start from the stored answers
  const [saved] = useState(() => savedFlow());
  const [draft, setDraft] = useState(saved?.draft ?? answers);
  const [step, setStep] = useState(saved?.step ?? 0);
  const [beginner, setBeginner] = useState(saved?.beginner ?? false);
  const set = <K extends keyof PlanAnswers>(k: K, v: PlanAnswers[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const onBeginner = (on: boolean) => {
    setBeginner(on);
    if (on && draft.areas.length > 0) setStep(1);
  };

  const steps: ModalStep[] = questionSteps(draft, set, { beginner: { on: beginner, onChange: onBeginner } });
  // a beginner's closing screen opens and ends with these
  const skipped = beginner && <p>You skipped the questions, so your plan starts from the first steps in {areaList(draft.areas)}.</p>;
  const undo = beginner && <p>To answer the questions after all, press Back, then press I&apos;m a complete beginner again.</p>;
  steps.push(current
    ? {
        // Change my answers with today's plan there: the page asks for a new plan from the new answers at once
        title: "Your new answers",
        hint: "attunr makes a new plan for today from your new answers.",
        body: (
          <div className="flex flex-col gap-3 text-sm leading-relaxed text-slate-300">
            {skipped}
            <p>When you press {FINISH}, attunr saves your new answers and puts a new plan for today together from them. Exercises you already rated stay in it.</p>
            <p>Each new plan after today starts from these answers too.</p>
            {undo}
          </div>
        ),
      }
    : {
        title: "Your first plan",
        hint: "attunr makes today's plan from your answers.",
        body: (
          <div className="flex flex-col gap-3 text-sm leading-relaxed text-slate-300">
            {skipped}
            <p>When you press {FINISH}, attunr saves your answers and puts today&apos;s plan together.</p>
            <p>Each day you open the Practice plan page, attunr makes a new plan. How hard you rate each exercise shapes the next one.</p>
            {undo}
          </div>
        ),
      });
  // a flow saved with more screens (the two prompt steps it had before) opens on the last one
  const at = Math.min(step, steps.length - 1);
  useEffect(() => {
    try {
      window.sessionStorage.setItem(FLOW_KEY, JSON.stringify({ mode: "start", draft, step: at, beginner } satisfies Saved));
    } catch {
      /* ignore */
    }
  }, [draft, at, beginner]);

  return (
    <StepModal
      title="Your practice plan"
      steps={steps}
      finishLabel={FINISH}
      step={at}
      bodyHeight="h-[34rem] max-h-[60vh]"
      large
      onStep={setStep}
      onClose={() => {
        clearFlow();
        onClose();
      }}
      onFinish={() => {
        clearFlow();
        onAnswers(beginner ? beginnerAnswers(draft) : draft);
      }}
    />
  );
}
