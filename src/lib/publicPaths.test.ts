import { test } from "node:test";
import assert from "node:assert/strict";
import { isMarketingPath, isOpenCoursePath, isFreeAccountPath, isOpenToolPath, isPreviewToolPath, isPublicPath, loginHref } from "./publicPaths";

const PUBLIC = [
  "/", "/schools", "/faq", "/terms", "/privacy", "/demo", "/demo/guitar-beginner", "/login", "/login/confirm", "/claim",
  "/kickstarter", "/landing-1", "/intro", "/teachers/video/render", "/api/auth/session", "/_next/static/x.js",
  "/favicon.ico", "/icon.png", "/logo.png", "/opengraph-image", "/theory/scales/opengraph-image", "/robots.txt",
  "/sitemap.xml", "/instruments/piano/a.mp3", "/images/teacher.webp", "/admin/dev", "/admin/content/stories", "/admin", "/admin/messages",
];
const GATED = [
  "/plan", "/theoryx", "/theory-notes", "/tunerx", "/looperx", "/coursex", "/note/x", "/account", "/teachers/studio",
  "/schools-x", "/demox", "/dev", "/devx", "/adminx", "/cheatsheet", "/welcome", "/claimx",
];

test("marketing pages, sign-in, demos, APIs and files are public", () => {
  for (const p of PUBLIC) assert.equal(isPublicPath(p), true, p);
});

test("the course is public, with the app's bar", () => {
  for (const p of ["/course", "/course/1", "/course/1/intervals"]) {
    assert.equal(isPublicPath(p), true, p);
    assert.equal(isMarketingPath(p), false, p);
  }
});

test("the app needs a login", () => {
  for (const p of GATED) assert.equal(isPublicPath(p), false, p);
});

test("marketing paths are the public pages a visitor reads, not files or APIs", () => {
  for (const p of ["/", "/schools", "/faq", "/terms", "/privacy", "/learn", "/learn/pitch-matching-exercises", "/about", "/demo", "/demo/voice-beginner", "/login", "/kickstarter", "/landing-1", "/intro", "/claim", "/reminders/off", "/online-looper", "/music-theory-extension-for-ultimate-guitar"]) assert.equal(isMarketingPath(p), true, p);
  for (const p of ["/plan", "/practice", "/api/auth/session", "/teachers/video/render", "/account"]) assert.equal(isMarketingPath(p), false, p);
});

test("the open tools and the pages under them are public, with the app's bar", () => {
  for (const p of ["/theory/scales", "/theory/scales/dorian/d", "/theory/chords", "/theory/caged", "/theory/triads", "/theory/double-stops", "/tuner", "/theory/metronome-drone", "/looper"]) {
    assert.equal(isPublicPath(p), true, p);
    assert.equal(isOpenToolPath(p), true, p);
    assert.equal(isMarketingPath(p), false, p);
  }
  for (const p of ["/theory/arpeggios", "/theory/singing", "/course", "/theory"]) assert.equal(isOpenToolPath(p), false, p);
});

test("the paid tools under /theory are a public preview, not free-account pages", () => {
  for (const p of ["/theory/notes", "/theory/arpeggios", "/theory/singing/runs", "/theory/scalesx", "/theory/cheatsheet"]) {
    assert.equal(isPublicPath(p), true, p);
    assert.equal(isPreviewToolPath(p), true, p);
    assert.equal(isFreeAccountPath(p), false, p);
    assert.equal(isOpenToolPath(p), false, p);
  }
  for (const p of ["/theory/scales", "/theory/scales/dorian/d", "/theory/caged", "/tuner", "/plan", "/theoryx", "/theory/scales/opengraph-image"]) assert.equal(isPreviewToolPath(p), false, p);
});

test("the Practice page is public, with the app's bar", () => {
  assert.equal(isPublicPath("/practice"), true);
  assert.equal(isMarketingPath("/practice"), false);
  assert.equal(isOpenToolPath("/practice"), false);
  assert.equal(isPublicPath("/practicex"), false);
});

test("the login link carries where to come back to", () => {
  assert.equal(loginHref("/plan?day=2"), "/login?next=%2Fplan%3Fday%3D2");
  assert.equal(loginHref("/practice"), "/login?next=%2Fpractice");
});

test("files in public/ with no extension and Vercel's own paths are public", () => {
  for (const p of ["/models/crepe/group1-shard1of1", "/models/crepe/model.json", "/videos/x", "/intro/scene1", "/_vercel/insights/view", "/_vercel/insights/event"]) assert.equal(isPublicPath(p), true, p);
});

test("a shared note's page is public; the notes creator and other notes pages are not", () => {
  assert.equal(isPublicPath("/notes/shared/abc"), true);
  assert.equal(isPublicPath("/notes/shared/abc_-123"), true);
  assert.equal(isPublicPath("/notes"), false);
  assert.equal(isPublicPath("/notes/sharedx"), false);
  assert.equal(isMarketingPath("/notes/shared/abc"), false);
});

test("a teacher invite is public: it logs the visitor in on the page", () => {
  assert.equal(isPublicPath("/join/abc_-1"), true);
  assert.equal(isPublicPath("/joinx"), false);
  assert.equal(isMarketingPath("/join/abc"), false);
});

test("a booking page and the booking sign-in link are public; the teacher's /booking and the booker's /bookings need a login", () => {
  assert.equal(isPublicPath("/book/tess-guitar"), true);
  assert.equal(isPublicPath("/bookings/open"), true);
  assert.equal(isPublicPath("/booking"), false);
  assert.equal(isPublicPath("/bookings"), false);
  assert.equal(isPublicPath("/bookingsx"), false);
  assert.equal(isMarketingPath("/book/tess-guitar"), false);
});

test("a plan invite needs a login: it shows nothing of the plan before", () => {
  assert.equal(isPublicPath("/plan/invite/abc"), false);
});

test("the course is open, but not one of the tools", () => {
  for (const p of ["/course", "/course/start-here"]) assert.equal(isOpenCoursePath(p), true, p);
  for (const p of ["/coursex", "/looper", "/"]) assert.equal(isOpenCoursePath(p), false, p);
});

test("a free account: the open tools, the course, its own pages and the hub are free; the paid tools are not", () => {
  for (const p of ["/theory/scales/dorian/d", "/tuner", "/course/1/x", "/account/subscription", "/feedback", "/plan/invite/abc", "/bookings", "/practice", "/notes/shared/x", "/join/x", "/", "/learn/x", "/faq"]) assert.equal(isFreeAccountPath(p), true, p);
  for (const p of ["/plan", "/plan/today", "/theory/ears", "/teachers/studio", "/note/x", "/creator", "/cheatsheet", "/theory/scalesx", "/planx"]) assert.equal(isFreeAccountPath(p), false, p);
});
