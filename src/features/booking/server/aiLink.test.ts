import assert from "node:assert/strict";
import { test } from "node:test";
import type { Account } from "@/features/account/model";
import type { Plan } from "@/features/account/plans";
import { hashToken, startSession, toAccount, type AuthDeps } from "@/features/account/server/auth";
import { memoryRepo } from "@/features/account/server/repo.memory";
import { cleanAvailability, defaultAvailability, type Availability } from "../model/availability";
import { MAX_OPS } from "../model/changes";
import { AI_BODY_MAX, AI_LINK_TTL, AI_TRIES, newAiLink, previewByToken, readByToken, saveByToken, savePasted } from "./aiLink";
import { aiGetRoute, aiLinkRoute, aiPostRoute, pasteRoute, type BookingHttpDeps } from "./http";
import type { BookingRow, PageRow } from "./repo";
import { memoryBookingRepo } from "./repo.memory";
import { undoAiChange } from "./setup";

const NOW = new Date("2026-12-02T00:00:00.000Z"); // Wednesday 11:00 in Sydney
const MIN = 60_000;
const plan = (id: string, role: "teacher" | "student"): Plan => ({ id, name: id, role, monthCents: 0, yearCents: 0, trialDays: 0, students: role === "teacher" ? 5 : null, extraStudents: 0, autoplansPerMonth: 0, batch: false, enabled: true, sort: 1 });
const HOURS: Availability = { ...defaultAvailability("Australia/Sydney"), weekly: { ...defaultAvailability("x").weekly, wed: [{ from: "15:00", to: "19:00" }] }, notice: 12 };
/** "Available for the next 2 weeks on Wednesday 3pm to 7pm", as an agent sends it. */
const TWO_WEDS = { changes: [{ op: "add_hours", date: "2026-12-09", from: "15:00", to: "19:00" }, { op: "add_hours", date: "2026-12-16", from: "15:00", to: "19:00" }] };
const OFF = { changes: [{ op: "add_days_off", from: "2026-12-17", to: "2026-12-20" }] };

async function setup() {
  const store = memoryRepo([plan("teacher-x", "teacher"), plan("solo", "student")]);
  let n = 0;
  const auth: AuthDeps = { repo: store.repo, now: () => NOW, token: () => `token-${String(++n).padStart(40, "0")}`, code: () => "100000" };
  const h: BookingHttpDeps = { auth, repo: memoryBookingRepo(), env: { NODE_ENV: "test" }, newId: () => `id${++n}`, photos: null, sendMail: async () => "off" };
  async function teacher(email: string, page = true): Promise<{ account: Account; cookie: string }> {
    const made = await store.repo.createUser({ email, name: email.split("@")[0], role: "student" }, NOW);
    assert.ok(made);
    const row = await store.repo.setUserPlan(made.id, "teacher-x", "year", "teacher", NOW);
    assert.ok(row);
    const account = toAccount(row, false, NOW);
    if (page) {
      const p: PageRow = { teacherId: account.id, handle: email.split("@")[0], enabled: false, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [], availability: HOURS, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW };
      assert.equal(await h.repo.createPage(p), "ok");
    }
    const s = await startSession(auth, row, null, null, false);
    return { account, cookie: `mk_session=${s.sessionToken}` };
  }
  return { h, store, teacher };
}

const hoursOf = async (h: BookingHttpDeps, id: string) => (await h.repo.pageOf(id))?.availability;

test("a link is read five times and saves once; the second save is gone", async () => {
  const { h, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  const { token, expiresAt } = await newAiLink(h, tess, NOW);
  assert.equal(expiresAt.getTime(), NOW.getTime() + AI_LINK_TTL);
  assert.equal(AI_LINK_TTL, 20 * MIN);
  for (let i = 0; i < 5; i++) {
    const r = await readByToken(h, token, NOW);
    assert.ok(r);
    assert.deepEqual(r.availability, HOURS);
    assert.equal(r.today, "2026-12-02");
    assert.match(r.format, /add_hours_range/);
    assert.equal(r.calendar[0], "Wed 2026-12-02, Thu 2026-12-03, Fri 2026-12-04, Sat 2026-12-05, Sun 2026-12-06");
  }
  const saved = await saveByToken(h, token, TWO_WEDS, NOW);
  assert.ok(saved.ok);
  assert.match(saved.changed, /9 Dec 2026/);
  assert.equal(saved.outside, 0);
  assert.equal((await hoursOf(h, tess.id))?.extra.length, 2);
  const again = await saveByToken(h, token, OFF, NOW);
  assert.equal(again.ok, false);
  assert.equal(!again.ok && again.code, "gone");
  assert.equal(await readByToken(h, token, NOW), null, "a used link reads nothing");
  assert.deepEqual((await hoursOf(h, tess.id))?.off, []);
});

test("at 21 minutes the link is gone, for reading and for saving", async () => {
  const { h, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  const { token } = await newAiLink(h, tess, NOW);
  const later = new Date(NOW.getTime() + 21 * MIN);
  assert.equal(await readByToken(h, token, later), null);
  const r = await saveByToken(h, token, TWO_WEDS, later);
  assert.equal(!r.ok && r.code, "gone");
  assert.deepEqual(await hoursOf(h, tess.id), HOURS);
});

test("unknown, junk and wrongly typed tokens are gone, with no difference between them", async () => {
  const { h, teacher } = await setup();
  await teacher("tess@example.com");
  for (const t of [undefined, null, 42, {}, "", "short", "x".repeat(5000), "token-" + "9".repeat(40), "../../etc"]) {
    assert.equal(await readByToken(h, t, NOW), null);
    const r = await saveByToken(h, t, TWO_WEDS, NOW);
    assert.deepEqual(r, { ok: false, code: "gone", reason: (r as { reason: string }).reason });
  }
});

test("each bad body is bad-change with a reason, saves nothing, keeps the link, and the tenth kills it", async () => {
  const { h, store, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  const { token } = await newAiLink(h, tess, NOW);
  const bad: unknown[] = [
    "not json",
    { change: [] },
    { changes: [] },
    { changes: Array.from({ length: MAX_OPS + 1 }, () => TWO_WEDS.changes[0]) },
    { changes: [{ op: "delete_everything" }] },
    { changes: [{ op: "add_hours", date: "2026-02-30", from: "15:00", to: "19:00" }] },
    { changes: [{ op: "add_hours", date: "2026-12-09", from: "19:00", to: "15:00" }] },
    { changes: [{ op: "set_weekly", day: "funday", ranges: [] }] },
    // whole or nothing: one good op and one bad saves neither
    { changes: [TWO_WEDS.changes[0], { op: "add_days_off", from: "2026-12-20", to: "2026-12-01" }] },
  ];
  assert.equal(bad.length, AI_TRIES - 1);
  for (const [i, body] of bad.entries()) {
    const r = await saveByToken(h, token, body, NOW);
    assert.equal(r.ok, false, `body ${i}`);
    if (!r.ok) {
      assert.equal(r.code, "bad-change", `body ${i}`);
      assert.ok(r.reason.length > 10);
    }
    assert.deepEqual(await hoursOf(h, tess.id), HOURS, `nothing saved after body ${i}`);
    assert.ok(await readByToken(h, token, NOW), `the link still works after body ${i}`);
  }
  const row = store.tokens.find((t) => t.tokenHash === hashToken(token));
  assert.equal(row?.tries, AI_TRIES - 1);
  // more hours in a day than an availability can hold is a bad change too
  const tooBig = { changes: [{ op: "set_weekly", day: "mon", ranges: Array.from({ length: 7 }, (_, i) => ({ from: `${String(8 + i).padStart(2, "0")}:00`, to: `${String(8 + i).padStart(2, "0")}:30` })) }] };
  const tenth = await saveByToken(h, token, tooBig, NOW);
  assert.equal(!tenth.ok && tenth.code, "too-many-tries");
  assert.equal(await readByToken(h, token, NOW), null, "the tenth bad try kills the link");
  const after = await saveByToken(h, token, TWO_WEDS, NOW);
  assert.equal(!after.ok && after.code, "gone");
  assert.deepEqual(await hoursOf(h, tess.id), HOURS);
});

test("a new link ends the teacher's earlier unused one, and no other teacher's", async () => {
  const { h, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  const { account: bo } = await teacher("bo@example.com");
  const first = await newAiLink(h, tess, NOW);
  const bos = await newAiLink(h, bo, NOW);
  const second = await newAiLink(h, tess, NOW);
  assert.notEqual(first.token, second.token);
  assert.equal(await readByToken(h, first.token, NOW), null);
  assert.ok(await readByToken(h, second.token, NOW));
  assert.ok(await readByToken(h, bos.token, NOW), "Bo's link still works");
});

test("teacher A's link reads and changes only A's hours", async () => {
  const { h, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  const { account: bo } = await teacher("bo@example.com");
  const boHours = cleanAvailability({ ...HOURS, zone: "Europe/London", notice: 48 })!;
  await h.repo.updateAvailability(bo.id, { availability: boHours, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW });
  const { token } = await newAiLink(h, tess, NOW);
  assert.equal((await readByToken(h, token, NOW))?.availability.zone, "Australia/Sydney");
  assert.ok((await saveByToken(h, token, OFF, NOW)).ok);
  assert.deepEqual(await hoursOf(h, bo.id), boHours);
  assert.deepEqual((await hoursOf(h, tess.id))?.off, [{ from: "2026-12-17", to: "2026-12-20" }]);
});

test("a teacher who is no longer a teacher, or whose account is gone, has a dead link", async () => {
  const { h, store, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  const { token } = await newAiLink(h, tess, NOW);
  await store.repo.setUserPlan(tess.id, "solo", "year", "student", NOW);
  assert.equal(await readByToken(h, token, NOW), null);
  assert.equal((r => !r.ok && r.code)(await saveByToken(h, token, TWO_WEDS, NOW)), "gone");
  const { account: bo } = await teacher("bo@example.com");
  const bos = await newAiLink(h, bo, NOW);
  await store.repo.deleteUser(bo.id);
  assert.equal(await readByToken(h, bos.token, NOW), null);
});

test("a save leaves every booking as it was and says how many now fall outside the hours", async () => {
  const { h, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  const row = (id: string, startsAt: string): BookingRow => ({
    id, teacherId: tess.id, studentId: null, teacherName: "tess", teacherEmail: "tess@example.com", studentName: "sam", studentEmail: "sam@example.com",
    offerId: null, purchaseId: null, name: "Lesson", minutes: 30, priceCents: 0, pay: "teacher", startsAt: new Date(startsAt), endsAt: new Date(Date.parse(startsAt) + 30 * MIN),
    state: "booked", holdUntil: null, note: "", cancelledAt: null, cancelledBy: null, cancelLine: null, createdAt: NOW,
    stripeSessionId: null, stripePaymentId: null, paidCents: null, currency: null, receiptUrl: null, paidAt: null, refundOwedAt: null, refundedAt: null,
  });
  // Wednesdays 9 and 16 December, 16:00 in Sydney
  assert.equal(await h.repo.insertBooking(row("b1", "2026-12-09T05:00:00Z"), 0, NOW), "ok");
  assert.equal(await h.repo.insertBooking(row("b2", "2026-12-16T05:00:00Z"), 0, NOW), "ok");
  const before = await h.repo.bookingsOfTeacher(tess.id, NOW, new Date(NOW.getTime() + 60 * 24 * 60 * MIN));
  const { token } = await newAiLink(h, tess, NOW);
  const r = await saveByToken(h, token, { changes: [{ op: "add_days_off", from: "2026-12-14", to: "2026-12-18" }] }, NOW);
  assert.ok(r.ok);
  assert.equal(r.outside, 1);
  assert.deepEqual(await h.repo.bookingsOfTeacher(tess.id, NOW, new Date(NOW.getTime() + 60 * 24 * 60 * MIN)), before);
});

test("two saves at once: one saves, the other is gone, and the hours hold one change", async () => {
  const { h, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  const { token } = await newAiLink(h, tess, NOW);
  const [a, b] = await Promise.all([saveByToken(h, token, TWO_WEDS, NOW), saveByToken(h, token, OFF, NOW)]);
  const results = [a, b];
  assert.equal(results.filter((r) => r.ok).length, 1);
  assert.equal(results.filter((r) => !r.ok && r.code === "gone").length, 1);
  const page = await h.repo.pageOf(tess.id);
  assert.deepEqual(page?.prevAvailability, HOURS, "the change was made once, over the hours as they were");
  const oneOf = [JSON.stringify(cleanAvailability({ ...HOURS, extra: TWO_WEDS.changes.map(({ date, from, to }) => ({ date, from, to })) })), JSON.stringify(cleanAvailability({ ...HOURS, off: [{ from: "2026-12-17", to: "2026-12-20" }] }))];
  assert.ok(oneOf.includes(JSON.stringify(page?.availability)));
});

test("a change that stops fitting after the token is spent: a dead link that says nothing was saved and to copy a new prompt", async () => {
  const { AI_WORDS } = await import("../model/words");
  const { h, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  // the teacher's own save lands between the check and the spend: 199 extra dates, so two more are past LIMITS.extra
  const full = { ...HOURS, extra: Array.from({ length: 199 }, (_, i) => ({ date: new Date(Date.UTC(2027, 0, 1) + i * 86_400_000).toISOString().slice(0, 10), from: "09:00", to: "10:00" })) };
  const fill = async () => {
    const p = (await h.repo.pageOf(tess.id))!;
    await h.repo.updateAvailability(tess.id, { availability: full, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW });
    return p;
  };
  const takeToken = h.auth.repo.takeToken.bind(h.auth.repo);
  const racing: BookingHttpDeps = { ...h, auth: { ...h.auth, repo: { ...h.auth.repo, takeToken: async (...a: Parameters<typeof takeToken>) => { const r = await takeToken(...a); await fill(); return r; } } } };
  const { token } = await newAiLink(h, tess, NOW);
  const r = await saveByToken(racing, token, TWO_WEDS, NOW);
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.code, "spent");
  assert.deepEqual((await hoursOf(h, tess.id))?.extra.length, 199, "nothing saved");
  assert.equal(await readByToken(h, token, NOW), null, "the link is dead");

  // the route: 410, gone, and the message says so
  const { token: t2 } = await newAiLink(h, tess, NOW);
  await h.repo.updateAvailability(tess.id, { availability: HOURS, prevAvailability: null, aiChange: null, aiChangedAt: null, updatedAt: NOW });
  const res = await aiPostRoute(racing, new Request(`http://localhost:3000/api/booking/ai/${t2}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(TWO_WEDS) }), t2);
  assert.equal(res.status, 410);
  const body = (await res.json()) as { message: string; code: string };
  assert.equal(body.code, "gone");
  assert.ok(body.message.endsWith(AI_WORDS.spent("").trimStart()), body.message);
  assert.match(body.message, /nothing was saved/i);
  assert.match(body.message, /Copy prompt/);
  assert.doesNotMatch(body.message, /send it again/i);
});

test("savePasted takes the fenced JSON an agent prints, and Undo after either path puts the hours back", async () => {
  const { h, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  const printed = "Here is the change. Paste it into attunr:\n\n```json\n" + JSON.stringify(TWO_WEDS, null, 2) + "\n```";
  const pasted = await savePasted(h, tess, printed, NOW);
  assert.ok(pasted.ok);
  assert.match(pasted.changed, /Add hours every Wednesday, Wed 9 Dec 2026/);
  assert.equal((await h.repo.pageOf(tess.id))?.aiChange, pasted.changed);
  assert.ok((await undoAiChange(h, tess, NOW)).ok);
  assert.deepEqual(await hoursOf(h, tess.id), HOURS);

  const { token } = await newAiLink(h, tess, NOW);
  assert.ok((await saveByToken(h, token, OFF, NOW)).ok);
  assert.ok((await undoAiChange(h, tess, NOW)).ok);
  assert.deepEqual(await hoursOf(h, tess.id), HOURS);

  const bad = await savePasted(h, tess, "I couldn't make the change.", NOW);
  assert.equal(!bad.ok && bad.code, "bad-change");
  const huge = await savePasted(h, tess, "x".repeat(AI_BODY_MAX + 1), NOW);
  assert.equal(!huge.ok && huge.code, "bad-change");
});

test("a first link before there is a page makes the page in the device's zone, so the agent sees the right zone", async () => {
  const { h, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com", false);
  const { token } = await newAiLink(h, tess, NOW, "Australia/Perth");
  const read = await readByToken(h, token, NOW);
  assert.equal(read?.availability.zone, "Australia/Perth");
  assert.equal((await h.repo.pageOf(tess.id))?.enabled, false);
});

/* ---- the routes ---- */

const at = (path: string, method: string, opts: { body?: string; type?: string | null; cookie?: string; origin?: string } = {}) =>
  new Request(`http://localhost:3000${path}`, {
    method,
    headers: {
      host: "localhost:3000",
      ...(opts.type === null ? {} : { "content-type": opts.type ?? "application/json" }),
      ...(opts.cookie ? { cookie: opts.cookie } : {}),
      ...(opts.origin ? { origin: opts.origin } : {}),
    },
    body: opts.body,
  });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const read = async (res: Response) => (await res.json()) as Record<string, any>;

function headersOk(res: Response) {
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.equal(res.headers.get("referrer-policy"), "no-referrer");
  assert.equal(res.headers.get("access-control-allow-origin"), null);
  assert.equal(res.headers.get("set-cookie"), null);
}

test("the link route: only the signed-in teacher from this site gets a link, and only there is the token", async () => {
  const { h, teacher } = await setup();
  const tess = await teacher("tess@example.com");
  const out = await aiLinkRoute(h, at("/api/booking/availability/link", "POST", { body: "{}", origin: "http://localhost:3000" }));
  assert.equal(out.status, 401);
  const evil = await aiLinkRoute(h, at("/api/booking/availability/link", "POST", { body: "{}", cookie: tess.cookie, origin: "http://evil.example.com" }));
  assert.equal(evil.status, 403);
  const ok = await aiLinkRoute(h, at("/api/booking/availability/link", "POST", { body: "{}", cookie: tess.cookie, origin: "http://localhost:3000" }));
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("cache-control"), "no-store");
  const body = await read(ok);
  assert.equal(typeof body.token, "string");
  assert.equal(body.today, "2026-12-02");
  assert.match(body.card, /^\*\*Your booking page now\*\*\n/);
  assert.ok(body.setup && body.setup.availability);
  assert.ok(await readByToken(h, body.token, NOW));
});

test("GET on the link answers the hours, today and the format, and changes nothing, whoever's cookie comes with it", async () => {
  const { h, store, teacher } = await setup();
  const tess = await teacher("tess@example.com");
  const { token } = await newAiLink(h, tess.account, NOW);
  const row = () => ({ ...store.tokens.find((t) => t.tokenHash === hashToken(token))! });
  const before = row();
  for (let i = 0; i < 3; i++) {
    const res = await aiGetRoute(h, at(`/api/booking/ai/${token}`, "GET", { type: null, cookie: tess.cookie, origin: "http://evil.example.com" }), token);
    assert.equal(res.status, 200);
    headersOk(res);
    const body = await read(res);
    assert.equal(typeof body.message, "string");
    assert.equal(body.today, "2026-12-02");
    assert.equal(body.zone, "Australia/Sydney");
    assert.deepEqual(body.availability, HOURS);
    assert.match(body.format, /set_weekly/);
    assert.equal(JSON.stringify(body).includes("tess@example.com"), false, "nothing about the account");
  }
  assert.deepEqual(row(), before, "no try counted, not used");
  assert.deepEqual(await hoursOf(h, tess.account.id), HOURS);
  const gone = await aiGetRoute(h, at("/api/booking/ai/nope", "GET", { type: null }), "nope");
  assert.equal(gone.status, 410);
  headersOk(gone);
  assert.equal((await read(gone)).code, "gone");
});

test("a preview on the link reads the change back as a card, saves nothing and counts no try; the save then carries a card too", async () => {
  const { h, store, teacher } = await setup();
  const tess = await teacher("tess@example.com");
  const { token } = await newAiLink(h, tess.account, NOW);
  const row = () => ({ ...store.tokens.find((t) => t.tokenHash === hashToken(token))! });
  const before = row();
  const preview = (body: string) => aiPostRoute(h, at(`/api/booking/ai/${token}?preview=1`, "POST", { body }), token);

  const ok = await preview(JSON.stringify(OFF));
  assert.equal(ok.status, 200);
  headersOk(ok);
  const body = await read(ok);
  assert.match(body.message, /Nothing was saved/);
  assert.match(body.changed, /Days off: Thu 17 Dec 2026 to Sun 20 Dec 2026/);
  assert.match(body.card, /^\*\*Your booking page after this change\*\*\n\nToday is Wed 2 Dec 2026 \(Australia\/Sydney\)\./);
  assert.match(body.card, /First open hour: Wed 9 Dec 2026 at 3pm, in 7 days\./, "no offer yet; 12 hours' notice rules out 3pm today");
  assert.match(body.card, /Thu 17 Dec 2026 to Sun 20 Dec 2026, in 2 weeks/);

  const bad = await preview(JSON.stringify({ changes: [{ op: "nope" }] }));
  assert.equal(bad.status, 400);
  assert.match((await read(bad)).message, /unknown op/);
  assert.deepEqual(row(), before, "no try counted, not used");
  assert.deepEqual(await hoursOf(h, tess.account.id), HOURS, "nothing saved");

  const get = await read(await aiGetRoute(h, at(`/api/booking/ai/${token}`, "GET", { type: null }), token));
  assert.match(get.card, /^\*\*Your booking page now\*\*\n/);

  const saved = await read(await aiPostRoute(h, at(`/api/booking/ai/${token}`, "POST", { body: JSON.stringify(OFF) }), token));
  assert.match(saved.card, /^\*\*Your booking page, saved\*\*\n/);
  assert.equal((await preview(JSON.stringify(OFF))).status, 410, "a spent link previews nothing");
});

test("POST on the link: size, content type, a bad change, a good one, then gone; the body is never echoed", async () => {
  const { h, teacher } = await setup();
  const tess = await teacher("tess@example.com");
  const { token } = await newAiLink(h, tess.account, NOW);
  const post = (body: string, type?: string | null) => aiPostRoute(h, at(`/api/booking/ai/${token}`, "POST", { body, type }), token);

  const big = await post(JSON.stringify({ changes: [], pad: "x".repeat(AI_BODY_MAX) }));
  assert.equal(big.status, 413);
  headersOk(big);
  const form = await post("changes=1", "application/x-www-form-urlencoded");
  assert.equal(form.status, 415);
  const marker = "MARKER-" + "q".repeat(200);
  const badRes = await post(JSON.stringify({ changes: [{ op: marker }] }));
  assert.equal(badRes.status, 400);
  headersOk(badRes);
  const bad = await read(badRes);
  assert.equal(bad.code, "bad-change");
  assert.equal(typeof bad.message, "string");
  assert.equal(JSON.stringify(bad).includes(marker), false, "the body is not echoed back");

  const ok = await post(JSON.stringify(TWO_WEDS), "text/plain;charset=UTF-8");
  assert.equal(ok.status, 200);
  headersOk(ok);
  const body = await read(ok);
  assert.match(body.message, /Wed 9 Dec 2026/);
  assert.equal(body.outside, 0);

  const again = await post(JSON.stringify(OFF));
  assert.equal(again.status, 410);
  assert.equal((await read(again)).code, "gone");
});

test("the paste route: signed in, same site, and the same parser and save", async () => {
  const { h, teacher } = await setup();
  const tess = await teacher("tess@example.com");
  const text = "Here you go:\n```json\n" + JSON.stringify(OFF) + "\n```";
  const evil = await pasteRoute(h, at("/api/booking/availability/paste", "POST", { body: JSON.stringify({ text }), cookie: tess.cookie, origin: "http://evil.example.com" }));
  assert.equal(evil.status, 403);
  const bad = await pasteRoute(h, at("/api/booking/availability/paste", "POST", { body: JSON.stringify({ text: "nothing here" }), cookie: tess.cookie, origin: "http://localhost:3000" }));
  assert.equal(bad.status, 400);
  assert.equal((await read(bad)).code, "bad-change");
  const ok = await pasteRoute(h, at("/api/booking/availability/paste", "POST", { body: JSON.stringify({ text }), cookie: tess.cookie, origin: "http://localhost:3000" }));
  assert.equal(ok.status, 200);
  const setup2 = await read(ok);
  assert.deepEqual(setup2.availability.off, [{ from: "2026-12-17", to: "2026-12-20" }]);
  assert.match(setup2.aiChange.line, /Days off/);
});

/* ---- offers in a change ---- */

const GUITAR = { op: "add_offer", name: "Guitar lesson", lengths: [{ minutes: 60, price: 60 }, { minutes: 30, price: 35 }] };

test("one change sets hours and adds an offer: previewed, saved, read back by name, and undone together", async () => {
  const { h, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  const { token } = await newAiLink(h, tess, NOW);
  const change = { changes: [{ op: "set_weekly", day: "fri", ranges: [{ from: "10:00", to: "14:00" }] }, GUITAR] };

  const preview = await read(await aiPostRoute(h, at(`/api/booking/ai/${token}?preview=1`, "POST", { body: JSON.stringify(change) }), token));
  assert.equal(preview.changed, "Friday hours: 10am to 2pm; New offer Guitar lesson: 30 minutes $35, 60 minutes $60");
  assert.match(preview.card, /\| Guitar lesson \(single lesson\) \| 30 min \$35, 60 min \$60 \| to you \| yes \|/);
  assert.match(preview.card, /First free time for a 30-minute lesson: Fri 4 Dec 2026 at 10am, in 2 days\./);
  assert.equal((await h.repo.offersOf(tess.id)).length, 0, "a preview saves nothing");

  const saved = await saveByToken(h, token, change, NOW);
  assert.ok(saved.ok);
  const offers = await h.repo.offersOf(tess.id);
  assert.deepEqual(offers.map((o) => ({ name: o.name, lengths: o.lengths, pay: o.pay, enabled: o.enabled })), [{ name: "Guitar lesson", lengths: [{ minutes: 30, priceCents: 3500 }, { minutes: 60, priceCents: 6000 }], pay: "teacher", enabled: true }]);
  assert.deepEqual((await hoursOf(h, tess.id))?.weekly.fri, [{ from: "10:00", to: "14:00" }]);

  assert.ok((await undoAiChange(h, tess, NOW)).ok);
  assert.equal((await h.repo.offersOf(tess.id)).length, 0, "Undo takes the new offer away");
  assert.deepEqual(await hoursOf(h, tess.id), HOURS, "and puts the hours back");
});

test("update_offer and remove_offer name an offer by id; a bad id, a fifth length, a package of two lengths and Pay here without payment are refused with what to fix", async () => {
  const { h, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  const { token } = await newAiLink(h, tess, NOW);
  assert.ok((await saveByToken(h, token, { changes: [GUITAR, { op: "add_offer", name: "Trial", lengths: [{ minutes: 30, price: 0 }], once: true }] }, NOW)).ok);
  const [guitar, trial] = await h.repo.offersOf(tess.id);
  const link = (await newAiLink(h, tess, NOW)).token;
  const preview = async (changes: unknown[]) => previewByToken(h, link, { changes }, NOW);

  const bad = [
    [{ op: "update_offer", id: "nope", name: "X" }, /names the offer "nope"/],
    [{ op: "update_offer", id: guitar.id, lengths: [{ minutes: 50, price: 50 }] }, /Use 30, 45, 60 or 90/],
    [{ op: "add_offer", name: "Pack", kind: "package", lessons: 5, lengths: [{ minutes: 30, price: 100 }, { minutes: 60, price: 200 }] }, /exactly one length/],
    [{ op: "add_offer", name: "Paid", pay: "here", lengths: [{ minutes: 30, price: 40 }] }, /can't take payment through attunr/],
    [{ op: "add_offer", lengths: [{ minutes: 30, price: 40 }] }, /needs a "name"/],
  ] as const;
  for (const [op, reason] of bad) {
    const r = await preview([op]);
    assert.ok(!r.ok && r.code === "bad-change", JSON.stringify(op));
    assert.match(r.reason, reason);
  }

  const r = await preview([{ op: "update_offer", id: guitar.id, lengths: [{ minutes: 60, price: 65 }], enabled: false }, { op: "remove_offer", id: trial.id }]);
  assert.ok(r.ok);
  assert.equal(r.changed, "Guitar lesson: 60 minutes $65, off; Remove the offer Trial");
});

test("an AI change that leaves nothing to book turns the page off, and a teacher's own offer edit ends its Undo", async () => {
  const { h, teacher } = await setup();
  const { account: tess } = await teacher("tess@example.com");
  assert.ok((await saveByToken(h, (await newAiLink(h, tess, NOW)).token, { changes: [GUITAR] }, NOW)).ok);
  const page = await h.repo.pageOf(tess.id);
  await h.repo.updatePageSettings(tess.id, { handle: page!.handle, enabled: true, audience: page!.audience, photoUrl: null, bio: "", styles: [], levels: [], tags: [], updatedAt: NOW });
  const [guitar] = await h.repo.offersOf(tess.id);
  assert.ok((await saveByToken(h, (await newAiLink(h, tess, NOW)).token, { changes: [{ op: "update_offer", id: guitar.id, enabled: false }] }, NOW)).ok);
  assert.equal((await h.repo.pageOf(tess.id))?.enabled, false, "no offer on: the page is off");

  const { saveOffer } = await import("./setup");
  const [off] = await h.repo.offersOf(tess.id);
  assert.ok((await saveOffer(h, tess, off.id, { ...off, name: "Renamed by hand" })).ok);
  assert.equal((await h.repo.pageOf(tess.id))?.aiChange, null, "the hand edit ends the AI change");
  assert.deepEqual(await undoAiChange(h, tess, NOW), { ok: false, error: "nothing-to-undo" });
});
