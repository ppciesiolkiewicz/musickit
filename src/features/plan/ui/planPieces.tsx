"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { Button, Chip, SettingsRow, TOUR_REVEAL } from "@/components/ui";
import SharePopover, { ShareRefused } from "@/features/teachers/studio/SharePopover";
import { useAccount } from "@/features/account/useAccount";
import { Tier } from "@/features/guide/Tier";
import { LABEL_SYSTEMS } from "@/features/theory/labels";
import { useLabelSystem } from "@/features/theory/useLabelSystem";
import type { Stars } from "@/features/progress/stars";
import type { ProgressEntry } from "@/features/progress/log";
import { randomId } from "../model/exerciseIds";
import { entryFor } from "../model/progressLog";
import { finishDay, ratePlan } from "../model/schedule";
import type { PlanState, StoredPlan } from "../model/types";
import { usePlanStore } from "../store/usePlan";

/**
 * The pieces today's plan (`PlanApp`) and a given plan's page (`GivenPlan`) share: the rating handler (`rateHandler`), Share plan and the
 * header's settings with their Labels row. Each page says which plan they act on.
 */

const NOT_SAVED = "Your latest change isn't saved yet, so the plan wasn't shared. Wait a moment, then press Share again.";

/** The header's controls: one height, big enough to hit with a guitar in the other hand. */
export const BIG = "h-10 !rounded-xl px-4 text-sm";

/** The progress log's writers (`useProgress`): the page's own, so the log it reads sees the rating at once. */
type ProgressLog = { put: (entry: ProgressEntry) => void; remove: (exerciseId: string) => void };

/**
 * A rating goes to the plan (what the day draws; `setPlan` stores it where the plan lives) and to the progress log (the
 * lasting record, one row per exercise; the page's `useProgress`), so it counts for the player's steps wherever the plan is.
 */
export function rateHandler(plan: StoredPlan | null, setPlan: (change: (p: StoredPlan) => StoredPlan) => void, progress: ProgressLog) {
  return (d: number, e: number, stars: Stars | null) => {
    const at = new Date().toISOString();
    setPlan((p) => ratePlan(p, d, e, stars, at));
    const id = plan?.config.days[d]?.exercises[e]?.id;
    if (!plan || !id) return;
    const row = stars === null ? null : entryFor(plan, d, e, { stars, at }, randomId);
    if (row) progress.put(row);
    else progress.remove(id);
  };
}

/**
 * Finish day: the day is marked finished on the plan, where the plan lives (`setPlan`). Nothing else changes. With
 * `noAskAgain` (Don't show again was ticked) the plan document keeps `finishNoAsk`, so "Finish this day?" isn't asked again.
 */
export function finishHandler(setPlan: (change: (p: StoredPlan) => StoredPlan) => void, update: (change: (s: PlanState) => PlanState) => void) {
  return (d: number, noAskAgain = false) => {
    const at = new Date().toISOString();
    setPlan((p) => finishDay(p, d, at));
    if (noAskAgain) update((s) => (s.finishNoAsk ? s : { ...s, finishNoAsk: true }));
  };
}

/**
 * Share plan for the plan `planId` (today's own plan, or a given plan): the share popover, which flushes the plan store
 * first (the invite is made from the stored plan, so the latest change has to land); without a teacher account, what one does.
 */
/**
 * The header's settings: one panel on a row of its own under the plan's actions (`basis-full` in the header's row), so a
 * setting never reads as an action on the plan. One `SettingsRow` each, the host's first (Reminder, View), then Labels
 * (`PlanLabels`), every label in one column. On a phone the rows fold under a Settings button, so the day's exercises
 * come sooner; the page tour's View step opens them.
 */
export function PlanSettings({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const rows = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rows.current;
    if (!el) return;
    const reveal = () => setOpen(true);
    el.addEventListener(TOUR_REVEAL, reveal);
    return () => el.removeEventListener(TOUR_REVEAL, reveal);
  }, []);
  return (
    <section aria-label="Settings" className="basis-full rounded-xl border border-slate-800 bg-slate-900/60">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex h-10 w-full cursor-pointer items-center gap-2 px-3 text-sm text-slate-200 desk:hidden">
        <Icon name="settings" size={14} className="text-slate-400" />
        Settings
        <Icon name="chevron-down" size={14} className={`ml-auto text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <div ref={rows} className={`flex-col gap-1.5 px-3 py-2.5 ${open ? "flex border-t border-slate-800 desk:border-t-0" : "hidden desk:flex"}`}>
        {children}
        <PlanLabels />
      </div>
    </section>
  );
}

export function SharePlan({ planId }: { planId: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const { can } = useAccount();
  const store = usePlanStore();
  const prepare = useCallback(async () => {
    if ((await store.flush?.()) === false) throw new ShareRefused(NOT_SAVED);
  }, [store]);
  return (
    <SharePopover kind="plan" itemId={planId} open={open} onClose={close} prepare={prepare} instead={can("sharePlan") ? undefined : <UpgradeToTeacher />}>
      <Button onClick={() => setOpen((s) => !s)} aria-expanded={open} className={`${BIG} !font-semibold !border-sky-400/70 !text-sky-100 transition hover:!bg-sky-500/15`}><Icon name="share-2" size={16} />Share plan</Button>
    </SharePopover>
  );
}

/** Share plan for a player without a teacher account: what one does, and the teacher offer. */
function UpgradeToTeacher() {
  return (
    <div className="mt-3 flex flex-col gap-3">
      <p className="text-xs leading-relaxed text-slate-300">With a teacher account, you share a plan as a link, and each student who opens it gets their own copy to practice.</p>
      <Link href="/kickstarter" className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 shadow-md shadow-sky-500/20 transition hover:bg-sky-400">
        Upgrade to Teacher account
      </Link>
    </div>
  );
}

/** What the Labels selector does, under it: the four ways to name a note, and that only the names change. */
export const LABELS_LINE = "Labels sets how the exercises on this page name each note: note names (C, E, G), intervals from the root (R, b3, p5), scale degrees (1, b3, 5) or solfège (Do, Me, Sol). The notes you play stay the same.";

/**
 * The exercises set their own keys and always count from the scale's root, so the only setting is how notes are labelled:
 * the Labels row of the header's settings (`PlanSettings`), with what it does behind its (i). It changes the app's one
 * label setting (`useLabelSystem`). Shown from Standard: in Simple the exercises keep the saved labels (note names for a
 * new player).
 */
export function PlanLabels() {
  const [system, set] = useLabelSystem();
  return (
    <Tier min="standard" what="Labels row">
      <SettingsRow label="Labels" info={<p>{LABELS_LINE}</p>}>
        {LABEL_SYSTEMS.map((s) => <Chip key={s.id} on={system === s.id} onClick={() => set(s.id)} title={s.hint}>{s.label}</Chip>)}
      </SettingsRow>
    </Tier>
  );
}
