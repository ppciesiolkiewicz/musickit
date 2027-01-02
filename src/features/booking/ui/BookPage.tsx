"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Icon from "@/components/Icon";
import { Button, Chip, Notice, btn } from "@/components/ui";
import { dollars } from "@/features/account/plans";
import { loginHref } from "@/lib/publicPaths";
import { fetchPublicPage, fetchSlots, postBooking, postCheckoutLeft } from "../client";
import { PAGE_LIMITS } from "../model/page";
import type { BookedAnswer, PublicPage } from "../model/types";
import { BOOK_WORDS, MAIL_WORDS, STUDENT_WORDS as W } from "../model/words";
import { Heading, errorLine, help, input, panel, primary } from "./parts";
import { SlotPickerView, deviceZone, longWhen, shortWhen, zoneName } from "./SlotPicker";

/** The page as loaded: a refusal the page draws as its own state (`not-found`, `off`, `log-in`, `students-only`), or a failure with Try again. */
export type Load = { kind: "loading" } | { kind: "refused"; code: string; error: string } | { kind: "failed"; error: string } | { kind: "ready"; page: PublicPage };
export type Slots = { kind: "idle" } | { kind: "loading" } | { kind: "failed"; error: string } | { kind: "ready"; starts: string[] };
export type BookForm = { name: string; email: string; note: string };
/**
 * Back from Stripe's payment page, read from the address the server or Stripe sent: `?booked=` (paid and booked),
 * `?unpaid=1`, `?late=1` (paid for a lesson that can't be booked, refund owed), `?left=<id>` (came back without paying;
 * `free` once the hold is released, null while asking).
 */
export type Back = { kind: "paid" } | { kind: "unpaid" } | { kind: "late" } | { kind: "left"; free: boolean | null };

/** What the address says about a return from Stripe, and the booking id to release for `left`. */
export function backFrom(search: string): { back: Back; leftId: string | null } | null {
  const q = new URLSearchParams(search);
  if (q.get("booked")) return { back: { kind: "paid" }, leftId: null };
  if (q.get("late")) return { back: { kind: "late" }, leftId: null };
  if (q.get("unpaid")) return { back: { kind: "unpaid" }, leftId: null };
  const left = q.get("left");
  return left ? { back: { kind: "left", free: null }, leftId: left } : null;
}
type PageOffer = PublicPage["offers"][number];

/** Codes the page load draws as a state of the page rather than a failure. */
const REFUSED = new Set(["not-found", "off", "log-in", "students-only"]);
/** Codes shown by their own field rather than by the button. */
const FIELDS = new Set(["name", "email", "note"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const warn = <Icon name="alert-triangle" size={14} />;
const chip = "inline-flex items-center rounded-full border border-slate-700 px-2.5 py-0.5 text-xs text-slate-300";

export type BookPageProps = {
  handle: string;
  load: Load;
  offerId: string | null;
  /** the length chosen for an offer with more than one; null for its first */
  minutes: number | null;
  slots: Slots;
  start: string | null;
  /** the browser's time zone */
  zone: string;
  form: BookForm;
  sending: boolean;
  error: { code: string; error: string } | null;
  booked: BookedAnswer | null;
  /** back from Stripe's payment page */
  back?: Back | null;
  /** on the way to Stripe's payment page */
  paying?: boolean;
  onRetry: () => void;
  /** choosing an offer, or choosing it again to load its times after a failure */
  onOffer: (id: string) => void;
  onLength: (minutes: number) => void;
  onStart: (start: string) => void;
  onForm: (form: BookForm) => void;
  onBook: () => void;
  onAgain: () => void;
};

/**
 * "45 minutes · $50 · You pay Tess directly · Each student can book it once", or for a package "5 lessons, 45 minutes
 * each · $200 · $40 a lesson · You pay Tess directly · Each student can buy it once".
 */
export function offerLine(o: PageOffer, teacher: string): string {
  const pkg = o.kind === "package";
  const first = o.lengths[0] ?? { minutes: 0, priceCents: 0 };
  const many = !pkg && o.lengths.length > 1;
  const what = pkg ? W.packageIncludes(o.lessons, first.minutes) : many ? W.minutesOr(o.lengths.map((l) => l.minutes)) : W.minutes(first.minutes);
  const cheapest = Math.min(...o.lengths.map((l) => l.priceCents));
  const allFree = o.lengths.every((l) => l.priceCents === 0);
  const price = allFree ? [W.free] : many ? [W.fromPrice(cheapest === 0 ? W.free : dollars(cheapest))] : [dollars(first.priceCents), ...(pkg ? [W.perLesson(dollars(Math.round(first.priceCents / o.lessons)))] : [])];
  return [what, ...price, ...(allFree ? [] : [o.pay === "here" ? W.payHere : W.payTeacher(teacher)]), ...(o.once && !o.used && o.purchaseId === null ? [W.once[o.kind]] : [])].join(" · ");
}

/** The length of `o` a booking is for: `minutes` when it is one of the offer's, else its first. */
export function lengthOf(o: PageOffer, minutes: number | null) {
  return o.lengths.find((l) => l.minutes === minutes) ?? o.lengths[0];
}

/** The lengths of the chosen offer as chips, each with its price; drawn only for an offer with more than one. */
function Lengths({ offer, minutes, onLength }: { offer: PageOffer; minutes: number | null; onLength: (m: number) => void }) {
  const chosen = lengthOf(offer, minutes)?.minutes;
  return (
    <Panel heading={W.lengthHeading}>
      <div className="flex flex-wrap gap-2" role="group" aria-label={W.lengthHeading}>
        {offer.lengths.map((l) => (
          <Chip key={l.minutes} on={l.minutes === chosen} onClick={() => onLength(l.minutes)}>{W.lengthOption(l.minutes, l.priceCents === 0 ? W.free : dollars(l.priceCents))}</Chip>
        ))}
      </div>
    </Panel>
  );
}

/** The payment line of a booked lesson, as the email says it. */
function payLine(b: BookedAnswer["booking"], pack: BookedAnswer["package"]): string {
  if (b.package && pack) {
    const P = MAIL_WORDS.package;
    if (!pack.bought) return P.part.student;
    if (b.priceCents === 0) return P.pay.free;
    return b.pay === "here" ? P.pay.paidHere(dollars(b.priceCents)) : P.pay.studentPays(b.teacherName, dollars(b.priceCents));
  }
  if (b.priceCents === 0) return MAIL_WORDS.pay.free;
  if (b.pay === "here") return MAIL_WORDS.pay.paidHere(dollars(b.priceCents));
  return MAIL_WORDS.pay.studentPays(b.teacherName, dollars(b.priceCents));
}

function Panel({ heading, helpText, children }: { heading?: string; helpText?: string; children: ReactNode }) {
  return (
    <section className={panel}>
      {heading && <Heading helpText={helpText}>{heading}</Heading>}
      {children}
    </section>
  );
}

function Teacher({ page }: { page: PublicPage }) {
  const { page: p, teacherName } = page;
  const rows = [
    { label: W.styles, chips: p.styles },
    { label: W.levels, chips: p.levels },
    { label: W.tags, chips: p.tags },
  ].filter((r) => r.chips.length > 0);
  return (
    <section className={panel}>
      <div className="flex items-center gap-4">
        {p.photoUrl
          // eslint-disable-next-line @next/next/no-img-element -- this site's own private photo route, with a ?v= version; next/image would need it configured
          ? <img src={p.photoUrl} alt={W.photoAlt(teacherName)} width={80} height={80} className="h-20 w-20 shrink-0 rounded-full border border-slate-700 object-cover" />
          : <span aria-hidden className="grid h-20 w-20 shrink-0 place-items-center rounded-full border border-dashed border-slate-700 text-slate-600"><Icon name="circle-user-round" size={32} /></span>}
        <h2 className="min-w-0 wrap-break-word text-xl font-semibold text-slate-100">{teacherName}</h2>
      </div>
      {p.bio && <p className="mt-4 whitespace-pre-line wrap-break-word text-sm leading-relaxed text-slate-300">{p.bio}</p>}
      {rows.length > 0 && (
        <dl className="mt-4 flex flex-col gap-2">
          {rows.map((r) => (
            <div key={r.label} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <dt className="w-16 shrink-0 text-xs text-slate-400">{r.label}</dt>
              <dd className="flex flex-wrap gap-1.5">{r.chips.map((c) => <span key={c} className={chip}>{c}</span>)}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

function Offers({ page, handle, offerId, onOffer }: { page: PublicPage; handle: string; offerId: string | null; onOffer: (id: string) => void }) {
  const packages = page.offers.some((o) => o.kind === "package");
  return (
    <Panel heading={W.offersHeading}>
      <div className="flex flex-col gap-2">
        {page.offers.map((o) => {
          const on = o.id === offerId;
          return (
            <button key={o.id} type="button" aria-pressed={on} disabled={o.used} onClick={() => onOffer(o.id)}
              className={`flex flex-col gap-1 rounded-xl border px-3 py-2.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed disabled:opacity-60 ${on ? "border-sky-400 bg-sky-500/15" : "border-slate-700 hover:bg-slate-800/60"}`}>
              <span className="flex items-start gap-2">
                <span aria-hidden className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${on ? "border-sky-400 bg-sky-400 text-slate-950" : "border-slate-600"}`}>{on && <Icon name="check" size={10} />}</span>
                <span className="min-w-0 wrap-break-word text-sm font-medium text-slate-100">{o.name}</span>
              </span>
              <span className="pl-6 text-xs text-slate-400">{offerLine(o, page.teacherName)}</span>
              {o.description && <span className="whitespace-pre-line wrap-break-word pl-6 text-xs text-slate-300">{o.description}</span>}
              {o.used && <span className="pl-6 text-xs text-amber-300">{W.used[o.kind]}</span>}
              {o.lessonsLeft !== null && <span className="pl-6 text-xs font-medium text-sky-300">{W.lessonsLeft(o.lessonsLeft, o.lessons)}</span>}
            </button>
          );
        })}
      </div>
      {packages && !page.signedIn && (
        <p className={`${help} mt-3`}>
          {W.packageLogIn} <Link href={loginHref(`/book/${handle}`)} className="text-sky-300 underline-offset-2 hover:underline">{W.logIn}</Link>
        </p>
      )}
    </Panel>
  );
}

function Times({ zone, offerId, slots, start, onOffer, onStart }: { zone: string; offerId: string | null; slots: Slots; start: string | null; onOffer: (id: string) => void; onStart: (s: string) => void }) {
  return (
    <Panel heading={W.timesHeading} helpText={W.zoneLine(zoneName(zone))}>
      {slots.kind === "loading" && <p role="status" className="text-sm text-slate-400">{W.loadingTimes}</p>}
      {slots.kind === "failed" && (
        <div className="flex flex-col items-start gap-3">
          <Notice tone="warn" icon={warn}>{slots.error}</Notice>
          {offerId && <Button onClick={() => onOffer(offerId)}><Icon name="rotate-ccw" size={12} />{W.tryAgain}</Button>}
        </div>
      )}
      {slots.kind === "ready" && slots.starts.length === 0 && <p className="text-sm text-slate-400">{W.noTimes}</p>}
      {slots.kind === "ready" && slots.starts.length > 0 && (
        <SlotPickerView key={`${offerId}:${slots.starts[0]}:${slots.starts.length}`} starts={slots.starts} zone={zone} chosen={start} onChoose={onStart} />
      )}
    </Panel>
  );
}

function Field({ label, helpText, error, children }: { label: string; helpText?: string; error?: string | null; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm text-slate-300">
      {label}
      {children}
      {helpText && <span className={help}>{helpText}</span>}
      {error && <span role="alert" className={errorLine}>{error}</span>}
    </label>
  );
}

function Booked({ booked, zone, onAgain }: { booked: BookedAnswer; zone: string; onAgain: () => void }) {
  const b = booked.booking;
  const mail = booked.mail === "sent" ? W.mailSent[booked.account](b.studentEmail) : booked.mail === "failed" ? W.mailFailed[booked.account](b.studentEmail) : W.mailOff;
  return (
    <section className={panel} aria-live="polite">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-100"><Icon name="check" size={18} className="text-sky-300" />{W.bookedHeading}</h2>
      <div className="mt-3 flex flex-col gap-1 text-sm text-slate-300">
        <p>{W.bookedLead(b.teacherName)}</p>
        <p>{MAIL_WORDS.lesson(b.offerName, b.minutes)}</p>
        {b.package && b.package.lesson > 0 && <p>{MAIL_WORDS.package.lesson(b.package.name, b.package.lesson, b.package.of)}</p>}
        {b.package && booked.package && <p>{MAIL_WORDS.package.left(booked.package.left, b.package.of)}</p>}
        <p>{MAIL_WORDS.when(longWhen(b.start, zone))}</p>
        <p className={help}>{W.zoneLine(zoneName(zone))}</p>
        <p>{payLine(b, booked.package)}</p>
      </div>
      <p className={`mt-3 text-sm ${booked.mail === "failed" ? "text-amber-300" : "text-slate-300"}`}>{mail}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {booked.account === "signed-in" && <Link href="/bookings" className={`${btn} ${primary}`}>{W.seeBookings}</Link>}
        <Button onClick={onAgain}>{W.bookAnother}</Button>
      </div>
    </section>
  );
}

/** Back from Stripe's payment page: what happened to the lesson, and the way on. */
function BackView({ back, signedIn, onAgain }: { back: Back; signedIn: boolean; onAgain: () => void }) {
  const heading = back.kind === "paid" ? W.bookedHeading : back.kind === "unpaid" ? W.unpaidHeading : back.kind === "left" ? W.leftHeading : W.lateHeading;
  const lead = back.kind === "paid" ? W.paidLead : back.kind === "unpaid" ? W.unpaidLead : back.kind === "late" ? W.lateLead : back.free === null ? null : back.free ? W.leftLead : W.leftHeld;
  return (
    <section className={panel} aria-live="polite">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-100">
        <Icon name={back.kind === "paid" ? "check" : "alert-triangle"} size={18} className={back.kind === "paid" ? "text-sky-300" : "text-amber-300"} />{heading}
      </h2>
      {lead ? <p className="mt-3 text-sm text-slate-300">{lead}</p> : <p role="status" className="mt-3 text-sm text-slate-400">{W.leftChecking}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {signedIn && back.kind !== "left" && <Link href="/bookings" className={`${btn} ${back.kind === "paid" ? primary : ""}`}>{W.seeBookings}</Link>}
        <Button className={back.kind === "paid" ? "" : primary} onClick={onAgain}>{back.kind === "paid" ? W.bookAnother : W.chooseAgain}</Button>
      </div>
    </section>
  );
}

/**
 * `/book/<handle>` as drawn from its state, so tests draw every state without a server. Top to bottom: the teacher,
 * the offers, the times of the chosen offer in the browser's zone, the form (name and email and the free-account line
 * only signed out; the note always) and, by Book lesson, what is being booked. A refused page is its line alone.
 */
export function BookPageView(p: BookPageProps) {
  const { load } = p;
  if (load.kind === "loading") return <p role="status" className="text-sm text-slate-400">{W.loading}</p>;
  if (load.kind === "refused") {
    return (
      <div className="flex flex-col items-start gap-3">
        <Notice icon={<Icon name="calendar" size={14} />}>{load.error}</Notice>
        {load.code === "log-in" && <Link href={loginHref(`/book/${p.handle}`)} className={`${btn} ${primary}`}>{W.logIn}</Link>}
      </div>
    );
  }
  if (load.kind === "failed") {
    return (
      <div className="flex flex-col items-start gap-3">
        <Notice tone="warn" icon={warn}>{load.error}</Notice>
        <Button onClick={p.onRetry}><Icon name="rotate-ccw" size={12} />{W.tryAgain}</Button>
      </div>
    );
  }
  if (p.booked) return <Booked booked={p.booked} zone={p.zone} onAgain={p.onAgain} />;
  if (p.back) return <BackView back={p.back} signedIn={load.page.signedIn} onAgain={p.onAgain} />;

  const page = load.page;
  const offer = page.offers.find((o) => o.id === p.offerId) ?? null;
  const fieldError = (code: string) => (p.error?.code === code ? p.error.error : null);
  const buttonError = p.error && !FIELDS.has(p.error.code) ? p.error : null;
  const set = (k: keyof BookForm, v: string) => p.onForm({ ...p.form, [k]: v });
  const canBook = !page.own && !!offer && !offer.used && !!p.start && !p.sending && !p.paying;
  // lessons left are booked with no payment; buying a package books its first lesson
  const fromLessons = !!offer && offer.purchaseId !== null;
  const length = offer ? lengthOf(offer, p.minutes) : null;
  const payHere = !!offer && !fromLessons && offer.pay === "here" && (length?.priceCents ?? 0) > 0;
  const buying = !!offer && !fromLessons && offer.kind === "package";

  return (
    <div className="flex flex-col gap-4">
      {page.own && (
        <Notice icon={<Icon name="eye" size={14} />}>
          <span className="flex flex-col items-start gap-2">
            <span>{W.own} {page.preview && W.preview}</span>
            <Link href="/booking" className="font-medium text-sky-300 underline-offset-2 hover:underline">{W.openBooking}</Link>
          </span>
        </Notice>
      )}
      <Teacher page={page} />
      <Offers page={page} handle={p.handle} offerId={p.offerId} onOffer={p.onOffer} />
      {offer && offer.kind === "lesson" && offer.lengths.length > 1 && <Lengths offer={offer} minutes={p.minutes} onLength={p.onLength} />}
      <Times zone={p.zone} offerId={p.offerId} slots={p.slots} start={p.start} onOffer={p.onOffer} onStart={p.onStart} />
      <section className={panel}>
        <Heading>{page.signedIn ? W.noteHeading : W.detailsHeading}</Heading>
        <form noValidate className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (canBook) p.onBook(); }}>
          {!page.signedIn && (
            <>
              <Field label={W.nameLabel} error={fieldError("name")}>
                <input className={input} value={p.form.name} maxLength={PAGE_LIMITS.name} autoComplete="name" aria-invalid={!!fieldError("name") || undefined} onChange={(e) => set("name", e.target.value)} />
              </Field>
              <Field label={W.emailLabel} helpText={W.emailHelp} error={fieldError("email")}>
                <input className={input} type="email" inputMode="email" value={p.form.email} maxLength={254} autoComplete="email" spellCheck={false} aria-invalid={!!fieldError("email") || undefined} onChange={(e) => set("email", e.target.value)} />
              </Field>
            </>
          )}
          <Field label={W.noteLabel(page.teacherName)} error={fieldError("note")}>
            <textarea className={`${input} min-h-20`} value={p.form.note} maxLength={PAGE_LIMITS.note} aria-invalid={!!fieldError("note") || undefined} onChange={(e) => set("note", e.target.value)} />
            <span className="flex justify-between gap-2"><span className={help}>{W.noteHelp}</span><span className={`${help} shrink-0 whitespace-nowrap tabular-nums`}>{W.count(p.form.note.length, PAGE_LIMITS.note)}</span></span>
          </Field>
          {!page.signedIn && (
            <div className={`${help} flex flex-col gap-1`}>
              <p>{W.account}</p>
              <p>
                {W.agree.lead} <Link href="/terms" target="_blank" className="text-sky-300 underline-offset-2 hover:underline">{W.agree.terms}</Link> {W.agree.and}{" "}
                <Link href="/privacy" target="_blank" className="text-sky-300 underline-offset-2 hover:underline">{W.agree.privacy}</Link>.
              </p>
            </div>
          )}
          <div className="flex flex-col gap-2 border-t border-slate-800 pt-4">
            {offer && p.start ? (
              <p className="text-sm text-slate-200"><span className="text-slate-400">{W.summaryLabel}: </span>{W.summary(offer.name, length?.minutes ?? 0, shortWhen(p.start, p.zone))}</p>
            ) : (
              !page.own && <p className="text-sm text-slate-400">{W.chooseTime}</p>
            )}
            {buying && !page.own && <p className={help}>{W.buyNote(offer.lessons - 1)}</p>}
            {fromLessons && <p className={help}>{W.fromLessonsNote}</p>}
            {payHere && !page.own && <p className={help}>{W.payNote}</p>}
            <Button type="submit" className={`${primary} self-start pointer-coarse:min-h-11 max-sm:w-full max-sm:justify-center`} disabled={!canBook}>{p.paying ? W.toPayment : p.sending ? W.booking : W.book}</Button>
            {page.own && <p className={help}>{BOOK_WORDS["own-page"]}</p>}
            {buttonError && (
              <p role="alert" className={errorLine}>
                {buttonError.error}
                {buttonError.code === "too-many" && !page.signedIn && <> <Link href={loginHref(`/book/${p.handle}`)} className="text-sky-300 underline-offset-2 hover:underline">{W.logIn}</Link></>}
              </p>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}

/**
 * `/book/<handle>`: loads the page (`GET /api/book/<handle>`), opens the first offer the person can book and its times,
 * and books (`POST`). A time taken meanwhile (`slot-taken`) or no longer on the hours (`slot`) says so and loads the
 * times again. Booked, the page shows what was booked and where the email went.
 */
export default function BookPage({ handle }: { handle: string }) {
  const [zone] = useState(() => (typeof window === "undefined" ? "UTC" : deviceZone()));
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [offerId, setOfferId] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [slots, setSlots] = useState<Slots>({ kind: "idle" });
  const [start, setStart] = useState<string | null>(null);
  const [form, setForm] = useState<BookForm>({ name: "", email: "", note: "" });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ code: string; error: string } | null>(null);
  const [booked, setBooked] = useState<BookedAnswer | null>(null);
  // the page is drawn on the server as Loading…, so reading the address here draws the same first
  const [arrived] = useState(() => (typeof window === "undefined" ? null : backFrom(window.location.search)));
  const [back, setBack] = useState<Back | null>(arrived?.back ?? null);
  const [paying, setPaying] = useState(false);
  const [asked, setAsked] = useState(0);
  /** the latest times asked for; an older answer arriving late is dropped */
  const slotAsk = useRef(0);

  const loadSlots = useCallback((id: string, length: number | null) => {
    const n = ++slotAsk.current;
    setSlots({ kind: "loading" });
    void fetchSlots(handle, id, length).then((r) => {
      if (n === slotAsk.current) setSlots(r.ok ? { kind: "ready", starts: r.starts } : { kind: "failed", error: r.error });
    });
  }, [handle]);

  useEffect(() => {
    let live = true;
    fetchPublicPage(handle).then((r) => {
      if (!live) return;
      if (!r.ok) return setLoad(REFUSED.has(r.code) ? { kind: "refused", code: r.code, error: r.error } : { kind: "failed", error: r.error });
      const page: PublicPage = { teacherName: r.teacherName, page: r.page, offers: r.offers, zone: r.zone, signedIn: r.signedIn, own: r.own, preview: r.preview };
      setLoad({ kind: "ready", page });
      const first = page.offers.find((o) => !o.used) ?? null;
      setOfferId(first?.id ?? null);
      const m = first?.lengths[0]?.minutes ?? null;
      setMinutes(m);
      setStart(null);
      if (first) loadSlots(first.id, m);
      else setSlots({ kind: "idle" });
    });
    return () => {
      live = false;
    };
  }, [handle, asked, loadSlots]);

  // back from Stripe: take the question off the address so a reload doesn't ask again, and free a hold left unpaid
  useEffect(() => {
    if (!arrived) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (arrived.leftId) {
      void postCheckoutLeft(arrived.leftId).then((r) => {
        setBack({ kind: "left", free: r.ok && r.free });
        // the time may be free again: the times shown after Choose a time are loaded fresh
        if (r.ok && r.free) setAsked((n) => n + 1);
      });
    }
  }, [arrived]);

  // the browser's Back from Stripe can bring this page back as it was left: on the way to pay
  useEffect(() => {
    const shown = (e: PageTransitionEvent) => {
      if (e.persisted) setPaying(false);
    };
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, []);

  const reload = () => {
    setLoad({ kind: "loading" });
    setAsked((n) => n + 1);
  };

  const chooseOffer = (id: string) => {
    const o = load.kind === "ready" ? load.page.offers.find((x) => x.id === id) : undefined;
    // the same offer again (Try again) keeps its length; another starts on its first
    const m = id === offerId && minutes !== null ? minutes : o?.lengths[0]?.minutes ?? null;
    setOfferId(id);
    setMinutes(m);
    setStart(null);
    setError(null);
    loadSlots(id, m);
  };

  const chooseLength = (m: number) => {
    if (!offerId) return;
    setMinutes(m);
    setStart(null);
    setError(null);
    loadSlots(offerId, m);
  };

  const signedIn = load.kind === "ready" && load.page.signedIn;
  const book = async () => {
    if (!offerId || !start || sending) return;
    const name = form.name.trim();
    const email = form.email.trim();
    if (!signedIn && !name) return setError({ code: "name", error: BOOK_WORDS.name });
    if (!signedIn && !EMAIL.test(email)) return setError({ code: "email", error: BOOK_WORDS.email });
    setSending(true);
    setError(null);
    const purchaseId = load.kind === "ready" ? load.page.offers.find((o) => o.id === offerId)?.purchaseId ?? null : null;
    const r = await postBooking(handle, { offerId, ...(minutes !== null && !purchaseId ? { minutes } : {}), start, zone, ...(form.note.trim() ? { note: form.note.trim() } : {}), ...(signedIn ? {} : { name, email }), ...(purchaseId ? { purchaseId } : {}) });
    setSending(false);
    if (r.ok && "checkout" in r) {
      setPaying(true);
      window.location.assign(r.checkout);
      return;
    }
    if (r.ok) {
      setBooked({ booking: r.booking, account: r.account, mail: r.mail, package: r.package });
      window.scrollTo({ top: 0 });
      return;
    }
    setError({ code: r.code, error: r.error });
    if (r.code === "slot-taken" || r.code === "slot" || r.code === "checkout-failed") {
      setStart(null);
      loadSlots(offerId, minutes);
    }
  };

  const again = () => {
    setBooked(null);
    setBack(null);
    setStart(null);
    setError(null);
    setForm((f) => ({ ...f, note: "" }));
    reload();
  };

  return (
    <BookPageView handle={handle} load={load} offerId={offerId} minutes={minutes} slots={slots} start={start} zone={zone} form={form} sending={sending} error={error} booked={booked} back={back} paying={paying}
      onRetry={reload} onOffer={chooseOffer} onLength={chooseLength} onStart={(s) => { setStart(s); setError(null); }} onForm={(f) => { setForm(f); setError((e) => (e && FIELDS.has(e.code) ? null : e)); }}
      onBook={() => void book()} onAgain={again} />
  );
}
