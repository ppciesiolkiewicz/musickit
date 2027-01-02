"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { Button, Modal, SettingsRow } from "@/components/ui";
import { DEFAULT_ANSWERS, levelOf } from "./intake/answers";
import { randomId } from "./model/exerciseIds";
import { recordAnswers } from "./model/answersHistory";
import { backfill } from "./model/progressLog";
import { useProgress } from "@/features/progress/useProgress";
import { storedPlans } from "./model/schedule";
import type { PlanAnswers, StoredPlan } from "./model/types";
import ReminderControl from "@/features/reminders/ui/ReminderControl";
import { useAllPlanTimes, usePlan, usePlanStore, usePlanTimes } from "./store/usePlan";
import { BIG, PlanSettings, SharePlan, finishHandler, rateHandler } from "./ui/planPieces";
import GivenPlans from "./ui/GivenPlans";
import { outcome } from "./model/outcome";
import { mergeTimes } from "./model/trackerView";
import StreakButton from "./ui/tracker/StreakButton";
import ProgressTracker from "./ui/tracker/ProgressTracker";
import PlanFlow, { savedFlow } from "./ui/PlanFlow";
import DayPlan, { TodayStatus } from "./ui/DayPlan";
import PastDays from "./ui/PastDays";
import { useClockDate, useTodayPlan } from "./ui/useTodayPlan";
import { usePlanAgentTools } from "./ui/useBlockAgentTools";
import { FixedLabelRoot } from "@/features/theory/useLabelSystem";
import { useAccount } from "@/features/account/useAccount";
import ViewSwitch, { ViewOffer } from "@/features/guide/ViewSwitch";
import { raiseLevelForSkills } from "@/features/guide/useLevel";
import { taughtView } from "./model/today";
import TaughtPlanView from "./ui/TaughtPlan";
import { LiveGivenPlan } from "./GivenPlan";

/**
 * The player's own daily plan. Without answers: the intro and Start, which runs the questions in one step modal. With
 * answers: today's plan, composed on the server the first time the page opens that day (`useTodayPlan`), drawn by
 * `DayPlan`, with Get another plan; while it is made or when it can't be, `TodayStatus` says so where the plan would be.
 * Past days are listed under it, read-only. The plans the player was given are listed (`GivenPlans`), each a link to its own
 * page (`/plan/given/<id>`); they are never drawn here.
 *
 * A teacher's student (`Account.taught`) gets their teacher's weeks instead (`TaughtPlanView`, decided by `taughtView`):
 * the week covering today drawn live as on its own page, no questionnaire, no composing (`useTodayPlan` is `off` for them,
 * and until the account is known), no Get another plan, no Change my answers.
 */
export default function PlanApp() {
  const { state, loaded, update } = usePlan();
  const { account, loaded: accountLoaded } = useAccount();
  const taught = !!account?.taught;
  const progress = useProgress();
  // ratings given before the log existed: copied into it once, the first time it is found empty
  const filled = useRef(false);
  useEffect(() => {
    if (!loaded || !progress.loaded || filled.current) return;
    filled.current = true;
    if (progress.entries.length) return;
    for (const row of backfill(storedPlans(state), randomId)) progress.put(row);
  }, [loaded, progress, state]);
  // a flow left open (reload, hot reload) comes back; the modal only renders after the store loads, so no hydration mismatch
  const [flow, setFlow] = useState(() => (typeof window === "undefined" ? false : !!savedFlow()));
  // the clock's date, moving at midnight: the streak's day, and today's plan's (which waits for an open edit or request)
  const today = useClockDate();
  const store = usePlanStore();
  // the day the player has open in the day editor: the AI leaves it alone until Done, and a new date waits for it
  const [editingDay, setEditingDay] = useState<number | null>(null);

  // today's own plan, composed on the server when the page has answers and none for today
  const day = useTodayPlan(state, loaded, update, store, today, editingDay !== null, !accountLoaded || taught);
  const plan = day.view.kind === "plan" ? day.view.plan : null;
  // the day timer's seconds, kept apart from the plan
  const { times, loaded: timesLoaded, saveTime } = usePlanTimes(plan?.id ?? null);
  // the streak and the progress tracker: every plan's timer records with this plan's live ones laid over them, so
  // today's saves count without a reload; every plan counts, the given ones too (as the server's `playerProgress`)
  const all = useAllPlanTimes();
  const [tracking, setTracking] = useState(false);
  const plans = useMemo(() => storedPlans(state), [state]);
  const allTimes = useMemo(() => mergeTimes(all.times, times), [all.times, times]);
  const result = useMemo(
    () => outcome({ plans, entries: progress.entries, times: allTimes, answersHistory: state.answersHistory, teacherScores: state.teacherScores }, today),
    [plans, progress.entries, allTimes, state.answersHistory, state.teacherScores, today],
  );
  // days with a rated exercise: what the offer of the next view counts
  const daysDone = useMemo(() => new Set(progress.entries.map((e) => e.at.slice(0, 10))).size, [progress.entries]);
  // only once every input has loaded, so the count never shows 0 first; a refused read leaves it out
  const streak = all.loaded && progress.loaded ? <StreakButton streak={result.streak} onOpen={() => setTracking(true)} /> : null;
  const tracker = tracking && (
    <Modal title="Your progress" medium onClose={() => setTracking(false)}>
      <ProgressTracker outcome={result} answers={state.answers} />
    </Modal>
  );

  // a finished flow keeps the answers, remembered with their date; with answers and no plan for today, `useTodayPlan` puts
  // one together, so the player lands on the plan being made
  const onAnswers = (answers: PlanAnswers) => {
    const at = new Date().toISOString();
    update((s) => ({ ...recordAnswers(s, answers, at), answers }));
    // the view follows the player's strongest area, unless they picked one by hand
    raiseLevelForSkills(answers.areas.map((area) => levelOf(answers, area)));
    setFlow(false);
    // with today's plan there, a new one is asked for from the new answers at once (`another` flushes the store first, so
    // the server reads them; rated exercises stay); with the day editor open, a new set would drop its draft, so the
    // notice says to press Get another plan instead; with no plan (it failed), the new answers may make one: ask again
    if (day.view.kind === "plan") {
      if (editingDay === null) day.another();
      else setAnswersSaved(true);
    } else if (day.view.kind === "failed") day.retry();
  };
  // the answers were changed while the day editor was open: said under the header until closed, or until Get another
  // plan answers (a new set, or none), as the notice tells the player to press it
  const [answersSaved, setAnswersSaved] = useState(false);
  const attempt = plan?.composed?.attempt ?? null;
  const [seen, setSeen] = useState({ attempt, none: day.none });
  if (seen.attempt !== attempt || seen.none !== day.none) {
    // a new set came, or the answer was "no other exercises" (`none` turning false is only the next press going out)
    const answered = seen.attempt !== attempt || day.none;
    setSeen({ attempt, none: day.none });
    if (answered && answersSaved) setAnswersSaved(false);
  }
  const setPlan = (change: (p: StoredPlan) => StoredPlan) => update((s) => (s.current && s.current.id === plan?.id ? { ...s, current: change(s.current) } : s));
  // the browser AI's block tools, while a plan runs
  usePlanAgentTools(loaded ? plan : null, (next) => setPlan(() => next), editingDay);
  const rate = rateHandler(plan, setPlan, progress);
  const finish = finishHandler(setPlan, update);

  // a player who came by a shared plan (invited) and hasn't answered the questions: the questionnaire opens by itself,
  // once a page view, so Close leaves them on the intro
  const autoOpened = useRef(false);
  const invitedNoAnswers = loaded && accountLoaded && !taught && day.view.kind === "intro" && state.given.length > 0;
  useEffect(() => {
    if (!invitedNoAnswers || autoOpened.current) return;
    autoOpened.current = true;
    setFlow(true);
  }, [invitedNoAnswers]);

  if (!loaded || !timesLoaded || !accountLoaded) return <p className="text-sm text-slate-500">Loading…</p>;

  if (taught) {
    // the teacher's week, live as on its own page (keyed by id: a newer week starts on its own day); the reminder reads it too
    const controls = <PlanSettings><SettingsRow label="Reminder"><ReminderControl /></SettingsRow><ViewSwitch look="row" /></PlanSettings>;
    return (
      <>
        <TaughtPlanView view={taughtView(state, today)} week={(p) => <LiveGivenPlan key={p.id} id={p.id} date={today} controls={() => controls} />} streak={streak} given={state.given} />
        {tracker}
      </>
    );
  }

  const modal = flow && (
    <PlanFlow answers={state.answers ?? DEFAULT_ANSWERS} current={plan} onAnswers={onAnswers} onClose={() => setFlow(false)} />
  );
  const primary = "!rounded-xl !border-sky-500 !bg-sky-500 !font-semibold !text-slate-950 shadow-md shadow-sky-500/20 transition hover:!bg-sky-400";

  const past = <PastDays history={state.history} current={state.current} date={day.date} />;
  // the plans the player was given, each a link to its own page; above the intro, too (a plan can be claimed before the questions)
  const given = <GivenPlans plans={state.given} />;
  // the questionnaire again, from the stored answers (areas, where you are in each topic, minutes a day)
  const changeAnswers = (
    <Button onClick={() => setFlow(true)} title="Answer the questions again: what you play, where you are in each topic, and how long you practice a day" className={BIG}>
      <Icon name="pencil" size={16} />Change my answers
    </Button>
  );

  if (day.view.kind === "intro") {
    return (
      <div className="flex flex-col gap-4">
        {state.history.length > 0 && streak && <div>{streak}</div>}
        {given}
        <section className="flex flex-col items-start gap-4 metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <ol data-tour="plan-steps" className="grid w-full gap-3 text-sm text-slate-300 sm:grid-cols-3">
            {[
              "Answer a few questions about where you are and where you want to go",
              "attunr puts today's plan together from library exercises that fit your answers",
              "Each day you open this page, attunr makes a new plan, shaped by how hard you rate each exercise",
            ].map((t, i) => (
              <li key={i} className="flex gap-2">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-sky-500/20 text-xs text-sky-200">{i + 1}</span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
          <Button data-tour="plan-start" onClick={() => setFlow(true)} className={`${primary} px-5 py-2 text-sm`}><Icon name="sparkles" size={16} />Start</Button>
        </section>
        {past}
        {modal}
        {tracker}
      </div>
    );
  }

  if (!plan) {
    // never yesterday's plan in today's place: the line while it is made, or why it isn't there
    return (
      <div className="flex flex-col gap-4">
        {streak && <div>{streak}</div>}
        {(day.view.kind === "making" || day.view.kind === "failed") && <TodayStatus view={day.view} onRetry={day.retry} answers={changeAnswers} />}
        {given}
        {past}
        {modal}
        {tracker}
      </div>
    );
  }

  const controls = (<>
    <SharePlan planId={plan.id} />
    {/* on a phone it moves in with the settings, so the day's exercises come sooner */}
    <span className="max-sm:hidden">{changeAnswers}</span>
    <PlanSettings><SettingsRow label="Reminder"><ReminderControl /></SettingsRow><ViewSwitch look="row" /><div className="order-last pt-1 sm:hidden">{changeAnswers}</div></PlanSettings>
  </>);
  return (
    <FixedLabelRoot value="scale">
      {/* necks keep the page's margins rather than bleeding to the window's edge */}
      <div className="flex flex-col gap-4 pb-28 [&_.bleed]:mx-0">
        <DayPlan
          plan={plan}
          streak={streak}
          controls={controls}
          notice={<>{answersSaved && <AnswersSaved onClose={() => setAnswersSaved(false)} />}{progress.loaded && <ViewOffer daysDone={daysDone} />}</>}
          onAnother={day.another}
          asking={day.asking}
          none={day.none}
          anotherFailed={day.anotherFailed}
          editing={editingDay !== null}
          onRate={rate}
          times={times}
          onTime={saveTime}
          onFinish={finish}
          finishNoAsk={!!state.finishNoAsk}
          onEdit={(next) => setPlan(() => next)}
          onEditing={setEditingDay}
        />
        {given}
        {past}
        <div className="flex justify-center">
          <Button size="sm" onClick={() => window.scrollTo({ top: 0, behavior: "instant" })} title="Scroll back to the top of the page">
            <Icon name="arrow-up" size={12} />Back to top
          </Button>
        </div>
        {modal}
        {tracker}
      </div>
    </FixedLabelRoot>
  );
}

/**
 * After Change my answers while the day editor was open (no new plan is asked for then): what was saved, that the plan
 * stays, and how to get one from the new answers.
 */
function AnswersSaved({ onClose }: { onClose: () => void }) {
  return (
    <section role="status" className="flex flex-wrap items-start gap-3 rounded-2xl border border-l-4 border-slate-700 border-l-emerald-400 bg-slate-900/80 p-4">
      <div className="min-w-0 flex-1">
        <h2 className="text-base text-slate-100">Your answers are saved</h2>
        <p className="text-sm text-slate-400">Today&apos;s plan stays as it is. For a plan from your new answers, press Get another plan.</p>
      </div>
      <button type="button" aria-label="Close" onClick={onClose} className="rounded-md p-1 text-slate-400 hover:text-slate-100"><Icon name="x" size={14} /></button>
    </section>
  );
}
