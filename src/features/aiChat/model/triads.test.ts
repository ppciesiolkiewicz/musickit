import { test } from "node:test";
import assert from "node:assert/strict";
import { readTriadsQuery, triadsPageView, triadsQuery, TRIADS_DEFAULT, type TriadsView } from "./triads";
import { aiPrompt, viewHref } from "./view";

const read = (q: string) => {
  const p = new URLSearchParams(q);
  return readTriadsQuery((n) => p.get(n));
};

test("reads a view from the address, and leaves out what it can't read", () => {
  assert.deepEqual(read("root=f-sharp&quality=min&strings=432,321"), { view: { root: 6, quality: "min", strings: ["432", "321"] }, ignored: [] });
  assert.deepEqual(read("root=Bb&strings=3-2-1"), { view: { root: 10, strings: ["321"] }, ignored: [] });
  assert.deepEqual(read("root=h&quality=sus&strings=999"), { view: {}, ignored: ['root "h"', 'quality "sus"', 'strings "999"'] });
  assert.deepEqual(read(""), { view: {}, ignored: [] });
});

test("the default view is the bare path, and a view's query reads back to itself", () => {
  assert.deepEqual(triadsQuery(TRIADS_DEFAULT), {});
  assert.equal(viewHref("/theory/triads", triadsQuery(TRIADS_DEFAULT)), "/theory/triads");
  const v: TriadsView = { root: 7, quality: "min", strings: ["321", "432"] };
  const q = triadsQuery(v);
  assert.equal(viewHref("/theory/triads", q), "/theory/triads?root=g&quality=min&strings=432,321");
  assert.deepEqual(read(new URLSearchParams(q).toString()).view, { root: 7, quality: "min", strings: ["432", "321"] });
});

test("the facts are the shapes the page draws: C major on strings 3-2-1", () => {
  const facts = triadsPageView({ root: 0, quality: "maj", strings: ["321"] }).facts;
  assert.equal(facts[0], "The chord: C (major), notes C E G (root, 3rd, 5th).");
  // the open C chord's top three strings are 0-1-0 (G C E), a 2nd inversion
  assert.ok(facts.some((f) => f.startsWith("Strings 3-2-1 (G B e), 2nd inversion:") && f.includes("0-1-0 (G C E)")), facts.join("\n"));
  assert.ok(facts.some((f) => f.startsWith("Strings 3-2-1 (G B e), root position:") && f.includes("5-5-3 (C E G)")), facts.join("\n"));
});

test("notes are spelled for the chord: B♭ minor has D♭, not C♯", () => {
  assert.match(triadsPageView({ root: 10, quality: "min", strings: ["321"] }).facts[0], /notes B♭ D♭ F/);
});

test("the prompt holds the link to the view, its facts and the parameters", () => {
  const p = aiPrompt(triadsPageView({ root: 9, quality: "min", strings: ["321"] }));
  assert.match(p, /What I see now: https:\/\/attunr\.app\/theory\/triads\?root=a&quality=min&strings=321/);
  assert.match(p, /notes A C E/);
  assert.match(p, /- quality: the kind of triad\. Values: maj, min, dim, aug/);
});
