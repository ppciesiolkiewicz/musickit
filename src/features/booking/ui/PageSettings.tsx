"use client";

import type { ReactNode } from "react";
import Icon from "@/components/Icon";
import { Button, Checkbox, Chip } from "@/components/ui";
import type { Availability } from "../model/availability";
import { canEnable, cleanHandle } from "../model/page";
import type { Audience, Offer, PageSettings } from "../model/types";
import { PAGE_WORDS as W, SETUP_WORDS } from "../model/words";
import { Heading, Row, SaveBar, errorLine, help, input, panel } from "./parts";

/** The page's own fields the Booking page settings and Profile tabs edit, each saving its own with its Save. The switch and the photo save at once. */
export type PageDraft = Pick<PageSettings, "handle" | "audience" | "bio" | "styles" | "levels" | "tags">;

export const emptyDraft = (): PageDraft => ({ handle: "", audience: "anyone", bio: "", styles: [], levels: [], tags: [] });
export const draftOf = (p: PageSettings): PageDraft => ({ handle: p.handle, audience: p.audience, bio: p.bio, styles: [...p.styles], levels: [...p.levels], tags: [...p.tags] });
export const sameDraft = (a: PageDraft, b: PageDraft): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Which tab edits which of the page's own fields. Each tab's Save sends its own fields over the saved page. */
export const DRAFT_PARTS = { link: ["handle", "audience"], profile: ["bio", "styles", "levels", "tags"] } as const satisfies Record<string, readonly (keyof PageDraft)[]>;
export type DraftPart = keyof typeof DRAFT_PARTS;

/** Whether two drafts differ in the fields one tab edits. */
export const partDiffers = (part: DraftPart, a: PageDraft, b: PageDraft): boolean => DRAFT_PARTS[part].some((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));

/** `base` with one tab's fields taken from `from`. */
export const withPart = (part: DraftPart, base: PageDraft, from: PageDraft): PageDraft => {
  const out = { ...base };
  for (const k of DRAFT_PARTS[part]) (out as Record<string, unknown>)[k] = from[k];
  return out;
};

/** The full address of a page. */
export const pageLink = (origin: string, handle: string): string => `${origin}/book/${handle}`;

/** What the switch still needs, or null when the page can be switched on. */
export function switchNeeds(page: PageSettings | null, offers: Offer[], av: Availability, today: string): { page: boolean; offer: boolean; hours: boolean } | null {
  if (page && canEnable(page, offers, av, today)) return null;
  const hours = Object.values(av.weekly).some((d) => d.length > 0) || av.extra.some((e) => e.date >= today);
  return { page: !page, offer: !offers.some((o) => o.enabled), hours: !hours };
}

/** One line of Before students can book: ticked when done, else with the button that does it. */
function Step({ done, children, action }: { done: boolean; children: ReactNode; action?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span className={`flex min-w-0 flex-1 items-center gap-2 text-sm ${done ? "text-slate-400" : "text-slate-100"}`}>
        <span aria-hidden className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${done ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300" : "border-slate-600"}`}>{done && <Icon name="check" size={12} />}</span>
        <span className="sr-only">{done ? W.stepDone : W.stepToDo}</span>
        {children}
      </span>
      {!done && action}
    </li>
  );
}

/**
 * The Booking page settings tab as drawn from its state. First what the page is: while it can't be on, Before students
 * can book with each step ticked or with the button that does it; the switch with its line; the full link with Copy link;
 * a pointer to the Profile tab while the page has no photo and no bio. Then `offersPanel`, then the address and who can
 * book, with the Save bar while those two differ from the saved page (always on a first visit, which has no page yet).
 */
export function PageSettingsView({ page, draft, offers, availability, today, origin, onChange, onSave, onDiscard, busy, error, onToggle, toggle, onCopyLink, onAddOffer, onOpenTab, offersPanel }: {
  page: PageSettings | null;
  draft: PageDraft;
  offers: Offer[];
  availability: Availability;
  today: string;
  origin: string;
  onChange: (d: PageDraft) => void;
  onSave: () => void;
  onDiscard: () => void;
  busy: boolean;
  error: string | null;
  onToggle: (on: boolean) => void;
  toggle: { busy: boolean; error: string | null };
  onCopyLink: () => void;
  onAddOffer: () => void;
  onOpenTab: (t: "availability" | "profile") => void;
  offersPanel: ReactNode;
}) {
  const needs = switchNeeds(page, offers, availability, today);
  const dirty = !page || partDiffers("link", draft, draftOf(page));
  const handleOk = !!cleanHandle(draft.handle);
  const on = !!page?.enabled;
  const noProfile = !page?.photoUrl && !page?.bio.trim();
  const set = <K extends keyof PageDraft>(k: K, v: PageDraft[K]) => onChange({ ...draft, [k]: v });

  return (
    <div className="flex flex-col gap-4">
      <section className={panel}>
        <div className="flex flex-col gap-4">
          {!on && needs && (
            <div className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold text-slate-100">{W.stepsHeading}</h2>
              <ol className="flex flex-col gap-2.5">
                <Step done={!needs.offer} action={<Button size="sm" onClick={onAddOffer}><Icon name="plus" size={12} />{W.addOffer}</Button>}>{needs.offer ? W.stepOffer : W.stepOfferDone}</Step>
                <Step done={!needs.hours} action={<Button size="sm" onClick={() => onOpenTab("availability")}><Icon name="clock" size={12} />{W.openAvailability}</Button>}>{needs.hours ? W.stepHours : W.stepHoursDone}</Step>
                {needs.page && <Step done={false}>{W.stepSave}</Step>}
              </ol>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Checkbox checked={on} disabled={toggle.busy || (!on && !!needs)} onChange={onToggle}><span className="text-sm font-medium text-slate-100">{W.switchLabel}</span></Checkbox>
            <p className="text-sm text-slate-400">{on ? W.isOn : needs ? W.isOffNotReady : W.isOff}</p>
            {toggle.error && <p role="alert" className={errorLine}>{toggle.error}</p>}
          </div>
          {page && (
            <div className="flex flex-col gap-1.5 border-t border-slate-800 pt-4">
              <span className="text-xs text-slate-400">{W.linkLabel}</span>
              <div className="flex flex-wrap items-center gap-2">
                <a href={pageLink(origin, page.handle)} target="_blank" rel="noreferrer" className="min-w-0 break-all text-sm text-sky-300 hover:underline">{pageLink(origin, page.handle)}</a>
                <Button size="sm" onClick={onCopyLink}><Icon name="copy" size={12} />{W.copyLink}</Button>
              </div>
            </div>
          )}
          {noProfile && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-800 pt-4">
              <p className={`${help} min-w-0 flex-1`}>{W.profileNudge}</p>
              <Button size="sm" onClick={() => onOpenTab("profile")}><Icon name="circle-user-round" size={12} />{W.openProfile}</Button>
            </div>
          )}
        </div>
      </section>

      {offersPanel}

      <section className={panel}>
        <Heading>{W.linkHeading}</Heading>
        <div className="flex flex-col gap-4">
          <Row>
            <label className="flex flex-col gap-1 text-sm text-slate-300">
              {W.handleLabel}
              <span className="flex min-w-0 items-center gap-1 text-slate-400">
                <span className="shrink-0 text-xs">{`${origin.replace(/^https?:\/\//, "")}/book/`}</span>
                <input className={`${input} min-w-0 flex-1 sm:max-w-64`} value={draft.handle} maxLength={30} autoComplete="off" spellCheck={false} aria-invalid={!handleOk || undefined}
                  onChange={(e) => set("handle", e.target.value.toLowerCase())} />
              </span>
              <span className={handleOk ? help : errorLine}>{handleOk ? (page && draft.handle !== page.handle ? W.saveToUse : W.handleHelp) : SETUP_WORDS.handle}</span>
            </label>
          </Row>
          <Row>
            <span className="text-sm text-slate-300">{W.audienceLabel}</span>
            <div className="flex flex-wrap gap-2">
              {(["anyone", "students"] as Audience[]).map((a) => <Chip key={a} on={draft.audience === a} onClick={() => set("audience", a)}>{W.audience[a]}</Chip>)}
            </div>
            <span className={help}>{W.audienceHelp[draft.audience]}</span>
          </Row>
        </div>
      </section>

      {dirty && <SaveBar line={page ? W.unsaved : W.firstSave} onSave={onSave} onDiscard={page ? onDiscard : undefined} busy={busy} error={error} canSave={handleOk} />}
    </div>
  );
}
