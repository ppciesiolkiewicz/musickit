import Link from "next/link";
import type { ReactNode } from "react";
import SiteNav from "@/components/SiteNav";
import Icon, { type IconName } from "@/components/Icon";
import PreloadPiano from "@/features/sound/keyboard/PreloadPiano";
import ContactForm from "@/components/landing/ContactForm";
import Founder from "@/components/landing/Founder";
import Photo from "@/components/landing/Photo";
import Glow from "@/components/landing/Glow";
import SiteFooter from "@/components/landing/SiteFooter";
import { BetaBadge, DISPLAY, Eyebrow, H2, Mark } from "@/components/landing/Display";
import { LessonNoteMock } from "@/components/landing/LessonMocks";
import { Check, PlanDayCard } from "./PracticeSections";
import PlanLink from "./PlanLink";
import { DiscountBadge } from "@/components/ui";
import { EARLY_OFFER, PRICING, earlyCents } from "@/features/account/pricing";
import { DEFAULT_PLAN_ID, dollars, pricedWithYou, studentsLabel, trialLabel, type Plan } from "@/features/account/plans";
import TourCard from "@/features/intro/TourCard";
import type { VideoId } from "@/features/intro/data";
import { FOUNDING_OFFER, FOUNDING_TRIAL_DAYS } from "@/lib/foundingOffer";
import { FIRST_STUDENTS, FIRST_STUDENTS_LINE } from "@/lib/studentOffer";
import { SHOW_NOTES } from "@/lib/notesHidden";
import { ARTICLES } from "@/features/articles";
import ArticleCard from "@/features/articles/ui/ArticleCard";

/*
 * The two home pages, / (solo musicians) and /schools (music schools), in one shape: the Practice plan first, then
 * what you get, the quick tour, how it works, Notes, the other teaching resources in one strip, the price, the ending.
 * Design: docs/superpowers/specs/2026-11-14-autoplan-centre-design.md. What each page may promise is the offer on
 * /admin/dev/kickstarter (src/features/devtools/model/kickstarterStudents.ts for solo musicians, kickstarter.ts for teachers
 * and schools): say nothing here that isn't there.
 */

export type Audience = "schools" | "players";

type Card = { icon: IconName; title: string; points: string[] };

/** What the offer stands on, three cards a page, each a short list: the pillars of /admin/dev/kickstarter. */
const PILLARS: Record<Audience, Card[]> = {
  players: [
    { icon: "sparkles", title: "A daily plan fitted to you", points: ["Today's practice is ready when you open attunr", "What to work on, and for how long", "Starts where you are, with no test to get in"] },
    { icon: "bell", title: "A daily habit you can see", points: ["A daily reminder at the time you choose", "A timer for the day's practice", "A day streak, with no points and no score"] },
    { icon: "play", title: "Exercises that answer back", points: ["A neck that shows the notes", "A tab that plays along", "A staff that draws your voice from the microphone"] },
  ],
  schools: [
    { icon: "sparkles", title: "A week of practice for each student", points: ["Seven days of short exercises", "Put together to fit where that student is", "One slider for each topic to steer the next week"] },
    // NOTES-HIDDEN: shown only while SHOW_NOTES is on
    ...(SHOW_NOTES ? [{ icon: "file-text" as IconName, title: "Lesson notes that play", points: ["Today's scales, chords and exercises on one page", "Sent to the student as a link", "Every diagram on it plays"] }] : []),
    { icon: "guitar", title: "The exact material at home", points: ["This scale, in this key, in this position", "Nothing to transpose in their head", "You see how they rated each exercise"] },
  ],
};

/** The three steps of the plan, one line each: a solo musician makes their own, a teacher makes a student's. */
const STEPS: Record<Audience, string[]> = {
  players: ["Answer a few questions", "attunr builds today's plan", "Practice, then rate it"],
  schools: ["Add a student", "attunr builds their week", "Steer the next week"],
};

/** The other teaching resources: one tile each, all of them in Practice after logging in. */
const RESOURCES: { icon: IconName; label: string; href: string }[] = [
  { icon: "graduation-cap", label: "Course", href: "/course" },
  { icon: "waves", label: "Scales", href: "/theory/scales" },
  { icon: "grid-3x3", label: "Chords", href: "/theory/chords" },
  { icon: "layers", label: "CAGED", href: "/theory/caged" },
  { icon: "gauge", label: "Tuner", href: "/tuner" },
  { icon: "audio-lines", label: "Metronome & drone", href: "/theory/metronome-drone" },
  { icon: "drum", label: "Backing tracks", href: "/theory/backing" },
  { icon: "repeat", label: "Looper", href: "/looper" },
  { icon: "mic", label: "Singing drills", href: "/theory/singing" },
  { icon: "ear", label: "Ear training", href: "/theory/ears" },
];

/** What changes between the two pages. */
const COPY: Record<Audience, {
  eyebrow: string;
  title: ReactNode;
  lead: ReactNode;
  /** under the Open beta badge in the hero; `payments` on (`STRIPE_ENABLED`) drops the beta words */
  heroNote: (payments: boolean) => ReactNode;
  notesTitle: ReactNode;
  notesPoints: string[];
  /** the heading over the three pillars */
  offerTitle: ReactNode;
  /** which quick tour the page shows, with its heading and one line */
  video: VideoId;
  videoTitle: ReactNode;
  videoText: string;
}> = {
  schools: {
    eyebrow: "Guitar and voice",
    title: <>A week of practice <span className="ls-accent block italic text-sky-300">for every student.</span></>,
    lead: <>Add a student, and attunr puts together seven days of <Mark>short exercises that fit where they are</Mark>.</>,
    heroNote: (payments) => <>{!payments && "Free while in beta. "}Log in with your email or Google. <Link href="/kickstarter" className="underline decoration-slate-600 underline-offset-2 hover:text-slate-200">Founding partners</Link> get a {FOUNDING_TRIAL_DAYS}-day trial and a locked-in price.</>,
    notesTitle: <>Lesson notes <span className="ls-accent italic text-teal-300">before the student leaves.</span></>,
    notesPoints: ["Today's chords, scales and positions on one page", "Every diagram on it plays", "Change the key and the whole page follows", "Sent to the student as a link, nothing to install"],
    offerTitle: <>What your students <span className="ls-accent italic text-sky-300">take home.</span></>,
    video: "teachers",
    videoTitle: <>See how a student&apos;s week <span className="ls-accent italic text-violet-300">is made.</span></>,
    videoText: "A short tour with sound: adding a student, their week, the sliders and a lesson note.",
  },
  players: {
    eyebrow: "Guitar and voice",
    title: <>Know what to practice, <span className="ls-accent block italic text-sky-300">every day.</span></>,
    lead: <>Answer a few questions, and attunr puts your practice together: <Mark>short exercises for your level and your time</Mark>.</>,
    heroNote: (payments) => <>{payments ? "The" : "Free while in beta. When paid plans open, the"} first {FIRST_STUDENTS} people who sign up pay <a href="#pricing" className="underline decoration-slate-600 underline-offset-2 hover:text-slate-200">{FIRST_STUDENTS_LINE}</a>.</>,
    notesTitle: <>Keep what you learn <span className="ls-accent italic text-teal-300">on one page.</span></>,
    notesPoints: ["The chords, scales and positions you are working on, on one page", "Every diagram on it plays", "Change the key and the whole page follows", "Share it as a link"],
    offerTitle: <>What you get, <span className="ls-accent italic text-sky-300">every day.</span></>,
    video: "solo",
    videoTitle: <>See how a day of practice <span className="ls-accent italic text-violet-300">goes.</span></>,
    videoText: "A short tour with sound: the questions, today's plan, the exercises and the daily habit.",
  },
};

const PRIMARY = "ls-btn ls-btn-primary ls-glint inline-flex items-center gap-2 rounded-xl bg-sky-400 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-300";
const SECONDARY = "ls-btn inline-flex items-center gap-2 rounded-xl border border-slate-600 px-5 py-3 text-sm font-medium text-slate-100 transition hover:border-slate-400 hover:bg-slate-800/40";

/** The two home pages, as the switch at the top of each, solo musicians first. The footer has the same pair under "attunr for". */
const AUDIENCES: { audience: Audience; href: string; label: string; line: string; icon: IconName }[] = [
  { audience: "players", href: "/", label: "Solo musicians", line: "For your own practice", icon: "circle-user-round" },
  { audience: "schools", href: "/schools", label: "Music schools", line: "For teachers and students", icon: "graduation-cap" },
];

/**
 * "Who is it for?": the way between the two home pages, above the hero's title. Two wide options with an icon and a
 * line each, the current one filled, so a visitor sees at once that there is a second page.
 */
function AudienceSwitch({ current }: { current: Audience }) {
  return (
    <nav aria-label="Who attunr is for" className="mb-6 w-full max-w-md sm:mb-8">
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Who is it for?</p>
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-slate-700 bg-slate-900/70 p-1 backdrop-blur">
        {AUDIENCES.map((a) => {
          const on = a.audience === current;
          return (
            <Link
              key={a.href}
              href={a.href}
              aria-current={on ? "page" : undefined}
              className={`flex min-w-0 items-center gap-2.5 rounded-xl px-3 py-2.5 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${on ? "bg-sky-400 text-slate-950 shadow-md shadow-sky-500/20" : "text-slate-200 hover:bg-slate-800/80"}`}
            >
              <Icon name={a.icon} size={20} className={`shrink-0 ${on ? "" : "text-sky-300"}`} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold leading-tight">{a.label}</span>
                <span className={`block text-xs leading-tight max-sm:hidden ${on ? "text-slate-900/80" : "text-slate-400"}`}>{a.line}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function PlanButtons() {
  return (
    <div className="mt-8 flex flex-wrap gap-3 max-sm:mt-6 max-sm:w-full max-sm:flex-col">
      <PlanLink className={`${PRIMARY} max-sm:justify-center`} />
      <Link href="/demo" className={`${SECONDARY} max-sm:justify-center`}><Icon name="play" size={16} /> See an example plan</Link>
    </div>
  );
}

export default function AutoplanHome({ audience, plans, ending, payments = false }: { audience: Audience; /** payments are on (`STRIPE_ENABLED`): no open-beta badge or lines */ payments?: boolean; /** the plans anyone can choose (`publicPlans`), or null when the plans table can't be read */ plans: Plan[] | null; /** the page's own last part, before the footer */ ending: ReactNode }) {
  const c = COPY[audience];
  return (
    <div className="landing app-bg isolate min-h-screen overflow-clip text-slate-200">
      <PreloadPiano />
      <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="border-b border-slate-800/70 py-2.5 sm:py-4">
          <SiteNav active={audience === "schools" ? "/schools" : "/"} themeIntro={audience === "players"} />
        </div>

        {/* Hero: the Practice plan */}
        <section className="relative isolate grid grid-cols-[minmax(0,1fr)] items-center gap-12 pb-12 pt-6 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:py-20">
          <Glow spots={[
            { tone: "sky", at: { right: "-6rem", top: "-8rem" }, size: "46rem", strength: 0.26 },
            { tone: "violet", at: { left: "-14rem", top: "-4rem" }, size: "34rem", strength: 0.16 },
            { tone: "teal", at: { right: "8rem", bottom: "-12rem" }, size: "26rem", strength: 0.14 },
          ]} />
          <div className="landing-rise flex flex-col items-start">
            <AudienceSwitch current={audience} />
            <Eyebrow big>{c.eyebrow}</Eyebrow>
            <h1 className="text-5xl max-[22.5rem]:text-[2.6rem] leading-none tracking-tight text-slate-50 sm:text-7xl" style={DISPLAY}>{c.title}</h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-slate-300">{c.lead}</p>
            <PlanButtons />
            {!payments && <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-400/10 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-sky-300">
              <span className="size-1.5 rounded-full bg-sky-300" /> Open beta
            </span>}
            <p className={`${payments ? "mt-5" : "mt-2"} max-w-md text-sm text-slate-400`}>{c.heroNote(payments)}</p>
          </div>
          <div className="landing-rise relative" style={{ animationDelay: "120ms" }}>
            {audience === "schools" ? (
              <>
                <Photo name="teacherTablet" className="ls-photo aspect-4/3 rounded-3xl border border-slate-800 max-sm:[&_figcaption]:bottom-14" sizes="(min-width: 1024px) 50vw, 100vw" priority />
                <div className="relative -mt-12 ml-auto w-[92%] sm:-mt-40 sm:-mr-4 sm:w-[64%]"><PlanDayCard /></div>
              </>
            ) : (
              <PlanDayCard />
            )}
          </div>
        </section>

        {/* What you get: the three pillars of the offer as short lists, then the plan's three steps in one row */}
        <section id="offer" aria-labelledby="offer-h" className="scroll-mt-6 sect-rule py-12 sm:py-16">
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow>Practice plan<BetaBadge /></Eyebrow>
            <H2 id="offer-h">{c.offerTitle}</H2>
          </div>
          <ul className={`mt-10 grid gap-4 ${PILLARS[audience].length === 2 ? "mx-auto max-w-4xl lg:grid-cols-2" : "lg:grid-cols-3"}`}>
            {PILLARS[audience].map((x) => (
              <li key={x.title} className="ls-card flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/50 p-5 sm:p-6">
                <span className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-500/15 text-sky-300"><Icon name={x.icon} size={20} /></span>
                  <h3 className="text-xl leading-tight text-slate-50" style={DISPLAY}>{x.title}</h3>
                </span>
                <ul className="flex flex-col gap-2 text-sm text-slate-300">
                  {x.points.map((p) => <Check key={p} tone="text-sky-300">{p}</Check>)}
                </ul>
              </li>
            ))}
          </ul>
          <h3 className="mt-10 text-center text-xs font-semibold uppercase tracking-widest text-slate-500">How it works</h3>
          <ol className="mx-auto mt-4 flex max-w-4xl flex-col gap-3 sm:flex-row sm:justify-center sm:gap-8">
            {STEPS[audience].map((s, i) => (
              <li key={s} className="flex items-center gap-3 text-slate-100">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sky-500/15 text-xs font-semibold text-sky-300">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <div className="flex justify-center"><PlanButtons /></div>
        </section>

        {/* The quick tour for this page's reader */}
        <section id="tour" aria-labelledby="tour-h" className="scroll-mt-6 sect-rule py-12 sm:py-16">
          <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
            <div>
              <Eyebrow tone="text-violet-300">Quick tour</Eyebrow>
              <H2 id="tour-h">{c.videoTitle}</H2>
              <p className="mt-4 max-w-lg text-slate-300">{c.videoText}</p>
            </div>
            <TourCard video={c.video} />
          </div>
        </section>

        {/* Notes, the second tool. NOTES-HIDDEN */}
        {SHOW_NOTES && <section id="notes" aria-labelledby="notes-h" className="scroll-mt-6 sect-rule py-12 sm:py-16">
          <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
            <div className="order-2 lg:order-1">
              <LessonNoteMock startOn="imp" />
            </div>
            <div className="order-1 lg:order-2">
              <Eyebrow tone="text-teal-300">Notes<BetaBadge /></Eyebrow>
              <H2 id="notes-h">{c.notesTitle}</H2>
              <ul className="mt-6 flex flex-col gap-2 text-sm text-slate-300">
                {c.notesPoints.map((p) => <Check key={p} tone="text-teal-300">{p}</Check>)}
              </ul>
              <Link href="/teachers/studio?notes=1" className={`${SECONDARY} mt-8`}>
                <Icon name="file-text" size={16} /> Open Notes
              </Link>
            </div>
          </div>
        </section>}

        {/* Other teaching resources, in one strip */}
        <section id="resources" aria-labelledby="resources-h" className="scroll-mt-6 sect-rule py-12 sm:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <Eyebrow tone="text-amber-300">Other teaching resources</Eyebrow>
              <H2 id="resources-h">The rest is <span className="ls-accent italic text-amber-300">in Practice.</span></H2>
            </div>
            <Link href="/practice" className={SECONDARY}><Icon name="grid-3x3" size={16} /> Open Practice</Link>
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {RESOURCES.map((r) => (
              <li key={r.href}>
                <Link href={r.href} className="ls-card flex h-full items-center gap-3 metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-3 transition hover:border-slate-600">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-500/15 text-amber-300"><Icon name={r.icon} size={16} /></span>
                  <span className="text-sm text-slate-100">{r.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <Pricing audience={audience} plans={plans} payments={payments} />

        {ending}

        <SiteFooter />
      </div>
    </div>
  );
}

/**
 * What a solo musician pays and what a teacher or a school pays, with the money-back guarantee. The prices are the rows
 * of the plans table, the ones /admin/dev/kickstarter/teachers and /admin/dev/costs list (`plans`; null when it can't be read, and
 * then the card says so and shows no number). The early price is from lib/studentOffer.ts, the founding partner's from
 * lib/foundingOffer.ts, the guarantee from features/account/pricing.ts.
 */
/** "$3 a month or $18 a year": both at the early price (`EARLY_OFFER`). */
const earlyBoth = (p: Plan) => `${dollars(earlyCents(p.monthCents))} a month or ${dollars(earlyCents(p.yearCents))} a year`;

function Pricing({ audience, plans, payments }: { audience: Audience; plans: Plan[] | null; payments: boolean }) {
  const p = PRICING.player;
  const solo = plans?.find((x) => x.id === DEFAULT_PLAN_ID) ?? null;
  const teaching = plans?.filter((x) => x.role === "teacher") ?? [];
  const first = solo ?? teaching[0];
  const trial = first ? trialLabel(first) : null;
  const MISSING = "The prices can't be shown right now. Load the page again in a moment.";
  const playerPoints = [
    "A new plan every day, and another the same day when you ask",
    "Every tool, lesson and drill",
    `Early price for the first ${FIRST_STUDENTS} people: ${FIRST_STUDENTS_LINE}, locked in`,
  ];
  const schoolPoints = [
    "Pay for the students you give a plan each month",
    "Students with no plan this month stay on your list for free",
    "Weekly practice plans and lesson notes",
    "Every tool and lesson, for you and your students",
    `Founding partners get a ${FOUNDING_TRIAL_DAYS}-day trial, then ${FOUNDING_OFFER}, locked in`,
  ];
  const schools = audience === "schools";
  return (
    <section id="pricing" aria-labelledby="pricing-h" className="scroll-mt-6 sect-rule py-12 sm:py-16">
      <div className="mx-auto max-w-2xl text-center">
        <Eyebrow tone="text-emerald-300">Pricing</Eyebrow>
        <H2 id="pricing-h">{schools ? <>Pay by student, <span className="ls-accent italic text-emerald-300">not by plan.</span></> : <>Pay by the month, <span className="ls-accent italic text-emerald-300">or by the year.</span></>}</H2>
        {!payments && <p className="mt-4 text-slate-300">Free while attunr is in beta. These are the prices from launch.</p>}
        <p className="mt-3 inline-flex flex-wrap items-center justify-center gap-2 text-sm text-slate-300">
          <DiscountBadge percent={EARLY_OFFER.percentOff} />
          <span>Early price for the first {EARLY_OFFER.students} students and the first {EARLY_OFFER.schools} schools: half price, monthly or yearly, locked in.</span>
        </p>
      </div>
      <div className="mx-auto mt-10 grid max-w-4xl gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="ls-card flex flex-col gap-5 rounded-3xl border border-emerald-400/30 bg-slate-900/60 p-6 sm:p-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">{schools ? "Teachers and music schools" : "Solo musicians"}</p>
            {schools ? (
              teaching.length > 0 && (
                <ul className="mt-3 flex flex-col divide-y divide-slate-800">
                  {teaching.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                      <span className="text-2xl text-slate-50" style={DISPLAY}>{t.name}</span>
                      <span className="text-sm text-slate-400">{studentsLabel(t)}</span>
                      <span className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 text-slate-200">
                        {pricedWithYou(t) ? "Price set with you" : <>{dollars(earlyCents(t.monthCents))} a month <s className="text-sm text-slate-500"><span className="sr-only">instead of </span>{dollars(t.monthCents)}</s></>}
                        <DiscountBadge percent={EARLY_OFFER.percentOff} />
                        {!pricedWithYou(t) && <span className="text-sm text-slate-400">or {dollars(earlyCents(t.yearCents))} a year</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )
            ) : (
              solo && (
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-slate-50" style={DISPLAY}>
                  <span className="text-5xl sm:text-6xl">{dollars(earlyCents(solo.monthCents))}</span>
                  <s className="text-2xl text-slate-500"><span className="sr-only">instead of </span>{dollars(solo.monthCents)}</s>
                  <span className="text-xl text-slate-300">a month</span>
                  <DiscountBadge percent={EARLY_OFFER.percentOff} size="lg" />
                </p>
              )
            )}
            <p className="mt-2 text-sm text-slate-400">
              {schools
                ? (teaching.length > 0 ? <>{trial && `${trial}. `}{solo && `Solo musicians pay ${earlyBoth(solo)}.`}</> : MISSING)
                : (solo ? <>Or {dollars(earlyCents(solo.yearCents))} a year, paid once.{trial && ` ${trial}.`}</> : MISSING)}
            </p>
          </div>
          <ul className="flex flex-col gap-2.5 text-sm text-slate-300">
            {(schools ? schoolPoints : playerPoints).map((t) => <Check key={t} tone="text-emerald-300">{t}</Check>)}
          </ul>
          <div className="mt-auto flex flex-wrap items-center gap-4">
            {schools
              ? <a href="#contact" className={PRIMARY}>Talk to us <Icon name="chevron-right" size={16} /></a>
              : <PlanLink className={PRIMARY} />}
            {schools && <Link href="/kickstarter" className="text-sm text-slate-400 underline decoration-slate-700 underline-offset-2 hover:text-slate-200 pointer-coarse:py-2">Founding partners</Link>}
            <Link href="/terms" className="text-sm text-slate-400 underline decoration-slate-700 underline-offset-2 hover:text-slate-200 pointer-coarse:py-2">Terms of use</Link>
          </div>
        </div>
        <div className="ls-card flex flex-col justify-center gap-4 rounded-3xl border border-slate-800 bg-slate-900/40 p-6 sm:p-8">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-300"><Icon name="check" size={24} /></span>
          <p className="text-2xl text-slate-50" style={DISPLAY}>{p.guaranteeDays}-day money-back guarantee</p>
          <ul className="flex flex-col gap-2.5 text-sm text-slate-300">
            <Check tone="text-emerald-300">Email us within {p.guaranteeDays} days of paying and the whole payment comes back</Check>
            <Check tone="text-emerald-300">No reason needed</Check>
            <Check tone="text-emerald-300">If attunr ever closes: 60 days&apos; notice, time to download your plans and notes, and the months left on your subscription back</Check>
          </ul>
          <p className="text-sm text-slate-400">A small business run by its founder on an Australian ABN.</p>
        </div>
      </div>
    </section>
  );
}

/** The music schools page's ending: talk to us. */
export function SchoolsEnding() {
  return (
    <section id="contact" aria-labelledby="contact-h" className="scroll-mt-6 sect-rule py-12 sm:py-16">
      <div className="ls-card rounded-3xl border border-slate-700/60 bg-slate-900/70 p-6 sm:p-8">
        <Founder id="contact-h" title="Bring attunr to your school" text={<>I&apos;m Pio, and I build attunr. Leave your email and I&apos;ll get in touch to set it up for your teachers and students. I&apos;m looking for founding partners: teachers and schools who use attunr early and say what gets built first. Your teachers can start a plan today, for free.</>}>
          <ContactForm source="schools" initialMessage={"Hi Pio, I run a music school and I'd like to talk about using attunr for our teachers and students. Could you get in touch?"} cta="Talk to us" done="Thanks. I'll email you to talk about your school." note="I only use your email to reply. No newsletter." />
        </Founder>
      </div>
    </section>
  );
}

/** The solo musicians' page's ending: three of the guides at /learn to try with no account (the rest behind All guides), why attunr exists, then the plan again. */
export function PlayersEnding() {
  return (
    <>
      <section id="guides" aria-labelledby="guides-h" className="scroll-mt-6 sect-rule py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <Eyebrow tone="text-amber-300">Try it now</Eyebrow>
            <H2 id="guides-h">Sing an exercise <span className="ls-accent italic text-amber-300">right here.</span></H2>
            <p className="mt-4 text-slate-300">Start the mic and your voice is drawn over the note as you sing. No account needed.</p>
          </div>
          <Link href="/learn" className={SECONDARY}><Icon name="book-open" size={16} /> All guides</Link>
        </div>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ARTICLES.slice(0, 3).map((a) => <li key={a.slug}><ArticleCard article={a} heading="h3" /></li>)}
        </ul>
      </section>
      <section aria-labelledby="story-h" className="sect-rule py-12 sm:py-16">
        <div className="mx-auto max-w-3xl">
          <Eyebrow tone="text-amber-300">Why I built attunr</Eyebrow>
          <H2 id="story-h">I was stuck, so I built the practice app I needed.</H2>
          <blockquote className="mt-6 border-l-2 border-amber-400/60 pl-5 text-lg italic leading-relaxed text-slate-300" style={DISPLAY}>
            “I practiced and practiced and wasn&apos;t getting better. I kept running out of ideas for what to work on. What works for me is drills: repeating them until my hands know them, and understanding why they work. So I built attunr, and a plan that brings me new ones every day. <Mark tone="var(--color-amber-400)">It&apos;s not a game. It&apos;s practice.</Mark>”
          </blockquote>
          <p className="mt-3 pl-5 text-sm text-slate-400"><b className="text-slate-200">Pio</b>, founder of attunr</p>
        </div>
      </section>
      <section className="pb-16 pt-4 text-center sm:pb-24">
        <p className="mx-auto max-w-2xl text-4xl leading-tight text-slate-50 sm:text-5xl" style={DISPLAY}>
          Ten minutes a day, <span className="ls-accent italic text-sky-300">planned for you.</span>
        </p>
        <div className="flex justify-center"><PlanButtons /></div>
      </section>
    </>
  );
}
