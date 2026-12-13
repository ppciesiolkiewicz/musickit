import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultAvailability } from "./availability";
import { canEnable, canTakePayment, cleanHandle, cleanOffer, cleanPage, photoPath, suggestHandle } from "./page";
import type { Offer, PageSettings } from "./types";

const page = (over: Record<string, unknown> = {}) => ({ handle: "jo-smith", enabled: true, audience: "anyone", photoUrl: null, bio: " Hi ", styles: ["Blues"], levels: ["Beginner"], tags: [], ...over });
const offer = (over: Record<string, unknown> = {}) => ({ kind: "lesson", name: "One lesson", description: "", lengths: [{ minutes: 45, priceCents: 6000 }], lessons: 1, pay: "teacher", once: false, enabled: true, ...over });

test("cleanHandle", () => {
  assert.equal(cleanHandle("Jo Smith!"), null);
  assert.equal(cleanHandle("jo-smith"), "jo-smith");
  assert.equal(cleanHandle("admin"), null);
  assert.equal(cleanHandle("ab"), null);
  assert.equal(cleanHandle("-jo"), null);
  assert.equal(cleanHandle("jo-"), null);
  assert.equal(cleanHandle("a".repeat(31)), null);
  assert.equal(cleanHandle(5), null);
});

test("suggestHandle", () => {
  assert.equal(suggestHandle("Jo Smith!"), "jo-smith");
  assert.ok(cleanHandle(suggestHandle("")));
  assert.ok(cleanHandle(suggestHandle("Admin")));
});

test("cleanPage", () => {
  const p = cleanPage(page({ styles: [" Blues ", "blues", "Jazz"], tags: [] }));
  assert.deepEqual(p?.styles, ["Blues", "Jazz"]);
  assert.equal(p?.bio, "Hi");
  assert.equal(cleanPage(page({ styles: Array.from({ length: 9 }, (_, i) => `s${i}`) })), null);
  assert.equal(cleanPage(page({ levels: ["Expert"] })), null);
  assert.equal(cleanPage(page({ audience: "nobody" })), null);
  assert.equal(cleanPage(page({ handle: "admin" })), null);
  assert.equal(cleanPage(null), null);
});

test("cleanPage: a photo is an https address or this site's photo path, nothing looser", () => {
  assert.equal(cleanPage(page({ photoUrl: "https://example.com/a.jpg" }))?.photoUrl, "https://example.com/a.jpg");
  assert.equal(cleanPage(page({ photoUrl: "/api/booking/photo/user-1?v=1700000000000" }))?.photoUrl, "/api/booking/photo/user-1?v=1700000000000");
  assert.equal(cleanPage(page({ photoUrl: photoPath("user-1", 5) }))?.photoUrl, "/api/booking/photo/user-1?v=5");
  for (const bad of ["/api/booking/photo/", "/api/booking/photo/a/b?v=1", "/api/booking/photo/a?v=x", "//example.com/api/booking/photo/a", "/other/photo", "http://example.com/a.jpg", "/api/booking/photo/a?v=1&x=2"]) {
    assert.equal(cleanPage(page({ photoUrl: bad })), null, bad);
  }
});

test("cleanOffer: a Pay here price from 1 to 49 cents is refused (Stripe's least in Australian dollars is 50 cents); 0 is a free lesson", () => {
  for (const kind of ["lesson", "package"] as const) {
    const o = (priceCents: number, pay = "here") => offer({ kind, lessons: kind === "package" ? 5 : 1, lengths: [{ minutes: 45, priceCents }], pay });
    assert.equal(cleanOffer(o(1)), null, `${kind} 1`);
    assert.equal(cleanOffer(o(49)), null, `${kind} 49`);
    assert.equal(cleanOffer(o(50))?.lengths[0].priceCents, 50, `${kind} 50`);
    assert.equal(cleanOffer(o(0))?.lengths[0].priceCents, 0, `${kind} free`);
    assert.equal(cleanOffer(o(49, "teacher"))?.lengths[0].priceCents, 49, `${kind} paid to the teacher`);
  }
});

test("cleanOffer", () => {
  assert.ok(cleanOffer(offer()));
  assert.equal(cleanOffer(offer({ lengths: [{ minutes: 50, priceCents: 0 }] })), null, "only 30, 45, 60 or 90 minutes");
  assert.equal(cleanOffer(offer({ lengths: [] })), null, "at least one length");
  assert.equal(cleanOffer(offer({ lengths: [{ minutes: 30, priceCents: 0 }, { minutes: 30, priceCents: 100 }] })), null, "each length once");
  assert.deepEqual(cleanOffer(offer({ lengths: [{ minutes: 60, priceCents: 6000 }, { minutes: 30, priceCents: 3500 }] }))?.lengths, [{ minutes: 30, priceCents: 3500 }, { minutes: 60, priceCents: 6000 }], "shortest first");
  assert.equal(cleanOffer(offer({ kind: "package", lessons: 5, lengths: [{ minutes: 30, priceCents: 0 }, { minutes: 60, priceCents: 0 }] })), null, "a package has one length");
  assert.equal(cleanOffer(offer({ kind: "package", lessons: 1 })), null);
  assert.equal(cleanOffer(offer({ lengths: [{ minutes: 45, priceCents: -1 }] })), null);
  assert.equal(cleanOffer(offer({ kind: "package", lessons: 5, once: true }))?.once, true, "an intro package can be bought once");
  assert.equal(cleanOffer(offer({ lessons: 2 })), null);
  assert.equal(cleanOffer(offer({ kind: "package", lessons: 5 }))?.lessons, 5);
});

test("canTakePayment: a listed full address, or it with a +tag; never the name part on another domain", () => {
  const env = { STRIPE_ENABLED: "true", BOOKING_PAY_HERE_EMAILS: "owner@example.com" };
  assert.equal(canTakePayment({ email: "owner@example.com" }, env), true);
  assert.equal(canTakePayment({ email: "Owner@Example.com " }, env), true);
  assert.equal(canTakePayment({ email: "owner+teacher@example.com" }, env), true);
  assert.equal(canTakePayment({ email: "owner@other.example" }, env), false);
  assert.equal(canTakePayment({ email: "owner+teacher@other.example" }, env), false);
  assert.equal(canTakePayment({ email: "someone@example.com" }, env), false);
  assert.equal(canTakePayment({ email: "xowner@example.com" }, env), false);
  assert.equal(canTakePayment({ email: "owner@example.com" }, { ...env, STRIPE_ENABLED: "" }), false);
  assert.equal(canTakePayment({ email: "owner@example.com" }, { STRIPE_ENABLED: "true" }), false);
  assert.equal(canTakePayment({ email: "owner@example.com" }, { STRIPE_ENABLED: "true", BOOKING_PAY_HERE_EMAILS: "" }), false);
  assert.equal(canTakePayment({ email: "b@example.com" }, { STRIPE_ENABLED: "true", BOOKING_PAY_HERE_EMAILS: "a@example.com, B@example.com" }), true);
  // a listed address with a tag matches only itself
  assert.equal(canTakePayment({ email: "owner@example.com" }, { STRIPE_ENABLED: "true", BOOKING_PAY_HERE_EMAILS: "owner+x@example.com" }), false);
});

test("canEnable", () => {
  const p = page() as unknown as PageSettings;
  const o = { id: "1", sort: 0, ...offer() } as unknown as Offer;
  const av = defaultAvailability("Australia/Sydney");
  const weekly = { ...av, weekly: { ...av.weekly, mon: [{ from: "09:00", to: "12:00" }] } };
  assert.equal(canEnable(p, [{ ...o, enabled: false }], weekly, "2026-12-02"), false);
  assert.equal(canEnable(p, [], weekly, "2026-12-02"), false);
  assert.equal(canEnable(p, [o], weekly, "2026-12-02"), true);
  assert.equal(canEnable(p, [o], av, "2026-12-02"), false);
  assert.equal(canEnable(p, [o], { ...av, extra: [{ date: "2026-12-01", from: "09:00", to: "10:00" }] }, "2026-12-02"), false);
  assert.equal(canEnable(p, [o], { ...av, extra: [{ date: "2026-12-02", from: "09:00", to: "10:00" }] }, "2026-12-02"), true);
  assert.equal(canEnable({ ...p, handle: "" }, [o], weekly, "2026-12-02"), false);
});
