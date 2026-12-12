import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CLASS_TEXT, bookingUrl, classInviteEmail, cleanClassText } from "./email";

const BOOK = "https://calendly.com/attunr/free-class";

test("the booking link comes from the setting, https only", () => {
  assert.equal(bookingUrl({ CALENDLY_CLASS_BOOKING_URL: ` ${BOOK} ` }), BOOK);
  assert.equal(bookingUrl({ CALENDLY_CLASS_BOOKING_URL: "http://calendly.com/x" }), null);
  assert.equal(bookingUrl({ CALENDLY_CLASS_BOOKING_URL: "not a link" }), null);
  assert.equal(bookingUrl({}), null);
});

test("a subscriber gets the refund line, anyone else the other line", () => {
  const paying = classInviteEmail({ name: "Ann", subscriptionStatus: "trialing" }, DEFAULT_CLASS_TEXT, BOOK, "https://attunr.app");
  assert.ok(paying.text.startsWith("Hi Ann,\n\nattunr is in early beta"));
  assert.ok(paying.text.includes(BOOK));
  assert.ok(paying.text.includes(DEFAULT_CLASS_TEXT.paying));
  assert.ok(!paying.text.includes(DEFAULT_CLASS_TEXT.other));
  const other = classInviteEmail({ name: "", subscriptionStatus: "canceled" }, DEFAULT_CLASS_TEXT, BOOK, "https://attunr.app");
  assert.ok(other.text.startsWith("Hi,\n\n"));
  assert.ok(other.text.includes(DEFAULT_CLASS_TEXT.other));
  assert.ok(!other.text.includes(DEFAULT_CLASS_TEXT.paying));
});

test("the message's paragraphs each become a row, escaped", () => {
  const words = { ...DEFAULT_CLASS_TEXT, message: "One <b>\n\nTwo" };
  const { html } = classInviteEmail({ name: "Ann", subscriptionStatus: null }, words, BOOK, "https://attunr.app");
  assert.ok(html.includes("One &lt;b&gt;</td>"));
  assert.ok(html.includes("Two</td>"));
  assert.ok(html.includes(`href="${BOOK}"`));
});

test("the words are trimmed, and a subject and message are needed", () => {
  const ok = cleanClassText({ ...DEFAULT_CLASS_TEXT, subject: "  Hi  ", other: "" });
  assert.ok(ok.ok && ok.text.subject === "Hi" && ok.text.other === "");
  const empty = cleanClassText({ ...DEFAULT_CLASS_TEXT, message: "  " });
  assert.deepEqual(empty, { ok: false, error: "Message is empty. Write it before you send." });
  const long = cleanClassText({ ...DEFAULT_CLASS_TEXT, subject: "x".repeat(121) });
  assert.equal(long.ok, false);
});
