import assert from "node:assert/strict";
import { test } from "node:test";
import { CLIENT_WORDS, deleteOffer, fetchSetup, postOffer, postPhoto, postUndo, putAvailability, putOffer, putOfferOrder, putPage } from "./client";
import { defaultAvailability } from "./model/availability";
import type { PageSettings } from "./model/types";

const answer = (status: number, body: unknown): typeof fetch => (async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })) as typeof fetch;
const setup = { page: null, offers: [], availability: defaultAvailability("UTC"), canTakePayment: false, aiChange: null, outside: 0 };
const offer = { kind: "lesson", name: "One", description: "", minutes: 30, lessons: 1, priceCents: 0, pay: "teacher", once: false, enabled: true } as const;

test("fetchSetup reads the set-up; another shape is a failure", async () => {
  assert.deepEqual(await fetchSetup(answer(200, setup)), { ok: true, ...setup });
  assert.deepEqual(await fetchSetup(answer(200, { page: null })), { ok: false, code: "failed", error: CLIENT_WORDS.failed });
  assert.equal((await fetchSetup(answer(200, { ...setup, outside: "x" }))).ok, false);
});

test("a route's error keeps its code and words; 401 and no network get the page's", async () => {
  assert.deepEqual(await putPage({} as never, answer(409, { error: "Taken.", code: "handle-taken" })), { ok: false, code: "handle-taken", error: "Taken." });
  assert.equal(((await fetchSetup(answer(401, { error: "x" }))) as { code: string }).code, "logged-out");
  assert.deepEqual(await fetchSetup((async () => { throw new TypeError("fetch failed"); }) as typeof fetch), { ok: false, code: "offline", error: CLIENT_WORDS.offline });
  assert.equal(((await fetchSetup(answer(409, { error: "account-changed", code: "account-changed" }))) as { code: string }).code, "account-changed");
});

test("each call sends the right method, path and body, with a timeout", async () => {
  const seen: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    seen.push({ url, init });
    return new Response(JSON.stringify(setup), { status: 200 });
  }) as unknown as typeof fetch;
  const page: PageSettings = { handle: "tess", enabled: false, audience: "anyone", photoUrl: null, bio: "", styles: [], levels: [], tags: [] };
  assert.equal((await putPage({ ...page, zone: "UTC" }, f)).ok, true);
  assert.equal((await postOffer(offer, f)).ok, true);
  assert.equal((await putOffer("a b", offer, f)).ok, true);
  assert.equal((await deleteOffer("a b", f)).ok, true);
  assert.equal((await putAvailability(setup.availability, f)).ok, true);
  assert.equal((await postUndo(f)).ok, true);
  const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], "me.jpg", { type: "image/jpeg" });
  assert.equal((await postPhoto(file, "Australia/Perth", f)).ok, true);
  assert.equal((await putOfferOrder(["b", "a"], f)).ok, true);
  assert.deepEqual(seen.map((s) => [s.init.method, s.url]), [
    ["PUT", "/api/booking/page"], ["POST", "/api/booking/offers"], ["PUT", "/api/booking/offers/a%20b"], ["DELETE", "/api/booking/offers/a%20b"],
    ["PUT", "/api/booking/availability"], ["POST", "/api/booking/availability/undo"], ["POST", "/api/booking/photo"], ["PUT", "/api/booking/offers/order"],
  ]);
  assert.equal((seen[6].init.body as FormData).get("zone"), "Australia/Perth", "the photo carries the device's zone for a first visit");
  assert.deepEqual(JSON.parse(String(seen[7].init.body)), { ids: ["b", "a"] });
  assert.deepEqual(JSON.parse(String(seen[0].init.body)), { ...page, zone: "UTC" });
  assert.ok(seen.every((s) => s.init.signal));
  assert.ok(seen[6].init.body instanceof FormData, "the photo goes as a form");
  assert.equal(new Headers(seen[6].init.headers).get("content-type"), null, "the browser sets the form's boundary");
});
