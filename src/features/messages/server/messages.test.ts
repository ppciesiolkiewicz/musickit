import { test } from "node:test";
import assert from "node:assert/strict";
import { replyEmail } from "./mail";
import { SITE_URL } from "@/lib/site";
import { memoryMessagesRepo } from "./repo.memory";
import { addContactMessage, adminReply, markRead, postMessage, setStatus, userThread, userThreads, type Mail, type Mailer } from "./messages";

const t = (min: number) => new Date(Date.UTC(2026, 10, 18, 12, min));
const jo = { id: "u1", email: "jo@example.com", name: "Jo" };
const al = { id: "u2", email: "al@example.com", name: "Al" };

function setup() {
  const repo = memoryMessagesRepo();
  const sent: Mail[] = [];
  const mailer: Mailer = async (m) => void sent.push(m);
  return { repo, sent, mailer };
}

test("a first message starts a thread and emails us; newThread starts another", async () => {
  const { repo, sent, mailer } = setup();
  const a = await postMessage(repo, mailer, jo, { body: "This step is unclear", context: { path: "/plan", selection: "Play it" } }, t(0), {});
  assert.ok(a.ok);
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /This step is unclear/);
  assert.match(sent[0].text, /\/plan/);
  assert.match(sent[0].text, new RegExp(`/admin/admin/messages\\?thread=${a.threadId}`));
  assert.equal(sent[0].reply_to, "jo@example.com");
  const b = await postMessage(repo, mailer, jo, { body: "Another thing", newThread: true }, t(1), {});
  assert.ok(b.ok);
  assert.notEqual(b.threadId, a.threadId);
  assert.equal((await userThreads(repo, jo.id)).threads.length, 2);
});

test("without a threadId a message goes into the newest thread", async () => {
  const { repo, mailer } = setup();
  const a = await postMessage(repo, mailer, jo, { body: "one" }, t(0), {});
  const b = await postMessage(repo, mailer, jo, { body: "two" }, t(1), {});
  assert.ok(a.ok && b.ok);
  assert.equal(b.threadId, a.threadId);
});

test("another user's thread is not found, for posting and reading", async () => {
  const { repo, mailer } = setup();
  const a = await postMessage(repo, mailer, jo, { body: "mine" }, t(0), {});
  assert.ok(a.ok);
  const r = await postMessage(repo, mailer, al, { body: "sneak", threadId: a.threadId }, t(1), {});
  assert.deepEqual(r, { ok: false, status: 404, error: "That conversation wasn't found." });
  assert.equal((await repo.messagesOf(a.threadId)).length, 1);
  assert.equal(await userThread(repo, al.id, a.threadId), null);
  assert.equal(await markRead(repo, al.id, a.threadId, t(2)), false);
});

test("writing in a closed thread reopens it", async () => {
  const { repo, mailer } = setup();
  const a = await postMessage(repo, mailer, jo, { body: "hi" }, t(0), {});
  assert.ok(a.ok);
  assert.equal(await setStatus(repo, a.threadId, "closed"), true);
  await postMessage(repo, mailer, jo, { body: "again", threadId: a.threadId }, t(1), {});
  assert.equal((await repo.thread(a.threadId))?.status, "open");
});

test("we are emailed for a user's first 3 messages in 10 minutes, then not until it quiets down", async () => {
  const { repo, sent, mailer } = setup();
  await postMessage(repo, mailer, jo, { body: "1" }, t(0), {});
  await postMessage(repo, mailer, jo, { body: "2 follow-up" }, t(1), {});
  await postMessage(repo, mailer, jo, { body: "3 follow-up" }, t(2), {});
  assert.equal(sent.length, 3);
  await postMessage(repo, mailer, jo, { body: "4" }, t(3), {});
  await postMessage(repo, mailer, jo, { body: "5" }, t(9), {});
  assert.equal(sent.length, 3);
  // at 12:13 only "4" and "5" are inside the last 10 minutes, so the 3rd one counts again
  await postMessage(repo, mailer, jo, { body: "6" }, t(13), {});
  assert.equal(sent.length, 4);
});

test("our replies don't count toward the user's 3", async () => {
  const { repo, sent, mailer } = setup();
  const a = await postMessage(repo, mailer, jo, { body: "1" }, t(0), {});
  assert.ok(a.ok);
  await adminReply(repo, mailer, a.threadId, "r1", t(1), {});
  await adminReply(repo, mailer, a.threadId, "r2", t(1), {});
  await postMessage(repo, mailer, jo, { body: "2" }, t(2), {});
  await postMessage(repo, mailer, jo, { body: "3" }, t(3), {});
  assert.equal(sent.length, 3);
});

test("a failing mailer still stores the message", async () => {
  const { repo } = setup();
  const r = await postMessage(repo, async () => { throw new Error("resend 500"); }, jo, { body: "hi" }, t(0), {});
  assert.ok(r.ok);
  assert.equal((await repo.messagesOf(r.threadId)).length, 1);
});

test("a bad body is refused", async () => {
  const { repo, mailer } = setup();
  const r = await postMessage(repo, mailer, jo, { body: "  " }, t(0), {});
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.status, 400);
});

test("our reply is unread for the user until they read it", async () => {
  const { repo, mailer } = setup();
  const a = await postMessage(repo, mailer, jo, { body: "hi" }, t(0), {});
  assert.ok(a.ok);
  assert.deepEqual(await adminReply(repo, mailer, a.threadId, "Fixed, thanks.", t(1), {}), { ok: true, emailed: false });
  let u = await userThreads(repo, jo.id);
  assert.equal(u.unread, 1);
  assert.equal(u.threads[0].unread, true);
  assert.equal(u.threads[0].preview, "Fixed, thanks.");
  const th = await userThread(repo, jo.id, a.threadId);
  assert.deepEqual(th?.messages.map((m) => [m.fromAdmin, m.body]), [[false, "hi"], [true, "Fixed, thanks."]]);
  assert.equal(await markRead(repo, jo.id, a.threadId, t(2)), true);
  u = await userThreads(repo, jo.id);
  assert.equal(u.unread, 0);
});

test("a contact message is its own thread, with no extra email; we can't reply to a visitor in the app", async () => {
  const { repo, sent, mailer } = setup();
  const id = await addContactMessage(repo, { email: "x@example.com", message: "Hello", source: "schools", at: t(0).getTime() }, null);
  const th = await repo.thread(id);
  assert.equal(th?.userId, null);
  assert.equal(th?.email, "x@example.com");
  assert.deepEqual((await repo.messagesOf(id))[0].context, { source: "schools", email: "x@example.com" });
  assert.equal(sent.length, 0);
  const r = await adminReply(repo, mailer, id, "hi", t(1), {});
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.status, 400);
});

test("a signed-in contact message starts a new thread of theirs", async () => {
  const { repo } = setup();
  await addContactMessage(repo, { email: "other@example.com", message: "Hi", source: "faq", at: t(0).getTime() }, jo.id);
  const u = await userThreads(repo, jo.id);
  assert.equal(u.threads.length, 1);
});

test("status must be open or closed", async () => {
  const { repo, mailer } = setup();
  const a = await postMessage(repo, mailer, jo, { body: "hi" }, t(0), {});
  assert.ok(a.ok);
  assert.equal(await setStatus(repo, a.threadId, "gone"), false);
  assert.equal(await setStatus(repo, "nope", "closed"), false);
});

test("new threads don't get round the limit: it counts across the user's threads", async () => {
  const { repo, sent, mailer } = setup();
  for (let i = 0; i < 5; i++) await postMessage(repo, mailer, jo, { body: String(i), newThread: true }, t(i), {});
  assert.equal(sent.length, 3);
  await postMessage(repo, mailer, al, { body: "other user" }, t(5), {});
  assert.equal(sent.length, 4);
});

test("our reply emails the user from no-reply, bcc our inbox, with a link to the thread and what they wrote", async () => {
  const repo = memoryMessagesRepo(new Map([[jo.id, { email: jo.email, name: jo.name }]]));
  const sent: Mail[] = [];
  const mailer: Mailer = async (m) => void sent.push(m);
  const a = await postMessage(repo, mailer, jo, { body: "Which mic do I use?" }, t(0), {});
  assert.ok(a.ok);
  assert.deepEqual(await adminReply(repo, mailer, a.threadId, "Either one works.", t(1), {}), { ok: true, emailed: true });
  const mail = sent[1];
  assert.deepEqual(mail.to, ["jo@example.com"]);
  assert.equal(mail.from, "attunr <noreply@attunr.app>");
  assert.deepEqual(mail.bcc, ["attunrapp@gmail.com"]);
  assert.equal(mail.reply_to, undefined);
  assert.equal(mail.subject, `Pio from attunr answered your message (ref: ${a.threadId.replace(/-/g, "").slice(0, 5)})`);
  assert.deepEqual(mail.headers, { References: `<thread-${a.threadId}@attunr.app>` });
  assert.match(mail.text, /^Hi Jo,\n\nThanks for writing to us\.\n\nEither one works\./);
  const url = `${SITE_URL}/feedback?thread=${a.threadId}`;
  assert.ok(mail.text.includes(`Any questions? Answer in this conversation on attunr:\n${url}\n\nPio\nattunr`));
  assert.match(mail.text, /> Which mic do I use\?/);
  assert.match(mail.text, /Replies to this email don't reach us\. Use the link above to answer\.\n$/);
  const html = mail.html ?? "";
  assert.ok(html.includes(`href="${url}"`) && html.includes("Open the conversation"));
  assert.ok(html.includes("Which mic do I use?") && html.includes("Pio<br>attunr"));
  const listed = replyEmail({ email: "jo@example.com", name: "Jo" }, "Two ways:\n\n- Wired: its mic.\n- Bluetooth: the phone's.", null, "t1", {}).html;
  const lined = replyEmail({ email: "jo@example.com", name: "Jo" }, "Hi Jo,\n\nTwo ways:\nWired: its mic.\nBluetooth: the phone's.", null, "t1", {});
  assert.match(lined.text, /^Hi Jo,\n\nThanks for writing to us\.\n\nTwo ways:/);
  assert.ok(lined.html.includes(">Wired: its mic.</td>") && lined.html.includes(">Bluetooth: the phone's.</td>"));
  assert.ok(!lined.html.includes(">Hi Jo,<br>") && lined.html.split("Hi Jo,").length === 2);
  assert.ok(listed.includes("&bull;") && listed.includes(">Wired: its mic.<") && !listed.includes("- Wired"));
});

test("a failed reply email keeps the reply and says so", async () => {
  const repo = memoryMessagesRepo(new Map([[jo.id, { email: jo.email, name: jo.name }]]));
  const a = await postMessage(repo, async () => "sent", jo, { body: "hi" }, t(0), {});
  assert.ok(a.ok);
  const r = await adminReply(repo, async () => { throw new Error("resend 500"); }, a.threadId, "Fixed.", t(1), {});
  assert.deepEqual(r, { ok: true, emailed: false });
  assert.equal((await repo.messagesOf(a.threadId)).length, 2);
  assert.deepEqual(await adminReply(repo, async () => "off", a.threadId, "Again.", t(2), {}), { ok: true, emailed: false });
});
