import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { defaultAvailability, type Availability } from "../model/availability";
import type { Offer, PageSettings } from "../model/types";
import { BookingView, type SetupState } from "./BookingApp";
import { PageSettingsView, emptyDraft, draftOf, partDiffers, withPart, type PageDraft } from "./PageSettings";
import { ProfileView } from "./Profile";
import { OfferForm, OffersView, emptyOffer, offerInput, pricePerLesson } from "./OfferEditor";
import { PAGE_WORDS as W } from "../model/words";
import { AvailabilityEditorView, HoursForm } from "./AvailabilityEditor";
import { AvailabilityCalendar, setDayOff, setTimeTaken } from "./AvailabilityCalendar";

const noop = () => {};
const SYD = "Australia/Sydney";
const ORIGIN = "https://attunr.example.com";
const TODAY = "2026-12-07";
const NOW = new Date("2026-12-07T00:00:00Z");

const page: PageSettings = { handle: "tess-guitar", enabled: false, audience: "anyone", photoUrl: null, bio: "Hello", styles: ["Blues"], levels: ["Beginner"], tags: ["Ear training"] };
const offer: Offer = { id: "o1", kind: "lesson", name: "Trial lesson", description: "", lengths: [{ minutes: 45, priceCents: 5000 }], lessons: 1, pay: "teacher", once: true, enabled: true, sort: 1 };
const pack: Offer = { id: "o2", kind: "package", name: "Starter pack", description: "", lengths: [{ minutes: 45, priceCents: 20000 }], lessons: 5, pay: "teacher", once: false, enabled: false, sort: 2 };
const wedAv = (): Availability => {
  const d = defaultAvailability(SYD);
  return { ...d, weekly: { ...d.weekly, wed: [{ from: "15:00", to: "19:00" }] } };
};

const buttons = (html: string) => [...html.matchAll(/<button[^>]*>.*?<\/button>/g)].map((m) => m[0]);
const button = (html: string, text: string) => buttons(html).find((b) => b.includes(text));
const unescape = (html: string) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

const shell = (state: SetupState, access: "loading" | "teacher" | "not-teacher" | "logged-out" = "teacher") =>
  unescape(renderToStaticMarkup(<BookingView access={access} state={state} tab="page" onTab={noop} onRetry={noop} panel={<p>PANEL</p>} />));

const settings = (over: Partial<Parameters<typeof PageSettingsView>[0]> = {}) => {
  const props: Parameters<typeof PageSettingsView>[0] = {
    page, draft: draftOf(page), offers: [offer], availability: wedAv(), today: TODAY, origin: ORIGIN,
    onChange: noop, onSave: noop, onDiscard: noop, busy: false, error: null,
    onToggle: noop, toggle: { busy: false, error: null }, onCopyLink: noop, onAddOffer: noop, onOpenTab: noop,
    offersPanel: null, ...over,
  };
  return unescape(renderToStaticMarkup(<PageSettingsView {...props} />));
};

const profile = (over: Partial<Parameters<typeof ProfileView>[0]> = {}) => {
  const props: Parameters<typeof ProfileView>[0] = {
    page, draft: draftOf(page), onChange: noop, onSave: noop, onDiscard: noop, busy: false, error: null,
    photo: { busy: false, error: null }, onPhoto: noop, onRemovePhoto: noop, ...over,
  };
  return unescape(renderToStaticMarkup(<ProfileView {...props} />));
};

const editor = (draft: Availability, saved: Availability, over: Partial<Parameters<typeof AvailabilityEditorView>[0]> = {}) =>
  unescape(renderToStaticMarkup(<AvailabilityEditorView draft={draft} saved={saved} outside={0} onChange={noop} onSave={noop} onDiscard={noop} busy={false} error={null} deviceZone={SYD} lengths={[45]} now={NOW} {...over} />));

test("loading, failed with Try again, and the panel once the set-up is in", () => {
  assert.match(shell({ kind: "loading" }), /Loading your booking page…/);
  const failed = shell({ kind: "error", error: "attunr can't reach the server." });
  assert.match(failed, /can't reach the server/);
  assert.ok(button(failed, "Try again"), "Try again");
  assert.doesNotMatch(failed, /PANEL/);
  const ready = shell({ kind: "ready", setup: { page, offers: [], availability: wedAv(), canTakePayment: false, aiChange: null, outside: 0 } });
  assert.match(ready, /PANEL/);
  assert.match(ready, /role="tablist"/);
  for (const t of ["Your upcoming bookings", "Availability", "Profile", "Booking page settings"]) assert.match(ready, new RegExp(`role="tab"[^>]*>.*?</svg><span[^>]*>${t}<`));
  assert.match(ready, /aria-selected="true"[^>]*>.*?<\/svg><span[^>]*>Booking page settings</);
});

test("an account that can't have a booking page gets a line and Change your plan, not a blank page", () => {
  const html = shell({ kind: "loading" }, "not-teacher");
  assert.match(html, /Only a teacher's account can have a booking page/);
  assert.match(html, /href="\/account\/subscription"[^>]*>Change your plan</);
  assert.match(shell({ kind: "loading" }, "logged-out"), /Log in to set up your booking page/);
});

test("a first visit: the address from the name, the not-saved bar, and the steps with a button for each", () => {
  const html = settings({ page: null, draft: { ...emptyDraft(), handle: "tess" }, offers: [], availability: defaultAvailability(SYD) });
  assert.match(html, /value="tess"/);
  assert.match(html, /Your booking page isn't saved yet\./);
  assert.ok(button(html, ">Save<"), "a Save button");
  const sw = buttons(html).find((b) => b.includes('role="checkbox"'));
  assert.match(sw!, / disabled=""/);
  assert.match(html, />Before students can book</);
  for (const step of [W.stepOffer, W.stepHours, W.stepSave]) assert.ok(html.includes(step), step);
  assert.ok(button(html, W.addOffer), "Add an offer by its step");
  assert.ok(button(html, W.openAvailability), "Open Availability by its step");
  assert.ok(html.includes(W.isOffNotReady));
  assert.ok(button(html, W.openProfile), "a pointer to the Profile tab");
  assert.doesNotMatch(html, /Copy link/, "no link to copy before the page is saved");
});

test("a filled page: the full link with Copy link and who can book; the profile fields are on the Profile tab", () => {
  const html = settings();
  assert.match(html, /https:\/\/attunr\.example\.com\/book\/tess-guitar/);
  assert.ok(button(html, "Copy link"));
  assert.match(html, /Anyone with the link/);
  assert.match(html, /Only my students/);
  assert.doesNotMatch(html, /Before students can book/, "nothing left to do");
  assert.doesNotMatch(html, /5 \/ 600|>Bio</, "the bio is on the Profile tab");
  assert.doesNotMatch(html, /Open Profile/, "the page has a bio");
  assert.doesNotMatch(html, /aren't saved/, "no Save bar while nothing changed");
  assert.doesNotMatch(settings({ draft: { ...draftOf(page), bio: "Hello there" } }), /aren't saved/, "a profile edit is the Profile tab's to save");
  assert.match(settings({ draft: { ...draftOf(page), handle: "tess" } }), /You have changes that aren't saved\./);
});

test("the Profile tab: the photo, the bio counter, the chips, and its own Save bar", () => {
  const html = profile();
  assert.match(html, />About you</);
  assert.match(html, /Choose a photo/);
  assert.match(html, /5 \/ 600/);
  assert.match(html, /Blues/);
  assert.match(html, /Ear training/);
  assert.match(html, /aria-pressed="true"[^>]*>Beginner/);
  assert.doesNotMatch(html, /aren't saved/);
  assert.doesNotMatch(profile({ draft: { ...draftOf(page), handle: "tess" } }), /aren't saved/, "an address edit is Booking page settings' to save");
  assert.match(profile({ draft: { ...draftOf(page), bio: "Hello there" } }), /You have changes that aren't saved\./);
});

test("each tab saves and discards only its own fields", () => {
  const edited: PageDraft = { ...draftOf(page), handle: "tess", bio: "New bio" };
  assert.ok(partDiffers("link", edited, draftOf(page)));
  assert.ok(partDiffers("profile", edited, draftOf(page)));
  assert.deepEqual(withPart("profile", draftOf(page), edited), { ...draftOf(page), bio: "New bio" }, "Profile's Save leaves the address as saved");
  assert.deepEqual(withPart("link", draftOf(page), edited), { ...draftOf(page), handle: "tess" }, "Booking page settings' Save leaves the bio as saved");
  assert.deepEqual(withPart("link", edited, draftOf(page)), { ...draftOf(page), bio: "New bio" }, "a discard on one tab keeps the other's edits");
});

test("the switch: disabled with the steps left when the page can't be on, free when it can", () => {
  const noOffer = settings({ offers: [{ ...offer, enabled: false }] });
  assert.match(buttons(noOffer).find((b) => b.includes('role="checkbox"'))!, / disabled=""/);
  assert.ok(noOffer.includes(W.stepOffer));
  assert.ok(noOffer.includes(W.stepHoursDone), "the hours are ticked");
  const noHours = settings({ availability: defaultAvailability(SYD) });
  assert.ok(noHours.includes(W.stepHours));
  assert.ok(noHours.includes(W.stepOfferDone), "the offer is ticked");
  const ok = settings();
  assert.doesNotMatch(buttons(ok).find((b) => b.includes('role="checkbox"'))!, / disabled=""/);
  assert.doesNotMatch(ok, /Before students can book/);
  assert.ok(ok.includes(W.isOff));
});

test("Pay here is disabled with the not-open line and Send feedback when the account can't take payment", () => {
  const closed = unescape(renderToStaticMarkup(<OfferForm draft={emptyOffer()} canTakePayment={false} onChange={noop} error={null} />));
  assert.match(button(closed, "Pay here")!, / disabled=""/);
  assert.match(closed, /Taking payment through attunr isn't open yet\./);
  assert.match(closed, /href="\/feedback"[^>]*>Send feedback</);
  const open = unescape(renderToStaticMarkup(<OfferForm draft={emptyOffer()} canTakePayment onChange={noop} error={null} />));
  assert.doesNotMatch(button(open, "Pay here")!, / disabled=""/);
  assert.doesNotMatch(open, /isn't open yet/);
});

test("the offers list: what each offer is, on or off, and the way to add one", () => {
  const html = unescape(renderToStaticMarkup(<OffersView offers={[offer, pack]} busy={false} error={null} onAdd={noop} onEdit={noop} onToggle={noop} onMove={noop} onDelete={noop} />));
  assert.match(html, /Trial lesson/);
  assert.match(html, /45 minutes, \$50 · Pay the teacher · Once per student/);
  assert.match(html, /5 lessons of 45 minutes · \$200 · Pay the teacher/);
  assert.ok(button(html, "Add an offer"));
  assert.match(button(html, "Move Trial lesson up")!, / disabled=""/, "the first can't go up");
  assert.match(button(html, "Move Starter pack down")!, / disabled=""/, "the last can't go down");
  const empty = unescape(renderToStaticMarkup(<OffersView offers={[]} busy={false} error={null} onAdd={noop} onEdit={noop} onToggle={noop} onMove={noop} onDelete={noop} />));
  assert.match(empty, /No offers yet\./);
});

test("the Save bar shows only when the draft and the saved hours differ", () => {
  const av = wedAv();
  assert.doesNotMatch(editor(av, av), /aren't saved/);
  const changed = editor({ ...av, notice: 24 }, av);
  assert.match(changed, /You have changes that aren't saved\./);
  assert.ok(button(changed, ">Save<"));
  assert.ok(button(changed, "Discard changes"));
});

test("Set hours yourself names the zone and draws a row per weekday, days off and the rules; the tab has the outside line", () => {
  const form = (av: Availability) => unescape(renderToStaticMarkup(<HoursForm draft={av} onChange={noop} deviceZone={SYD} today="2026-12-02" />));
  const html = form(wedAv());
  assert.match(html, /Times are in Australia\/Sydney\./);
  for (const d of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]) assert.match(html, new RegExp(d));
  assert.match(html, /value="15:00"/);
  assert.match(html, /aria-label="Wednesday from"/);
  for (const part of ["Time zone", "Weekly hours", "Days off", "Booking rules"]) assert.match(html, new RegExp(`>${part}<`));
  assert.doesNotMatch(html, />Dates<|Extra hours/);
  assert.match(editor(wedAv(), wedAv(), { outside: 2 }), /2 booked lessons are outside your hours\. They stay booked\./);
  const badAv = { ...wedAv(), weekly: { ...wedAv().weekly, wed: [{ from: "19:00", to: "15:00" }] } };
  assert.match(form(badAv), /The end must come after the start\./);
  assert.match(editor(badAv, wedAv()), /Some hours in Set hours yourself are wrong\. Fix them to see the calendar\./);
});

test("the calendar opens on the first free day, Wednesday, with its times from 15:00 and its hours", () => {
  const html = unescape(renderToStaticMarkup(<AvailabilityCalendar av={wedAv()} minutes={60} now={NOW} onChange={noop} />));
  assert.match(html, /December 2026/);
  assert.match(html, /aria-label="Wed 9 Dec, 7 free times"[^>]*aria-pressed="true"/);
  assert.match(html, /aria-label="Thu 10 Dec, no free times"/);
  assert.match(html, /Free times on Wed 9 Dec/);
  assert.match(html, /15:00/);
  assert.match(html, /18:00/);
  assert.doesNotMatch(html, /18:30/, "a 60-minute lesson must end by 19:00");
  assert.match(html, /15:00 to 19:00, every Wednesday/);
  assert.match(html, /aria-label="Add hours on Wed 9 Dec"/);
  assert.match(html, />Take the day off</);
  assert.match(html, /aria-label="Take 16:00 off Wed 9 Dec"[^>]*aria-pressed="false"|aria-pressed="false"[^>]*aria-label="Take 16:00 off Wed 9 Dec"/);
  assert.match(html, /Lessons already booked stay booked\./);
  const taken = unescape(renderToStaticMarkup(<AvailabilityCalendar av={{ ...wedAv(), closed: [{ date: "2026-12-09", at: "16:00" }] }} minutes={60} now={NOW} onChange={noop} />));
  assert.match(taken, /aria-label="Wed 9 Dec, 6 free times"/, "a time taken off is not a free time");
  assert.match(taken, /aria-label="Put 16:00 back on Wed 9 Dec"/, "and it shows, to put back");
  const none = unescape(renderToStaticMarkup(<AvailabilityCalendar av={defaultAvailability(SYD)} minutes={60} now={NOW} onChange={noop} />));
  assert.match(none, /No free times in the next 60 days\./);
  assert.match(none, /Free times on Mon 7 Dec/, "with no free time it opens on today, so hours can be added");
  const off = unescape(renderToStaticMarkup(<AvailabilityCalendar av={{ ...wedAv(), extra: [{ date: "2026-12-10", from: "09:00", to: "11:00" }], off: [{ from: "2026-12-09", to: "2026-12-09" }] }} minutes={60} now={NOW} onChange={noop} />));
  assert.match(off, /aria-label="Wed 9 Dec, day off"/);
  const offDay = unescape(renderToStaticMarkup(<AvailabilityCalendar av={{ ...wedAv(), off: [{ from: "2026-12-09", to: "2026-12-09" }], extra: [{ date: "2026-12-08", from: "09:00", to: "11:00" }] }} minutes={60} now={NOW} onChange={noop} />));
  assert.match(offDay, /Free times on Tue 8 Dec/);
  assert.match(off, /Free times on Thu 10 Dec/);
  assert.match(off, /09:00 to 11:00, this date only/);
  assert.match(off, /aria-label="Remove Thu 10 Dec, 09:00 to 11:00"/);
});

test("a time taken off and put back leaves the hours as they were", () => {
  const av = wedAv();
  const taken = setTimeTaken(av, "2026-12-09", "16:00", true);
  assert.deepEqual(taken.closed, [{ date: "2026-12-09", at: "16:00" }]);
  assert.deepEqual(setTimeTaken(taken, "2026-12-09", "16:00", false), av);
});

test("with no hours the tab asks how to set them; with hours, the same two cards sit over the calendar", () => {
  const ai = ({ open }: { open: boolean }) => <p>{open ? "AI modal" : "AI change"}</p>;
  const first = editor(defaultAvailability(SYD), defaultAvailability(SYD), { askHow: true, ai });
  assert.match(first, /How do you want to set your hours\?/);
  assert.match(first, /Set hours yourself/);
  assert.match(first, /Set hours with AI/);
  assert.doesNotMatch(first, />Calendar</, "nothing else until a way is chosen");
  const hand = editor(wedAv(), wedAv(), { ai });
  assert.match(hand, /Change your hours/);
  assert.match(hand, /Set hours yourself<\/span>.*Choose your weekly hours/);
  assert.match(hand, /Set hours with AI<\/span>.*Say what you teach and when/);
  assert.match(hand, />Calendar</);
  assert.doesNotMatch(hand, />Weekly hours<|>Booking rules</, "the form is in the Set hours yourself modal");
  assert.match(hand, /AI change/);
  assert.doesNotMatch(hand, /AI modal/, "the AI modal opens only from its button");
});

test("Day off adds a one-day span, and switched off splits the span around the day", () => {
  assert.deepEqual(setDayOff([], "2026-12-09", true), [{ from: "2026-12-09", to: "2026-12-09" }]);
  const span = [{ from: "2026-12-30", to: "2027-01-02" }];
  assert.deepEqual(setDayOff(span, "2026-12-31", true), span);
  assert.deepEqual(setDayOff(span, "2026-12-31", false), [{ from: "2026-12-30", to: "2026-12-30" }, { from: "2027-01-01", to: "2027-01-02" }]);
  assert.deepEqual(setDayOff(span, "2026-12-30", false), [{ from: "2026-12-31", to: "2027-01-02" }]);
  assert.deepEqual(setDayOff([{ from: "2026-12-09", to: "2026-12-09" }], "2026-12-09", false), []);
});

test("draftOf keeps the page's own fields and leaves out the switch and the photo", () => {
  const d: PageDraft = draftOf(page);
  assert.deepEqual(d, { handle: "tess-guitar", audience: "anyone", bio: "Hello", styles: ["Blues"], levels: ["Beginner"], tags: ["Ear training"] });
});

test("the offer form's Package: lessons, one price and the price per lesson worked out", () => {
  const draft = { ...emptyOffer(), kind: "package" as const, lessons: 5, price: "200" };
  const html = renderToStaticMarkup(<OfferForm draft={draft} canTakePayment={false} onChange={() => {}} error={null} />).replace(/&#x27;/g, "'");
  assert.ok(html.includes(W.lessonsLabel));
  assert.ok(html.includes(W.priceLabelPackage));
  assert.ok(html.includes(W.perLesson("$40")));
  assert.ok(html.includes(W.onceHelp.package));
  assert.equal(pricePerLesson({ kind: "package", lessons: 3, price: "100" }), "$33.33");
  assert.equal(pricePerLesson({ kind: "lesson", lessons: 1, price: "100" }), null);
  assert.equal(pricePerLesson({ kind: "package", lessons: 3, price: "0" }), null);
});

test("the offer form: a Pay here price under 50 cents says why, by the form; 0 and 50 cents go through", () => {
  const draft = (price: string, pay: "here" | "teacher" = "here") => ({ ...emptyOffer(), name: "Trial", prices: { ...emptyOffer().prices, 45: price }, pay });
  assert.deepEqual(offerInput(draft("0.49")), { ok: false, error: W.payHereMin });
  assert.deepEqual(offerInput(draft("0.01")), { ok: false, error: W.payHereMin });
  assert.ok(offerInput(draft("0.50")).ok);
  assert.ok(offerInput(draft("0")).ok);
  assert.ok(offerInput(draft("0.49", "teacher")).ok);
  const html = renderToStaticMarkup(<OfferForm draft={draft("0.49")} canTakePayment onChange={noop} error={W.payHereMin} />).replace(/&#x27;/g, "'");
  assert.match(html, /role="alert"/);
  assert.ok(html.includes(W.payHereMin));
});

test("the offer form: a single lesson sends each ticked length with its price, shortest first; none ticked or a bad price says what to fix", () => {
  const base = { ...emptyOffer(), name: "Guitar lesson" };
  const r = offerInput({ ...base, prices: { 30: "35", 45: null, 60: "60", 90: null } });
  assert.ok(r.ok);
  assert.deepEqual(r.offer.lengths, [{ minutes: 30, priceCents: 3500 }, { minutes: 60, priceCents: 6000 }]);
  assert.deepEqual(offerInput({ ...base, prices: { 30: null, 45: null, 60: null, 90: null } }), { ok: false, error: W.lengthsMissing });
  assert.deepEqual(offerInput({ ...base, prices: { 30: null, 45: null, 60: "abc", 90: null } }), { ok: false, error: W.priceBadFor(60) });
  const pkg = offerInput({ ...base, kind: "package", lessons: 5, minutes: 60, price: "200" });
  assert.ok(pkg.ok);
  assert.deepEqual(pkg.offer.lengths, [{ minutes: 60, priceCents: 20000 }]);
});
