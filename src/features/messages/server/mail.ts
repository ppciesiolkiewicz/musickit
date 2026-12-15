import { contactTo } from "@/features/contact/contact";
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
    from: env.CONTACT_FROM_EMAIL?.trim() || "attunr <hello@attunr.app>",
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

/**
 * The email the user gets when we reply: our reply, a link to the thread in the app, and what they wrote. Sent from
 * `replyFrom` with no Reply-To: the user answers through the link, never by email. Our inbox (`contactTo`) gets a
 * blind copy, so we keep what we sent without showing its address.
 */
export function replyEmail(user: { email: string; name: string }, reply: string, theirs: string | null, threadId: string, env: Env) {
  const quoted = theirs ? `\n\nYour message:\n${theirs.split("\n").map((l) => `> ${l}`).join("\n")}` : "";
  return {
    from: replyFrom(env),
    to: [user.email],
    bcc: [contactTo(env)],
    subject: "Reply from attunr",
    text: `${user.name.trim() ? `Hi ${user.name.trim()},` : "Hi,"}\n\n${reply}\n\nAnswer here: ${threadUrl(threadId)}\nReplies to this email aren't read. Answer through the link.${quoted}\n`,
  };
}
