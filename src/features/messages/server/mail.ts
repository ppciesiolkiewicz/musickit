import { contactTo } from "@/features/contact/contact";
import { emailPage, row } from "@/features/account/emailHtml";
import { SITE_URL } from "@/lib/site";
import type { MessageContext } from "../model/message";

type Env = Record<string, string | undefined>;

/** The email we get about a new message: who, the text, where it was sent from, and a link to answer it. */
export function messageEmail(account: { email: string; name: string }, body: string, context: MessageContext | null, threadId: string, env: Env) {
  const where = [
    context?.path && `Page: ${context.path}`,
    context?.title && `Title: ${context.title}`,
    context?.under?.length && `Under: ${context.under.join(" › ")}`,
    context?.ref && `About: ${context.ref}`,
    context?.selection && `Selected: "${context.selection}"`,
    context?.source && `From: ${context.source}`,
  ].filter(Boolean);
  return {
    from: env.CONTACT_FROM_EMAIL?.trim() || "attunr <noreply@attunr.app>",
    to: [contactTo(env)],
    reply_to: account.email,
    subject: `Message from ${account.name || account.email}`,
    text: `${account.name} <${account.email}>\n\n${body}\n\n${where.join("\n")}${where.length ? "\n\n" : ""}Answer it: ${SITE_URL}/admin/admin/messages?thread=${threadId}\n`,
  };
}

/** Where the user reads a thread and answers it: the Messages tab on /feedback, open on that thread. */
export const threadUrl = (threadId: string) => `${SITE_URL}/feedback?thread=${encodeURIComponent(threadId)}`;

/** The address our replies are sent from: a no-reply address, since the user answers in the app. */
export const replyFrom = (env: Env) => env.REPLY_FROM_EMAIL?.trim() || "attunr <noreply@attunr.app>";

/** A short reference to a conversation for the reply subject, so the player's mail program groups each conversation. */
export const threadRef = (threadId: string) => threadId.replace(/-/g, "").slice(0, 5);

/** The reply without a greeting line of its own ("Hi Rayshard,"): the email starts with one already. */
export const withoutGreeting = (reply: string) => reply.trim().replace(/^(hi|hello|hey|dear)\b[^\n]{0,40}[,.]?[ \t]*\n+/i, "").trim();

const MARK = /^([-*•]|\d+[.)])\s+/;

/**
 * The reply as the HTML shows it: paragraphs (a line on its own is one, with a small gap after it inside a block and a
 * big one at a blank line) and bulleted lists. A list is lines that all start with "- ", "* ", "•" or "1.", or the
 * lines after a line ending in a colon ("Here's what I'd suggest:"), in the same block or the next.
 */
export function replyBlocks(body: string): ({ kind: "text"; text: string; gap: number } | { kind: "list"; items: string[] })[] {
  const out: ({ kind: "text"; text: string; gap: number } | { kind: "list"; items: string[] })[] = [];
  let colon = false;
  for (const block of body.split(/\n\s*\n/)) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) continue;
    if (lines.every((l) => MARK.test(l)) || (colon && lines.length > 1)) {
      out.push({ kind: "list", items: lines.map((l) => l.replace(MARK, "")) });
      colon = false;
      continue;
    }
    const lead = lines.findIndex((l) => l.endsWith(":"));
    if (lead >= 0 && lead < lines.length - 2) {
      lines.slice(0, lead + 1).forEach((l) => out.push({ kind: "text", text: l, gap: 12 }));
      out.push({ kind: "list", items: lines.slice(lead + 1).map((l) => l.replace(MARK, "")) });
      colon = false;
      continue;
    }
    lines.forEach((l, i) => out.push({ kind: "text", text: l, gap: i < lines.length - 1 ? 12 : 24 }));
    colon = lines[lines.length - 1].endsWith(":");
  }
  return out;
}

/** Who signs our replies. */
export const SIGNED = "Pio";

/**
 * The email the user gets when we reply: our reply signed by `SIGNED`, a link to the thread in the app, and what they
 * wrote, as plain text and as HTML in the look every attunr email shares (`emailPage`). Sent from `replyFrom` with no Reply-To:
 * the user answers through the link, never by email. Our inbox (`contactTo`) gets a blind copy, so we keep what we
 * sent without showing its address.
 */
export function replyEmail(user: { email: string; name: string }, reply: string, theirs: string | null, threadId: string, env: Env) {
  const name = user.name.trim();
  const hi = name ? `Hi ${name},` : "Hi,";
  const url = threadUrl(threadId);
  const thanks = "Thanks for writing to us.";
  const ask = "Any questions? Answer in this conversation on attunr";
  const footer = "Replies to this email don't reach us. Use Open the conversation to answer.";
  const subject = `${SIGNED} from attunr answered your message (ref: ${threadRef(threadId)})`;
  const quoted = theirs ? `\n\nYour message:\n${theirs.split("\n").map((l) => `> ${l}`).join("\n")}` : "";

  const body = withoutGreeting(reply);
  const html = emailPage({
    title: subject,
    preheader: body.split("\n")[0].slice(0, 120),
    origin: SITE_URL,
    rows: [
      row.heading(hi),
      row.text(thanks, 24),
      ...replyBlocks(body).map((b) =>
        b.kind === "list" ? row.list(b.items, 24) : row.text(b.text, b.gap),
      ),
      row.text(`${ask}.`, 24),
      row.button("Open the conversation", url),
      row.text(`${SIGNED}\nattunr`),
      ...(theirs ? [row.quote("Your message", theirs)] : []),
      row.link("If Open the conversation doesn't work, copy this link into your browser:", url),
    ],
    footer,
  });

  return {
    from: replyFrom(env),
    to: [user.email],
    bcc: [contactTo(env)],
    subject,
    // one made-up parent per conversation: mail programs that thread by headers keep each conversation together
    headers: { References: `<thread-${threadId}@attunr.app>` },
    text: `${hi}\n\n${thanks}\n\n${body}\n\n${ask}:\n${url}\n\n${SIGNED}\nattunr${quoted}\n\nReplies to this email don't reach us. Use the link above to answer.\n`,
    html,
  };
}
