import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { SEED_PLANS, seedPlan } from "@/features/library/seed";
import { sanitiseState } from "@/features/plan/model/state";
import type { StudentRow, StudentView, TopicSlider } from "../model/types";
import { toggleDay, afterMake, madeLine, planInput, upcomingLine, viewOf, waitingLine, type MakeForm, type Sent, type ViewState } from "../model/makeFlow";
import { ROTATE_TITLE, RotateQuestion, StudentPageView } from "./StudentPage";
import type { Access } from "./StudentsApp";

const ann: StudentRow = { id: "a1", name: "Ann", email: "ann@school.com", addedAt: "2026-11-10T10:00:00.000Z", claimedAt: null };
const topics: TopicSlider[] = [
  { topic: "guitar-chords", label: "Chords", area: "guitar", now: 1.3, atStart: 1 },
  { topic: "guitar-strumming", label: "Strumming", area: "guitar", now: 0.8, atStart: 0.8 },
  { topic: "voice-pitch", label: "Pitch", area: "voice", now: 0, atStart: 0 },
];
const seed = seedPlan(SEED_PLANS.find((p) => (seedPlan(p) as { days?: unknown[] }).days?.length === 7)!);
const week = sanitiseState({ current: null, given: [{ id: "w1", startedOn: "2026-11-16", done: {}, config: seed, teacher: { madeAt: "2026-11-15T10:00:00.000Z" } }] }).given[0];
const TODAY = "2026-11-18";
const ALL = [0, 1, 2, 3, 4, 5, 6];

const withWeek: StudentView = { student: ann, plan: week, topics, upcoming: null, practiceDays: ALL };
const noWeek: StudentView = { student: ann, plan: null, topics: topics.map((t) => ({ ...t, atStart: null })), upcoming: null, practiceDays: ALL };
const opening = { "guitar-chords": 1.3, "guitar-strumming": 0.8, "voice-pitch": 0 };

const draw = ({ access = "teacher", state = { kind: "view", view: withWeek }, values = opening, sent = { kind: "idle" }, confirming = false, comment = "", days = ALL }: { days?: number[]; access?: Access; state?: ViewState; values?: Record<string, number>; sent?: Sent; confirming?: boolean; comment?: string } = {}) =>
  renderToStaticMarkup(
    <StudentPageView access={access} id="a1" state={state} today={TODAY} values={values} onValue={() => {}} days={days} onDays={() => {}} comment={comment} onComment={() => {}} sent={sent} onMake={() => {}} confirming={confirming} onConfirm={() => {}} onRetry={() => {}} day={null} onDay={() => {}} />,
  );

const buttons = (html: string) => [...html.matchAll(/<button[^>]*>.*?<\/button>/g)].map((m) => m[0]);
/** The `Slider` atom's thumb for a topic, found by its accessible name. */
const slider = (html: string, label: string) => html.match(new RegExp(`<span[^>]*role="slider"[^>]*aria-label="${label}"[^>]*>`))?.[0] ?? "";

const form = (values: Record<string, number>, comment = "", savedComment = ""): MakeForm => ({ start: opening, values, comment, savedComment, days: ALL });

test("the page sends only the sliders the teacher moved, and the comment only with a week", () => {
  assert.deepEqual(planInput(TODAY, false, form(opening), true), { today: TODAY, rotate: false, scores: {}, comment: "", days: ALL });
  const values = { ...opening, "guitar-chords": 1.7 };
  assert.deepEqual(planInput(TODAY, true, form(values, "Busy week"), true), { today: TODAY, rotate: true, scores: { "guitar-chords": 1.7 }, comment: "Busy week", days: ALL });
  assert.equal(planInput(TODAY, false, form(values, "Busy week"), false).comment, "", "no week: no comment");
});

test("afterMake: a failed make keeps the sliders and the comment; a made one empties the comment and counts the sliders as unmoved", () => {
  const before = form({ ...opening, "guitar-chords": 2.4 }, "Busy week");
  const failed = afterMake({ ok: false, code: "no-blocks", error: "The library has no exercises yet." }, before, "Ann", false, TODAY);
  assert.deepEqual(failed, { form: before, sent: { kind: "failed", error: "The library has no exercises yet.", code: "no-blocks" }, reload: false });
  const made = afterMake({ ok: true, planId: "p1", start: "2026-11-23", short: false, comment: "stored" }, before, "Ann", false, TODAY);
  assert.deepEqual(made.form, { start: before.values, values: before.values, comment: "", savedComment: "", days: ALL });
  assert.equal(made.reload, true);
  assert.deepEqual(made.sent, { kind: "made", line: "attunr made Ann's next plan. It starts on Monday 23 November. Your words about this week are saved.", next: true });
  assert.deepEqual(planInput(TODAY, false, made.form, true).scores, {}, "nothing is sent twice before the reload");
});

test("viewOf: the student with every slider opening at the score today, at a tenth; a failure as the error state", () => {
  const loaded = viewOf({ ok: true, student: ann, plan: null, topics: [{ ...topics[0], now: 1.3333 }], upcoming: null, practiceDays: ALL });
  assert.deepEqual(loaded.opening, { "guitar-chords": 1.3 });
  assert.equal(loaded.state.kind, "view");
  assert.equal(loaded.comment, "", "no week: an empty box");
  assert.deepEqual(viewOf({ ok: false, code: "not-found", error: "x" }), { state: { kind: "error", code: "not-found", error: "x" }, opening: null, comment: null });
});

test("with a week: the student's name, their week read-only, the sliders by area, the comment box and both buttons", () => {
  const html = draw();
  assert.match(html, />Ann</);
  assert.equal(html.match(/role="tab"/g)?.length, 7, "the week's days");
  assert.doesNotMatch(html, /How hard was it\?/, "no stars");
  assert.doesNotMatch(html, /Reset the day&#x27;s timer/, "no timer");
  assert.match(html, /aria-label="Guitar"/);
  assert.match(html, /aria-label="Voice"/);
  const chords = slider(html, "Chords");
  assert.ok(chords, "the Slider atom, named by the topic");
  assert.match(chords, /aria-valuemin="0"/);
  assert.match(chords, /aria-valuemax="3"/);
  assert.doesNotMatch(html, /type="range"/, "no native range input");
  assert.match(html, />Chords</, "the topic's name as text");
  assert.match(html, /Beginner, 30% to Intermediate/, "the value in words");
  assert.match(html, /At the start of this week: Beginner/, "the start-of-week mark");
  for (const w of ["New", "Beginner", "Intermediate", "Advanced"]) assert.match(html, new RegExp(`>${w}</span>`));
  assert.match(html, /<label for="teacher-comment"[^>]*>Anything else about this week\?</);
  assert.ok(buttons(html).some((b) => b.includes("Make next week&#x27;s plan")));
  assert.ok(buttons(html).some((b) => b.includes("Rotate this week&#x27;s plan")));
});

test("no week: No plan yet, no Rotate, no comment box, no start-of-week mark", () => {
  const html = draw({ state: { kind: "view", view: noWeek } });
  assert.match(html, /No plan yet\./);
  assert.ok(buttons(html).some((b) => b.includes("Make next week&#x27;s plan")));
  assert.ok(!buttons(html).some((b) => b.includes("Rotate")), "no Rotate");
  assert.doesNotMatch(html, /Anything else about this week\?/);
  assert.doesNotMatch(html, /At the start of this week/);
});

test("the student's stars show on their read-only week, under their name, with nothing to press", () => {
  const rated = { ...week, done: { "2:0": true as const }, rated: { "2:0": { stars: 4 as const, at: "2026-11-18T09:00:00.000Z" } } };
  const html = draw({ state: { kind: "view", view: { ...withWeek, plan: rated } } });
  assert.match(html, /How hard it was for Ann/);
  assert.match(html, /role="img" aria-label="How hard it was for Ann: Easy"/);
  assert.doesNotMatch(html, /How hard was it\?/, "no stars to press");
  assert.equal(html.match(/How hard it was for Ann/g)?.length, 2, "one card rated: its heading and its label");
  assert.doesNotMatch(draw(), /How hard it was for/, "an unrated week shows no stars");
});

test("a week that has ended: no Rotate (Make next week's plan starts today)", () => {
  const html = renderToStaticMarkup(
    <StudentPageView access="teacher" id="a1" state={{ kind: "view", view: withWeek }} today="2026-12-01" values={opening} onValue={() => {}} days={ALL} onDays={() => {}} comment="" onComment={() => {}} sent={{ kind: "idle" }} onMake={() => {}} confirming={false} onConfirm={() => {}} onRetry={() => {}} day={null} onDay={() => {}} />,
  );
  assert.ok(!buttons(html).some((b) => b.includes("Rotate")));
  assert.match(html, />Last plan</);
});

test("a 409 no-blocks shows its line and keeps the sliders where the teacher put them", () => {
  const error = "The library has no exercises yet that fit your student's answers, so no plan was made.";
  const html = draw({ values: { ...opening, "guitar-chords": 2.4 }, sent: { kind: "failed", error, code: "no-blocks" } });
  assert.match(html, /The library has no exercises yet that fit your student&#x27;s answers/);
  assert.match(html, /Intermediate, 40% to Advanced/, "chords where the teacher put it, not at 1.3");
  assert.doesNotMatch(html, /Beginner, 30% to Intermediate/);
  assert.doesNotMatch(html, />Change your plan</, "the plan's ways show only for the limit");
});

test("a 409 limit shows its line with Change your plan and Send feedback", () => {
  const html = draw({ sent: { kind: "failed", error: "That's your plan's 15 students and 2 extra for this month.", code: "limit" } });
  assert.match(html, /That&#x27;s your plan&#x27;s 15 students/);
  assert.match(html, /href="\/account"[^>]*>Change your plan</);
  assert.match(html, /href="\/feedback"[^>]*>Send feedback</);
});

test("while a plan is made the buttons and sliders wait; after, the line says what was made", () => {
  const busy = draw({ sent: { kind: "busy" } });
  assert.match(busy, /Making the plan…/);
  assert.ok(buttons(busy).filter((b) => b.includes("plan")).every((b) => / disabled=""/.test(b)));
  assert.match(slider(busy, "Chords"), /data-disabled=""/);
  const made = draw({ sent: { kind: "made", line: "attunr made Ann's next plan. It starts on Monday 23 November.", next: true } });
  assert.match(made, /It starts on Monday 23 November\./);
});

test("Rotate asks once: what changes, what stays, and both buttons", () => {
  // the Modal draws into document.body once mounted, so the server render shows nothing of it: its body is drawn here
  assert.doesNotMatch(draw({ confirming: true }), /Rotate the plan/);
  const html = renderToStaticMarkup(<RotateQuestion name="Ann" onRotate={() => {}} onKeep={() => {}} />);
  assert.match(html, /attunr makes Ann a new plan for the same dates, from the sliders as you set them\./);
  assert.match(html, /takes the place of the one Ann is in now/);
  assert.match(html, /Ann&#x27;s ratings stay and still count toward their next plans\./);
  assert.ok(buttons(html).some((b) => b.includes("Rotate the plan")));
  assert.ok(buttons(html).some((b) => b.includes("Keep this plan")));
  assert.equal(ROTATE_TITLE, "Rotate this week's plan?");
  assert.doesNotMatch(html, /Replace/, "one verb: rotate");
});

test("madeLine: what was made, from which date, a short week, the comment", () => {
  assert.equal(madeLine("Ann", { start: "2026-11-23", short: false, comment: "none" }, false, TODAY), "attunr made Ann's next plan. It starts on Monday 23 November.");
  assert.equal(madeLine("Ann", { start: TODAY, short: false, comment: "none" }, false, TODAY), "attunr made Ann's next plan. It starts today, Wednesday 18 November.");
  assert.equal(madeLine("Ann", { start: "2026-11-16", short: false, comment: "stored" }, true, TODAY), "attunr rotated Ann's plan for this week. The new plan keeps the same dates, from Monday 16 November. Your words about this week are saved.");
  assert.match(madeLine("Ann", { start: "2026-11-23", short: true, comment: "none" }, false, TODAY), /Some days are shorter than the minutes you picked/);
  assert.match(madeLine("Ann", { start: TODAY, short: false, comment: "no-week" }, false, TODAY), /weren't kept, because Ann had no plan this week/);
});

test("a 404 shows the not-found state with a link back to Students", () => {
  const html = draw({ state: { kind: "error", code: "not-found", error: "That student isn't on your list." } });
  assert.match(html, /That student isn&#x27;t on your list\./);
  assert.match(html, /href="\/students"[^>]*>.*Open Students</);
  assert.doesNotMatch(html, /type="range"/);
});

test("another failure: its line and Try again", () => {
  const html = draw({ state: { kind: "error", code: "offline", error: "attunr can't reach the server." } });
  assert.match(html, /can&#x27;t reach the server/);
  assert.ok(buttons(html).some((b) => b.includes("Try again")));
});

test("signed out or not a teacher: the Students page's lines, Log in coming back here", () => {
  const out = draw({ access: "logged-out" });
  assert.match(out, /Log in to see your students\./);
  assert.match(out, /href="\/login\?next=%2Fstudents%2Fa1"/);
  assert.match(draw({ access: "not-teacher" }), /Only a teacher&#x27;s account can have students/);
  assert.match(draw({ access: "no-accounts" }), /running without accounts here/);
});

// --- final fix wave

test("the comment box opens with the comment already saved on this week; an unchanged comment is not sent", () => {
  const saved = { ...week, teacher: { madeAt: "2026-11-15T10:00:00.000Z", comment: "Slow down on the changes." } };
  const v = viewOf({ ok: true, student: ann, plan: saved, topics, upcoming: null, practiceDays: ALL });
  assert.equal(v.comment, "Slow down on the changes.");
  assert.match(draw({ comment: "Slow down on the changes." }), /<textarea[^>]*>Slow down on the changes\.<\/textarea>/);
  assert.equal(planInput(TODAY, false, form(opening, "Slow down on the changes.", "Slow down on the changes."), true).comment, "", "unchanged: nothing to send");
  assert.equal(planInput(TODAY, false, form(opening, "Slow down on the changes. ", "Slow down on the changes."), true).comment, "", "only spaces added: unchanged");
  assert.equal(planInput(TODAY, false, form(opening, "Faster now.", "Slow down on the changes."), true).comment, "Faster now.");
});

test("a next plan already made: one line with its start, and that Make next week's plan makes a new one in its place", () => {
  assert.equal(upcomingLine("Ann", "2026-11-23"), "Ann's next plan is made. It starts on Monday 23 November. Press Make next week's plan below to make a new one in its place.");
  const html = draw({ state: { kind: "view", view: { ...withWeek, upcoming: { start: "2026-11-23" } } } });
  assert.match(html, /Ann&#x27;s next plan is made\. It starts on Monday 23 November\./);
  assert.doesNotMatch(draw(), /next plan is made/, "no upcoming week: no line");
  // the week between is long on a phone: the waiting plan is said at the top too, above the week, with the way down
  assert.equal(waitingLine("Ann", "2026-11-23"), "Ann's next plan is made. It starts on Monday 23 November.");
  assert.equal(html.split("next plan is made").length - 1, 2, "at the top and under Next plan");
  assert.ok(html.indexOf("next plan is made") < html.indexOf('id="this-week"'), "the first one is above the week");
  for (const page of [html, draw()]) {
    assert.match(page, /<a href="#next-plan"[^>]*>.*?Next plan<\/a>/, "the link down to Next plan, with or without a waiting plan");
    assert.ok(page.indexOf('href="#next-plan"') < page.indexOf('id="this-week"'), "above the week");
  }
  const waiting = { kind: "view", view: { ...withWeek, upcoming: { start: "2026-11-23" } } } as const;
  assert.doesNotMatch(draw({ state: waiting, sent: { kind: "made", line: "attunr made Ann's next plan.", next: true } }), /next plan is made/, "just made: the notice says it, not both");
  assert.match(draw({ state: waiting, sent: { kind: "made", line: "attunr rotated Ann's plan for this week.", next: false } }), /next plan is made/, "after a rotation the waiting week is still named");
});

test("practice days: a chip per weekday, the chosen ones pressed; the days go with every plan made", () => {
  const html = draw({ days: [0, 2, 4] });
  assert.match(html, />Practice days</);
  // the week's own day buttons name weekdays too: the chips are the ones that are not tabs
  const chips = buttons(html).filter((b) => !/role="tab"/.test(b) && /Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday/.test(b));
  assert.equal(chips.length, 7);
  assert.deepEqual(chips.map((b) => /aria-pressed="true"/.test(b)), [true, false, true, false, true, false, false]);
  assert.deepEqual(planInput(TODAY, false, { ...form(opening), days: [0, 2, 4] }, true).days, [0, 2, 4]);
  const loaded = viewOf({ ok: true, student: ann, plan: null, topics, upcoming: null, practiceDays: [1, 3] });
  assert.deepEqual(loaded.state.kind === "view" && loaded.state.view.practiceDays, [1, 3]);
});

test("toggleDay: a press switches a weekday on or off in order, and the last day left stays on", () => {
  assert.deepEqual(toggleDay([0, 4], 2), [0, 2, 4]);
  assert.deepEqual(toggleDay([0, 2, 4], 2), [0, 4]);
  assert.deepEqual(toggleDay([3], 3), [3]);
});
