import { emailPage, row } from "@/features/account/emailHtml";

/**
 * The free class invite (/admin/admin/class-invites): a free music class, booked through our Calendly page. The admin
 * edits the words on the page (`ClassText`); the greeting, the booking button and the link are added here. An account
 * with a subscription gets the `paying` closing line (cancel and refund on request), everyone else the `other` one.
 * Pure: the page shows the same email it sends.
 */

/** The server setting that holds the booking page. */
export const BOOKING_URL_SETTING = "CALENDLY_CLASS_BOOKING_URL";

/** The booking page from the settings, when it is an https address; else null. */
export function bookingUrl(env: Record<string, string | undefined>): string | null {
  const raw = env[BOOKING_URL_SETTING]?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** A subscription Stripe may still charge: these accounts get the `paying` closing line. */
export const PAYING = ["trialing", "active", "past_due", "unpaid"];

export const isPaying = (subscriptionStatus: string | null): boolean => !!subscriptionStatus && PAYING.includes(subscriptionStatus);

/** The words the admin edits. `message` is paragraphs split by a blank line. */
export interface ClassText {
  subject: string;
  message: string;
  /** The last line for an account with a subscription. */
  paying: string;
  /** The last line for everyone else. */
  other: string;
}

export const DEFAULT_CLASS_TEXT: ClassText = {
  subject: "A free music class, from attunr",
  message: "attunr is in early beta, and I want to make sure everything goes smoothly for you.\n\nSo I'd like to give you a free music class. Pick a time that suits you on the booking page.",
  paying: "If attunr isn't right for you, reply to this email. I'll cancel your subscription and refund what you paid.",
  other: "Questions about the class or the app? Reply to this email.",
};

/** How long each part may be. */
export const CLASS_TEXT_MAX: Record<keyof ClassText, number> = { subject: 120, message: 3000, paying: 500, other: 500 };

/** The words from a request, trimmed, or the reason they can't be sent. */
export function cleanClassText(input: unknown): { ok: true; text: ClassText } | { ok: false; error: string } {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const text = {} as ClassText;
  const label: Record<keyof ClassText, string> = { subject: "Subject", message: "Message", paying: "Last line for subscribers", other: "Last line for everyone else" };
  for (const k of Object.keys(CLASS_TEXT_MAX) as (keyof ClassText)[]) {
    const v = typeof o[k] === "string" ? (o[k] as string).replace(/\r\n/g, "\n").trim() : "";
    if (!v && k !== "other" && k !== "paying") return { ok: false, error: `${label[k]} is empty. Write it before you send.` };
    if (v.length > CLASS_TEXT_MAX[k]) return { ok: false, error: `${label[k]} is too long: keep it under ${CLASS_TEXT_MAX[k]} characters.` };
    text[k] = v;
  }
  return { ok: true, text };
}

const paragraphs = (s: string) => s.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

export const BUTTON = "Book your class";
const LINK_LEAD = `If ${BUTTON} doesn't work, copy this link into your browser:`;
const FOOTER = "You got this email because you have an attunr account.";

/** The email for one account: subject, plain text and HTML. `origin` is where the logo is. */
export function classInviteEmail(who: { name: string; subscriptionStatus: string | null }, words: ClassText, booking: string, origin: string): { subject: string; text: string; html: string } {
  const hi = who.name.trim() ? `Hi ${who.name.trim()},` : "Hi,";
  const body = paragraphs(words.message);
  const last = isPaying(who.subscriptionStatus) ? words.paying : words.other;
  return {
    subject: words.subject,
    text: [hi, ...body, booking, ...(last ? [last] : [])].join("\n\n") + "\n",
    html: emailPage({
      title: words.subject,
      preheader: body[0] ?? words.subject,
      origin,
      rows: [
        row.heading(hi),
        ...body.map((p, i) => row.text(p, i === body.length - 1 ? 28 : 16)),
        row.button(BUTTON, booking),
        ...(last ? [row.text(last)] : []),
        row.link(LINK_LEAD, booking),
      ],
      footer: FOOTER,
    }),
  };
}
