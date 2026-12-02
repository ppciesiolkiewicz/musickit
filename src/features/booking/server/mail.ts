import { emailPage, row } from "@/features/account/emailHtml";
import { dollars } from "@/features/account/plans";
import { contactTo } from "@/features/contact/contact";
import type { BookingView } from "../model/types";
import { MAIL_WORDS as W } from "../model/words";
import { BOOKING_LINK_TTL } from "./book";

/**
 * The emails a booking sends, through `sendMail` (`features/account/server/mail.ts`): a plain-text part and an HTML part
 * in the look every attunr email shares (`emailHtml.ts`, which escapes every line). Times name their zone in words.
 */

type Env = Record<string, string | undefined>;
export type MailBody = { from: string; to: string[]; subject: string; text: string; html: string; reply_to?: string };

const from = (env: Env) => env.AUTH_FROM_EMAIL?.trim() || env.CONTACT_FROM_EMAIL?.trim() || "attunr <hello@attunr.app>";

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

function payLine(b: BookingView, to: "student" | "teacher"): string {
  if (b.pay === "here") return W.pay.paidHere(dollars(b.priceCents));
  if (b.priceCents === 0) return W.pay.free;
  return to === "student" ? W.pay.studentPays(b.teacherName, dollars(b.priceCents)) : W.pay.teacherPaid(b.studentName, dollars(b.priceCents));
}

const LINK_DAYS = BOOKING_LINK_TTL / 86_400_000;

/**
 * To the student: the teacher, the lesson, the time in `zone` (the browser's), the payment, the link to their bookings
 * and how to cancel. `signIn`: the link is the one-time sign-in link of a new account; else it is `/login?next=/bookings`.
 */
export function bookedStudentEmail(b: BookingView, to: string, zone: string, link: string, env: Env, signIn = false): MailBody {
  const time = lessonTime(b.start, zone);
  const lines = [W.student.lead(b.teacherName), W.lesson(b.offerName, b.minutes), W.when(time), payLine(b, "student")];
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
        row.text(W.lesson(b.offerName, b.minutes), 4),
        row.text(W.when(time), 4),
        row.text(payLine(b, "student")),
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

/** To the teacher: who booked (name and email, and replies go to them), the lesson, the time in `zone` (the teacher's), the payment, the note and `/booking`. */
export function bookedTeacherEmail(b: BookingView, to: string, zone: string, link: string, env: Env): MailBody {
  const time = lessonTime(b.start, zone);
  const lead = W.teacher.lead(b.studentName, b.studentEmail);
  const note = b.note ? [W.teacher.note(b.note)] : [];
  const subject = W.teacher.subject(b.studentName, b.offerName);
  return {
    from: from(env),
    to: [to],
    reply_to: b.studentEmail,
    subject,
    text: `${W.teacher.hi(b.teacherName)}\n\n${lead}\n\n${[W.lesson(b.offerName, b.minutes), W.when(time), payLine(b, "teacher"), ...note].join("\n")}\n\n${W.teacher.see}\n\n${link}\n\n${W.teacher.reply(b.studentName)}\n\n${W.teacher.footer}\n`,
    html: emailPage({
      title: subject,
      preheader: `${b.offerName}, ${time}`,
      origin: new URL(link).origin,
      rows: [
        row.heading(W.teacher.hi(b.teacherName)),
        row.text(lead, 12),
        row.text(W.lesson(b.offerName, b.minutes), 4),
        row.text(W.when(time), 4),
        row.text(payLine(b, "teacher"), note.length ? 12 : 28),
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
