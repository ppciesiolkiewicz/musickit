import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultAvailability } from "../model/availability";
import type { PageSettings } from "../model/types";
import { hoursBaseline, unsaved } from "./drafts";

const page: PageSettings = { handle: "tess", enabled: false, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [] };
const draft = { handle: "tess", audience: "anyone" as const, bio: "", styles: [], levels: [], tags: [] };
const utc = defaultAvailability("UTC");
const syd = defaultAvailability("Australia/Sydney");

test("a first visit with nothing touched is not unsaved, though its hours are in the device's zone and the server's in UTC", () => {
  const u = unsaved({ page: null, pageDraft: draft, firstPageDraft: draft, avDraft: syd, savedAv: utc, firstAv: syd });
  assert.deepEqual(u, { page: false, hours: false, any: false });
});

test("a first visit: an edit on either tab is unsaved", () => {
  assert.equal(unsaved({ page: null, pageDraft: { ...draft, bio: "Hi" }, firstPageDraft: draft, avDraft: syd, savedAv: utc, firstAv: syd }).any, true);
  const hours = unsaved({ page: null, pageDraft: draft, firstPageDraft: draft, avDraft: { ...syd, notice: 24 }, savedAv: utc, firstAv: syd });
  assert.deepEqual(hours, { page: false, hours: true, any: true });
});

test("with a page, both drafts compare against what is saved", () => {
  assert.equal(unsaved({ page, pageDraft: draft, firstPageDraft: null, avDraft: syd, savedAv: syd, firstAv: syd }).any, false);
  assert.deepEqual(unsaved({ page, pageDraft: draft, firstPageDraft: null, avDraft: syd, savedAv: utc, firstAv: syd }), { page: false, hours: true, any: true }, "the opening draft no longer counts");
  assert.equal(unsaved({ page, pageDraft: { ...draft, handle: "tess-2" }, firstPageDraft: null, avDraft: syd, savedAv: syd, firstAv: null }).page, true);
});

test("the hours baseline, which Discard changes goes back to: the opening draft before there is a page, the saved hours after", () => {
  assert.equal(hoursBaseline({ hasPage: false, savedAv: utc, firstAv: syd }), syd);
  assert.equal(hoursBaseline({ hasPage: true, savedAv: utc, firstAv: syd }), utc);
  assert.equal(hoursBaseline({ hasPage: false, savedAv: utc, firstAv: null }), utc);
});

test("hours read back with their keys in another order (Postgres jsonb) are not unsaved", () => {
  const reordered = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(syd).reverse()))) as typeof syd;
  reordered.weekly = Object.fromEntries(Object.entries(syd.weekly).reverse()) as typeof syd.weekly;
  assert.equal(unsaved({ page, pageDraft: draft, firstPageDraft: null, avDraft: syd, savedAv: reordered, firstAv: null }).hours, false);
  assert.equal(unsaved({ page, pageDraft: draft, firstPageDraft: null, avDraft: { ...syd, gap: syd.gap + 5 }, savedAv: reordered, firstAv: null }).hours, true);
});
