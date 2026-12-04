import { test } from "node:test";
import assert from "node:assert/strict";
import { promptParts, type PromptPart } from "@/features/plan/model/prompt";
import { DEFAULT_ANSWERS } from "@/features/plan/intake/answers";
import { chunkAnchor, compactChars, hashPartId, partChunks, promptOutline } from "./outline";

const parts = promptParts(DEFAULT_ANSWERS, []);
const p = (id: string, group: PromptPart["group"], text: string): PromptPart => ({ id, label: id, kind: "rules", group, text });

test("chunks: cut at headings, and joined they give the text back", () => {
  const text = "before\n## One\na\n### Two\nb\n\n### Two\nc";
  const chunks = partChunks(text);
  assert.deepEqual(chunks.map((c) => [c.heading, c.level, c.slug]), [[undefined, 0, "top"], ["One", 2, "one"], ["Two", 3, "two"], ["Two", 3, "two-2"]]);
  assert.equal(chunks.map((c) => c.text).join("\n"), text);
  for (const part of parts) assert.equal(partChunks(part.text).map((c) => c.text).join("\n"), part.text, part.id);
});

test("chunks: text without a heading is one chunk, empty text none", () => {
  assert.deepEqual(partChunks("just text\nmore"), [{ heading: undefined, level: 0, slug: "top", text: "just text\nmore" }]);
  assert.deepEqual(partChunks("# not cut at one hash"), [{ heading: undefined, level: 0, slug: "top", text: "# not cut at one hash" }]);
});

test("outline: every part once, in order, in sections that change with the group", () => {
  const outline = promptOutline(parts, {});
  assert.deepEqual(outline.flatMap((s) => s.parts.map((x) => x.id)), parts.map((x) => x.id));
  assert.deepEqual(outline.map((s) => s.key), ["plan", "build", "word", "plan-2"]);
  assert.equal(new Set(outline.map((s) => s.title)).size, outline.length);
  const share = outline.reduce((n, s) => n + s.share, 0);
  assert.ok(Math.abs(share - 1) < 1e-9);
});

test("outline: an off part counts for nothing, an edited one by its new text", () => {
  const list = [p("a", "plan", "1234"), p("b", "build", "## B\nxx\n### Inside\ny"), p("c", "build", "12")];
  const [plan, build] = promptOutline(list, { a: { text: "12" }, c: { off: true } });
  assert.deepEqual([plan.parts[0].chars, plan.parts[0].edited, plan.chars], [2, true, 2]);
  assert.deepEqual([build.parts[1].off, build.parts[1].share], [true, 0]);
  assert.equal(build.chars, list[1].text.length);
  // the heading that opens the part is its title, not listed again
  assert.deepEqual(build.parts[0].headings, [{ heading: "Inside", level: 3, slug: "inside" }]);
});

test("anchors and sizes", () => {
  assert.equal(hashPartId("#part-how-to-plan"), "how-to-plan");
  assert.equal(hashPartId(`#${chunkAnchor("wording", "words")}`), "wording");
  assert.equal(hashPartId("#other"), null);
  assert.deepEqual([357, 2807, 65064].map(compactChars), ["357", "2.8k", "65k"]);
});
