import { test } from "node:test";
import assert from "node:assert/strict";
import { BRAND_TEXT, textLength } from "./brandText";

test("every text fits its platform's limit", () => {
  for (const g of BRAND_TEXT)
    for (const t of g.texts)
      if (t.limit) assert.ok(textLength(t.text) <= t.limit, `${g.title} ${t.label}: ${textLength(t.text)} > ${t.limit}`);
});

test("Instagram posts keep to five hashtags", () => {
  for (const t of BRAND_TEXT.find((g) => g.title === "Instagram")!.texts)
    assert.ok((t.text.match(/#\w+/g) ?? []).length <= 5, t.label);
});

test("length counts characters, not UTF-16 units", () => {
  assert.equal(textLength("in beta ↓"), 9);
  assert.equal(textLength("🎸"), 1);
});

test("each platform's text sits with its pictures", async () => {
  const { BRAND_GROUPS } = await import("../model/brandPictures");
  for (const g of BRAND_TEXT) {
    const pictures = BRAND_GROUPS.find((p) => p.title === g.title);
    assert.ok(pictures, g.title);
    const sections = new Set<string>(pictures.pictures.map((p) => p.section));
    for (const t of g.texts) assert.ok(sections.has(t.section), `${g.title} ${t.label}: no "${t.section}" pictures`);
  }
});

test("no text says attunr is free or in beta", () => {
  for (const g of BRAND_TEXT) for (const t of g.texts) assert.doesNotMatch(t.text, /\bfree\b|\bbeta\b/i, `${g.title} ${t.label}`);
});
