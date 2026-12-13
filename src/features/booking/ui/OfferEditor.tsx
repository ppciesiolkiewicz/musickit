"use client";

import { useState } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { Button, Checkbox, Chip, Modal, NumberField } from "@/components/ui";
import { dollars } from "@/features/account/plans";
import { FEEDBACK_HREF } from "@/features/messages/ui/FeedbackPage";
import type { OfferInput } from "../client";
import { PAGE_LIMITS } from "../model/page";
import { OFFER_LENGTHS, type Offer, type OfferKind, type OfferLength, type Pay } from "../model/types";
import { PAGE_WORDS as W, SETUP_WORDS } from "../model/words";
import { Heading, errorLine, help, input, panel, primary } from "./parts";

/**
 * An offer as the form holds it: each length's price as typed, `null` for a length not ticked. A package keeps one
 * length ticked (`minutes`, the chips) and its price in `price`.
 */
export type OfferDraft = { kind: OfferKind; name: string; description: string; prices: Record<number, string | null>; minutes: number; lessons: number; price: string; pay: Pay; once: boolean; enabled: boolean };

const typed = (cents: number) => (cents / 100).toFixed(cents % 100 ? 2 : 0);
const noPrices = (): Record<number, string | null> => Object.fromEntries(OFFER_LENGTHS.map((m) => [m, null]));

export const emptyOffer = (): OfferDraft => ({ kind: "lesson", name: "", description: "", prices: { ...noPrices(), 45: "" }, minutes: 45, lessons: 1, price: "", pay: "teacher", once: false, enabled: true });

export const offerDraftOf = (o: Offer): OfferDraft => {
  const prices = noPrices();
  for (const l of o.lengths) prices[l.minutes] = typed(l.priceCents);
  const first = o.lengths[0] ?? { minutes: 45, priceCents: 0 };
  return { kind: o.kind, name: o.name, description: o.description, prices, minutes: first.minutes, lessons: o.lessons, price: typed(first.priceCents), pay: o.pay, once: o.once, enabled: o.enabled };
};

/** Cents from a typed price ("50", "49.5", "$49.50"), or null when it isn't one from $0 to the limit. */
export function priceCents(typed: string): number | null {
  const t = typed.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const cents = Math.round(Number(t) * 100);
  return cents <= PAGE_LIMITS.priceMaxCents ? cents : null;
}

/** The offer to send, or the line that says what to fix. */
export function offerInput(d: OfferDraft): { ok: true; offer: OfferInput } | { ok: false; error: string } {
  if (!d.name.trim()) return { ok: false, error: W.nameMissing };
  const pkg = d.kind === "package";
  const lengths: OfferLength[] = [];
  if (pkg) {
    const cents = priceCents(d.price);
    if (cents === null) return { ok: false, error: W.priceBad };
    lengths.push({ minutes: d.minutes, priceCents: cents });
  } else {
    for (const m of OFFER_LENGTHS) {
      const p = d.prices[m];
      if (p === null || p === undefined) continue;
      const cents = priceCents(p);
      if (cents === null) return { ok: false, error: W.priceBadFor(m) };
      lengths.push({ minutes: m, priceCents: cents });
    }
    if (lengths.length === 0) return { ok: false, error: W.lengthsMissing };
  }
  if (d.pay === "here" && lengths.some((l) => l.priceCents > 0 && l.priceCents < PAGE_LIMITS.payHereMinCents)) return { ok: false, error: W.payHereMin };
  return { ok: true, offer: { kind: d.kind, name: d.name.trim(), description: d.description.trim(), lengths, lessons: pkg ? Math.max(2, d.lessons) : 1, pay: d.pay, once: pkg ? false : d.once, enabled: d.enabled } };
}

/** The price of one lesson of a package, from the typed price and the number of lessons; null when there is no price to divide. */
export function pricePerLesson(d: Pick<OfferDraft, "kind" | "lessons" | "price">): string | null {
  const cents = priceCents(d.price);
  if (d.kind !== "package" || cents === null || cents === 0 || d.lessons < 2) return null;
  return dollars(Math.round(cents / d.lessons));
}

/** The draft as the other kind: a package takes the first ticked length and its price; a lesson ticks the package's length. */
export function switchKind(d: OfferDraft, kind: OfferKind): OfferDraft {
  if (kind === d.kind) return d;
  if (kind === "package") {
    const m = OFFER_LENGTHS.find((x) => d.prices[x] !== null && d.prices[x] !== undefined) ?? d.minutes;
    return { ...d, kind, minutes: m, price: d.prices[m] ?? d.price, lessons: Math.max(2, d.lessons), once: false };
  }
  return { ...d, kind, prices: { ...noPrices(), [d.minutes]: d.price }, lessons: 1 };
}

const price = (cents: number) => (cents === 0 ? W.free : dollars(cents));

/** "30 minutes, $35 · 60 minutes, $60 · Pay the teacher · Once per student"; a package "5 lessons of 45 minutes · $200 · …" */
export function offerSummary(o: Offer): string {
  const what = o.kind === "package"
    ? [W.packageOf(o.lessons, o.lengths[0]?.minutes ?? 0), price(o.lengths[0]?.priceCents ?? 0)]
    : o.lengths.map((l) => W.lengthPrice(l.minutes, price(l.priceCents)));
  return [...what, W.pay[o.pay], ...(o.once ? [W.once] : [])].join(" · ");
}

/** The fields of one offer. Pay here is disabled, with the line and Send feedback, for an account that can't take payment. */
export function OfferForm({ draft, canTakePayment, onChange, error }: { draft: OfferDraft; canTakePayment: boolean; onChange: (d: OfferDraft) => void; error: string | null }) {
  const pkg = draft.kind === "package";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-sm text-slate-300">{W.kindLabel}</span>
        <div className="flex flex-wrap gap-2">
          {(["lesson", "package"] as const).map((k) => (
            <Chip key={k} on={draft.kind === k} onClick={() => onChange(switchKind(draft, k))}>{W.kind[k]}</Chip>
          ))}
        </div>
      </div>
      <label className="flex flex-col gap-1 text-sm text-slate-300">
        {W.nameLabel}
        <input className={input} value={draft.name} maxLength={PAGE_LIMITS.name} placeholder={W.namePlaceholder[draft.kind]} onChange={(e) => onChange({ ...draft, name: e.target.value })} />
      </label>
      <label className="flex flex-col gap-1 text-sm text-slate-300">
        {W.descriptionLabel}
        <textarea className={`${input} min-h-20`} value={draft.description} maxLength={PAGE_LIMITS.description} onChange={(e) => onChange({ ...draft, description: e.target.value })} />
        <span className="flex justify-between gap-2"><span className={help}>{W.descriptionHelp}</span><span className={`${help} shrink-0 whitespace-nowrap tabular-nums`}>{W.count(draft.description.length, PAGE_LIMITS.description)}</span></span>
      </label>
      {pkg ? (
        <>
          <div className="flex flex-wrap gap-4">
            <div className="flex flex-col gap-1.5 text-sm text-slate-300">
              <span>{W.lengthLabel}</span>
              <div className="flex flex-wrap gap-2">
                {OFFER_LENGTHS.map((m) => <Chip key={m} on={draft.minutes === m} onClick={() => onChange({ ...draft, minutes: m })}>{W.minutes(m)}</Chip>)}
              </div>
            </div>
            <label className="flex flex-col gap-1 text-sm text-slate-300">
              {W.lessonsLabel}
              <NumberField aria-label={W.lessonsLabel} value={draft.lessons} min={2} max={PAGE_LIMITS.lessonsMax} onCommit={(lessons) => onChange({ ...draft, lessons })} className={`${input} w-24`} />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm text-slate-300">
            {W.priceLabelPackage}
            <span className="flex items-center gap-1.5"><span className="text-slate-400">$</span><input className={`${input} w-32`} inputMode="decimal" value={draft.price} placeholder="0" onChange={(e) => onChange({ ...draft, price: e.target.value })} aria-invalid={(draft.price.trim() !== "" && priceCents(draft.price) === null) || undefined} /></span>
            <span className={help}>{W.priceHelp}</span>
            {pricePerLesson(draft) && <span className="text-xs text-slate-300" aria-live="polite">{W.perLesson(pricePerLesson(draft)!)}</span>}
          </label>
        </>
      ) : (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm text-slate-300">{W.lengthsLabel}</legend>
          {OFFER_LENGTHS.map((m) => {
            const p = draft.prices[m] ?? null;
            return (
              <div key={m} className="flex min-h-9 flex-wrap items-center gap-3">
                <Checkbox checked={p !== null} onChange={(on) => onChange({ ...draft, prices: { ...draft.prices, [m]: on ? "" : null } })}><span className="inline-block w-24 text-sm">{W.minutes(m)}</span></Checkbox>
                {p !== null && (
                  <span className="flex items-center gap-1.5"><span className="text-slate-400">$</span><input className={`${input} w-28`} inputMode="decimal" aria-label={W.priceFor(m)} value={p} placeholder="0" onChange={(e) => onChange({ ...draft, prices: { ...draft.prices, [m]: e.target.value } })} aria-invalid={(p.trim() !== "" && priceCents(p) === null) || undefined} /></span>
                )}
              </div>
            );
          })}
          <span className={help}>{W.lengthsHelp}</span>
        </fieldset>
      )}
      <div className="flex flex-col gap-1.5">
        <span className="text-sm text-slate-300">{W.payLabel}</span>
        <div className="flex flex-wrap gap-2">
          <Chip on={draft.pay === "teacher"} onClick={() => onChange({ ...draft, pay: "teacher" })}>{W.pay.teacher}</Chip>
          <Chip on={draft.pay === "here"} disabled={!canTakePayment} onClick={() => onChange({ ...draft, pay: "here" })}>{W.pay.here}</Chip>
        </div>
        <span className={help}>{W.payHelp[draft.pay]}</span>
        {!canTakePayment && (
          <span className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            {W.payHereClosed}
            <Link href={FEEDBACK_HREF} className="text-sky-300 hover:underline">{W.contact}</Link>
          </span>
        )}
      </div>
      {!pkg && (
        <div className="flex flex-col gap-1">
          <Checkbox checked={draft.once} onChange={(once) => onChange({ ...draft, once })}><span className="text-sm">{W.onceLabel}</span></Checkbox>
          <span className={help}>{W.onceHelp}</span>
        </div>
      )}
      <Checkbox checked={draft.enabled} onChange={(enabled) => onChange({ ...draft, enabled })}><span className="text-sm">{W.enabledLabel}</span></Checkbox>
      {error && <p role="alert" className={errorLine}>{error}</p>}
    </div>
  );
}

/** Adding (`offer` null) or editing an offer in a `Modal`. `onSave` answers the route's error line, or null when it went through. */
export function OfferModal({ offer, canTakePayment, onSave, onClose }: { offer: Offer | null; canTakePayment: boolean; onSave: (o: OfferInput) => Promise<string | null>; onClose: () => void }) {
  const [draft, setDraft] = useState<OfferDraft>(() => (offer ? offerDraftOf(offer) : emptyOffer()));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const r = offerInput(draft);
    if (!r.ok) return setError(r.error);
    setBusy(true);
    const failed = await onSave(r.offer);
    setBusy(false);
    if (failed) setError(failed);
    else onClose();
  };
  return (
    <Modal title={offer ? W.editOffer : W.addOffer} medium dismissible={false} onClose={onClose}>
      <OfferForm draft={draft} canTakePayment={canTakePayment} onChange={(d) => { setDraft(d); setError(null); }} error={error} />
      <div className="mt-5 flex justify-end">
        <Button className={primary} disabled={busy} onClick={() => void save()}>{busy ? W.saving : W.saveOffer}</Button>
      </div>
    </Modal>
  );
}

/** The offers in their order: each with its summary, On, Move up and down, Edit and Delete; and Add an offer. */
export function OffersView({ offers, busy, error, onAdd, onEdit, onToggle, onMove, onDelete }: {
  offers: Offer[];
  busy: boolean;
  error: string | null;
  onAdd: () => void;
  onEdit: (o: Offer) => void;
  onToggle: (o: Offer, on: boolean) => void;
  onMove: (index: number, by: -1 | 1) => void;
  onDelete: (o: Offer) => void;
}) {
  const full = offers.length >= PAGE_LIMITS.offers;
  return (
    <section className={panel}>
      <Heading helpText={W.offersHelp}>{W.offersHeading}</Heading>
      {offers.length === 0 ? <p className="mb-3 text-sm text-slate-400">{W.noOffers}</p> : (
        <ul className="mb-3 flex flex-col rounded-lg border border-slate-800">
          {offers.map((o, i) => (
            <li key={o.id} className="flex flex-col gap-2 border-t border-slate-800 px-3 py-3 first:border-t-0 sm:flex-row sm:items-center sm:gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className={`truncate text-sm font-medium ${o.enabled ? "text-slate-100" : "text-slate-400"}`}>{o.name}{!o.enabled && <span className="ml-2 text-xs font-normal text-slate-500">{W.off}</span>}</span>
                <span className="text-xs text-slate-400">{offerSummary(o)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Checkbox checked={o.enabled} disabled={busy} onChange={(on) => onToggle(o, on)}><span className="text-sm">{W.offerOn}</span></Checkbox>
                <Button size="icon-md" aria-label={W.moveUp(o.name)} title={W.moveUp(o.name)} disabled={busy || i === 0} onClick={() => onMove(i, -1)}><Icon name="arrow-up" size={14} /></Button>
                <Button size="icon-md" aria-label={W.moveDown(o.name)} title={W.moveDown(o.name)} disabled={busy || i === offers.length - 1} onClick={() => onMove(i, 1)}><Icon name="arrow-up" size={14} className="rotate-180" /></Button>
                <Button size="sm" disabled={busy} onClick={() => onEdit(o)}><Icon name="pencil" size={12} />{W.edit}</Button>
                <Button size="sm" disabled={busy} onClick={() => onDelete(o)}><Icon name="trash" size={12} />{W.delete}</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Button className={primary} disabled={busy || full} onClick={onAdd}><Icon name="plus" size={14} />{W.addOffer}</Button>
      {full && <p className={`${help} mt-2`}>{SETUP_WORDS["offers-full"]}</p>}
      {error && <p role="alert" className={`${errorLine} mt-2`}>{error}</p>}
    </section>
  );
}

/** Asks before an offer is deleted. */
export function DeleteOffer({ offer, busy, onDelete, onClose }: { offer: Offer; busy: boolean; onDelete: () => void; onClose: () => void }) {
  return (
    <Modal title={W.deleteTitle(offer.name)} narrow onClose={onClose}>
      <p className="mb-4 text-sm text-slate-300">{W.deleteBody}</p>
      <div className="flex flex-wrap gap-2">
        <Button className="!border-rose-500 !bg-rose-500/20 !text-rose-100" disabled={busy} onClick={onDelete}>{W.deleteOffer}</Button>
        <Button disabled={busy} onClick={onClose}>{W.keepOffer}</Button>
      </div>
    </Modal>
  );
}
