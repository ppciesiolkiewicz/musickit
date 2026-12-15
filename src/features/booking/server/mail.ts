import { emailPage, row } from "@/features/account/emailHtml";
import { dollars } from "@/features/account/plans";
import { contactTo } from "@/features/contact/contact";
import type { BookingView, PackNote } from "../model/types";
import { MAIL_WORDS as W } from "../model/words";
import { BOOKING_LINK_TTL } from "./book";

/**
 * The emails a booking sends, through `sendMail` (`features/account/server/mail.ts`): a plain-text part and an HTML part
 * in the look every attunr email shares (`emailHtml.ts`, which escapes every line). Times name their zone in words.
 */

type Env = Record<string, string | undefined>;
export type MailBody = { from: string; to: string[]; subject: string; text: string; html: string; reply_to?: string };

const from = (env: Env) => env.AUTH_FROM_EMAIL?.trim() || env.CONTACT_FROM_EMAIL?.trim() || "attunr <noreply@attunr.app>";

/** Where money and cancel emails go: BOOKING_ADMIN_EMAIL, else the contact form's address. */
export const adminAddress = (env: Env): string => env.BOOKING_ADMIN_EMAIL?.trim() || contactTo(env);

/** "Wednesday 9 December 2026, 3:00 pm (Australian Eastern Daylight Time)": the start in `zone`, with the zone's long name. */
export function lessonTime(iso: string, zone: string): string {
  const at = new Date(iso);
  const date = new Intl.DateTimeFormat("en-AU", { timeZone: zone, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(at);
  const clock = new Intl.DateTimeFormat("en-AU", { timeZone: zone, hour: "numeric", minute: "2-digit", hour12: true }).format(at).replace(/\s+/g, " ");
  const zoneName = new Intl.DateTimeFormat("en-AU", { timeZone: zone, timeZoneName: "long" }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? zone;
  return W.time(date, clock, zoneName);
}

function payLine(b: BookingView, to: "student" | "teacher", pack: PackNote | null = null): string {
  if (b.package && pack) {
    // a lesson from lessons left: the package was paid for (or is paid) when it was bought
    const P = W.package;
    if (!pack.bought) return to === "student" ? P.part.student : P.part.teacher(b.studentName);
    if (b.priceCents === 0) return P.pay.free;
    if (b.pay === "here") return P.pay.paidHere(dollars(b.priceCents));
    return to === "student" ? P.pay.studentPays(b.teacherName, dollars(b.priceCents)) : P.pay.teacherPaid(b.studentName, dollars(b.priceCents));
  }
  if (b.priceCents === 0) return W.pay.free;
  if (b.pay === "here") return W.pay.paidHere(dollars(b.priceCents));
  return to === "student" ? W.pay.studentPays(b.teacherName, dollars(b.priceCents)) : W.pay.teacherPaid(b.studentName, dollars(b.priceCents));
}

const LINK_DAYS = BOOKING_LINK_TTL / 86_400_000;

/** The lesson lines: which lesson, and for a lesson of a package which one it is and how many are left. */
function lessonLines(b: BookingView, pack: PackNote | null): string[] {
  const lines = [W.lesson(b.offerName, b.minutes)];
  if (b.package && b.package.lesson > 0) lines.push(W.package.lesson(b.package.name, b.package.lesson, b.package.of));
  if (b.package && pack) lines.push(W.package.left(pack.left, b.package.of));
  return lines;
}

/**
 * To the student: the teacher, the lesson, the time in `zone` (the browser's), the payment, the link to their bookings
 * and how to cancel. `signIn`: the link is the one-time sign-in link of a new account; else it is `/login?next=/bookings`.
 */
export function bookedStudentEmail(b: BookingView, to: string, zone: string, link: string, env: Env, signIn = false, pack: PackNote | null = null): MailBody {
  const time = lessonTime(b.start, zone);
  const facts = lessonLines(b, pack);
  const pay = payLine(b, "student", pack);
  const lines = [W.student.lead(b.teacherName), ...facts, W.when(time), pay];
  const how = signIn ? W.signIn : W.logIn;
  const life = signIn ? [W.signIn.life(LINK_DAYS)] : [];
  const subject = W.student.subject(b.teacherName);
  return {
    from: from(env),
    to: [to],
    subject,
    text: `${W.student.hi(b.studentName)}\n\n${lines.join("\n")}\n\n${how.lead}\n\n${link}\n\n${[...life, W.cancel].join("\n")}\n\n${W.student.footer}\n`,
    html: emailPage({
      title: subject,
      preheader: `${b.offerName}, ${time}`,
      origin: new URL(link).origin,
      rows: [
        row.heading(W.student.hi(b.studentName)),
        row.text(W.student.lead(b.teacherName), 12),
        ...facts.map((f) => row.text(f, 4)),
        row.text(W.when(time), 4),
        row.text(pay),
        row.text(how.lead, 20),
        row.button(how.button, link),
        ...life.map(row.small),
        row.small(W.cancel),
        row.link(W.copyLink(how.button), link),
      ],
      footer: W.student.footer,
    }),
  };
}

/** To the teacher: who booked (name and email, and replies go to them), the lesson (and its package, with the lessons left), the time in `zone` (the teacher's), the payment, the note and `/booking`. */
export function bookedTeacherEmail(b: BookingView, to: string, zone: string, link: string, env: Env, pack: PackNote | null = null): MailBody {
  const time = lessonTime(b.start, zone);
  const facts = lessonLines(b, pack);
  const pay = payLine(b, "teacher", pack);
  const lead = W.teacher.lead(b.studentName, b.studentEmail);
  const note = b.note ? [W.teacher.note(b.note)] : [];
  const subject = W.teacher.subject(b.studentName, b.offerName);
  return {
    from: from(env),
    to: [to],
    reply_to: b.studentEmail,
    subject,
    text: `${W.teacher.hi(b.teacherName)}\n\n${lead}\n\n${[...facts, W.when(time), pay, ...note].join("\n")}\n\n${W.teacher.see}\n\n${link}\n\n${W.teacher.reply(b.studentName)}\n\n${W.teacher.footer}\n`,
    html: emailPage({
      title: subject,
      preheader: `${b.offerName}, ${time}`,
      origin: new URL(link).origin,
      rows: [
        row.heading(W.teacher.hi(b.teacherName)),
        row.text(lead, 12),
        ...facts.map((f) => row.text(f, 4)),
        row.text(W.when(time), 4),
        row.text(pay, note.length ? 12 : 28),
        ...note.map((n) => row.text(n)),
        row.text(W.teacher.see, 20),
        row.button(W.teacher.button, link),
        row.small(W.teacher.reply(b.studentName)),
        row.link(W.copyLink(W.teacher.button), link),
      ],
      footer: W.teacher.footer,
    }),
  };
}

/**
 * The cancelled email to one of the three people, at `address`, with the time in `zone` (the student's, or the teacher's
 * for the teacher and the admin). It says who cancelled, which lesson, the optional `line` (user text, escaped in the
 * HTML like every line), and, for a lesson paid through attunr, the refund: a full one for the student, owed for the
 * admin, no date promised. `base` is the site's address: the student's and the teacher's link go to their own bookings.
 */
export function cancelledEmail(b: BookingView, to: "student" | "teacher" | "admin", address: string, zone: string, env: Env, opts: { line: string; base: string }): MailBody {
  const C = W.cancelled;
  const by = b.cancelledBy === "teacher" ? "teacher" : "student";
  const time = lessonTime(b.start, zone);
  const price = dollars(b.priceCents);
  const owed = b.refund === "owed";
  const hi = to === "student" ? b.studentName : to === "teacher" ? b.teacherName : null;
  const lead = to === "student" ? C.lead.student[by](b.teacherName) : to === "teacher" ? (by === "student" ? C.lead.teacher.student(b.studentName, b.studentEmail) : C.lead.teacher.teacher(b.studentName)) : C.lead.admin[by](b.studentName, b.teacherName);
  const subject = to === "student" ? C.subject.student(b.teacherName) : to === "teacher" ? C.subject.teacher(b.studentName, b.offerName) : C.subject.admin(b.studentName, b.teacherName);
  const said = opts.line ? [C.line(by === "student" ? b.studentName : b.teacherName, opts.line)] : [];
  const refund = owed ? [to === "student" ? C.refund.student(price) : to === "teacher" ? C.refund.teacher(b.studentName, price) : C.refund.admin(b.studentName, price)] : b.package?.active && to !== "admin" ? [W.package.back] : [];
  const facts = [W.lesson(b.offerName, b.minutes), W.when(time)];
  const link = to === "student" ? { see: C.student.see, button: C.student.button, href: `${opts.base}/bookings` } : to === "teacher" ? { see: C.teacher.see, button: C.teacher.button, href: `${opts.base}/booking` } : null;
  const footer = to === "student" ? C.student.footer : to === "teacher" ? C.teacher.footer : C.admin.footer;
  return {
    from: from(env),
    to: [address],
    subject,
    ...(to === "teacher" ? { reply_to: b.studentEmail } : {}),
    text: `${hi ? `${C.hi(hi)}\n\n` : ""}${lead}\n\n${[...facts, ...said].join("\n")}\n\n${[...refund, C.free].join("\n")}\n${link ? `\n${link.see}\n\n${link.href}\n` : ""}\n${footer}\n`,
    html: emailPage({
      title: subject,
      preheader: `${b.offerName}, ${time}`,
      origin: opts.base,
      rows: [
        ...(hi ? [row.heading(C.hi(hi))] : []),
        row.text(lead, 12),
        ...facts.map((f) => row.text(f, 4)),
        ...said.map((s, i) => row.text(s, i === 0 ? 12 : 4)),
        ...refund.map((r) => row.text(r, 12)),
        row.text(C.free, link ? 20 : 4),
        ...(link ? [row.button(link.button, link.href), row.link(W.copyLink(link.button), link.href)] : []),
      ],
      footer,
    }),
  };
}

/**
 * To the admin when a lesson is paid through attunr: who paid what to whom, the lesson, the time in `zone` (the
 * teacher's) and the Stripe payment id. Paying the teacher is by hand.
 */
export function paidAdminEmail(b: BookingView, address: string, env: Env, extra: { teacherEmail: string; paymentId: string | null; zone: string; base: string }): MailBody {
  const P = W.paidAdmin;
  const time = lessonTime(b.start, extra.zone);
  const subject = P.subject(b.studentName, b.teacherName);
  const lead = b.package ? P.packageLead(b.studentName, b.studentEmail, dollars(b.priceCents), b.package.name, b.teacherName, extra.teacherEmail) : P.lead(b.studentName, b.studentEmail, dollars(b.priceCents), b.teacherName, extra.teacherEmail);
  const facts = [W.lesson(b.offerName, b.minutes), W.when(time), ...(extra.paymentId ? [P.payment(extra.paymentId)] : [])];
  return {
    from: from(env),
    to: [address],
    subject,
    text: `${lead}\n\n${facts.join("\n")}\n\n${P.teacherOwed}\n\n${W.cancelled.admin.footer}\n`,
    html: emailPage({
      title: subject,
      preheader: lead,
      origin: extra.base,
      rows: [row.text(lead, 12), ...facts.map((f) => row.text(f, 4)), row.text(P.teacherOwed, 12)],
      footer: W.cancelled.admin.footer,
    }),
  };
}

/**
 * Money came for a lesson that can't be booked (the hold ended and the time went to someone else, or it was cancelled
 * before the payment landed): to the student (a full refund, no date promised) or to the admin (a refund owed, with
 * the Stripe payment id). `base` is the site's address.
 */
export function latePaymentEmail(b: BookingView, to: "student" | "admin", address: string, zone: string, env: Env, base: string, extra: { paymentId?: string | null } = {}): MailBody {
  const L = W.late;
  const C = W.cancelled;
  const price = dollars(b.priceCents);
  const time = lessonTime(b.start, zone);
  const subject = to === "student" ? L.subject.student(b.teacherName) : L.subject.admin(b.studentName);
  const pkg = b.package;
  const lead = pkg
    ? (to === "student" ? L.packageLead.student(pkg.name, b.teacherName) : L.packageLead.admin(b.studentName, b.studentEmail, pkg.name, b.teacherName))
    : to === "student" ? L.lead.student(b.teacherName) : L.lead.admin(b.studentName, b.studentEmail, b.teacherName);
  const refund = to === "student" ? C.refund.student(price) : C.refund.admin(b.studentName, price);
  const facts = [W.lesson(b.offerName, b.minutes), W.when(time), ...(to === "admin" && extra.paymentId ? [W.paidAdmin.payment(extra.paymentId)] : [])];
  const after = to === "student" ? [L.again] : [];
  const footer = to === "student" ? C.student.footer : C.admin.footer;
  return {
    from: from(env),
    to: [address],
    subject,
    text: `${to === "student" ? `${C.hi(b.studentName)}\n\n` : ""}${lead}\n\n${facts.join("\n")}\n\n${[refund, ...after].join("\n")}\n\n${footer}\n`,
    html: emailPage({
      title: subject,
      preheader: lead,
      origin: base,
      rows: [
        ...(to === "student" ? [row.heading(C.hi(b.studentName))] : []),
        row.text(lead, 12),
        ...facts.map((f) => row.text(f, 4)),
        row.text(refund, 12),
        ...after.map((a) => row.text(a)),
      ],
      footer,
    }),
  };
}

/** To the admin: a Stripe payment that doesn't match its booking (amount, currency, or which booking). Nothing was booked. */
export function paymentProblemEmail(p: { sessionId: string; bookingId: string; paymentId: string | null; reason: string; base: string }, address: string, env: Env): MailBody {
  const P = W.problem;
  const lines = [P.session(p.sessionId), ...(p.paymentId ? [P.payment(p.paymentId)] : []), P.booking(p.bookingId), P.reason(p.reason)];
  const subject = P.subject(p.sessionId);
  return {
    from: from(env),
    to: [address],
    subject,
    text: `${P.lead}\n\n${lines.join("\n")}\n\n${W.cancelled.admin.footer}\n`,
    html: emailPage({ title: subject, preheader: P.lead, origin: p.base, rows: [row.text(P.lead, 12), ...lines.map((l) => row.text(l, 4))], footer: W.cancelled.admin.footer }),
  };
}
