import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scanFile, stripComments, unnamed, viewRows, type ViewTag } from "./viewTags";
import { scanSrcViewTags } from "./viewTagsScan";

test("reads a Tier's min, what and force, across lines", () => {
  const src = `const a: Record<Tier, number> = {};\n<Tier min="standard" force={x.some((t) => t > 1)}\n  what="Labels row">\n  <LabelsRow />\n</Tier>`;
  assert.deepEqual(scanFile("f.tsx", src), [{ file: "f.tsx", line: 2, min: "standard", what: "Labels row", force: "x.some((t) => t > 1)" }]);
});

test("reads useLevelAtLeast's arguments; the definition and comments are not tags", () => {
  const src = [
    "export function useLevelAtLeast(min: Level, what: string, force = false) {}",
    "// useLevelAtLeast(\"advanced\", \"Old\")",
    "const a = useLevelAtLeast(\"advanced\", \"A4 calibration\", choice.a4 !== f(1, 2));",
    "const b = useLevelAtLeast('standard', 'Mute');",
    "const url = \"https://x\"; const c = useLevelAtLeast(min, label);",
  ].join("\n");
  assert.deepEqual(scanFile("f.ts", src), [
    { file: "f.ts", line: 3, min: "advanced", what: "A4 calibration", force: "choice.a4 !== f(1, 2)" },
    { file: "f.ts", line: 4, min: "standard", what: "Mute", force: null },
    { file: "f.ts", line: 5, min: null, what: null, force: null },
  ]);
});

test("stripComments keeps strings and line breaks", () => {
  assert.equal(stripComments(`a // b\n"//c" /* d\ne */ f`), `a     \n"//c"     \n     f`);
});

test("rows: a tag under its view, a forced one also under Simple", () => {
  const t = (min: ViewTag["min"], what: string, force: string | null = null): ViewTag => ({ file: "f", line: 1, min, what, force });
  const [row] = viewRows([t("standard", "Labels"), t("advanced", "Root", "on"), t("standard", "Loop")]);
  assert.deepEqual([row.simple, row.standard, row.advanced].map((c) => c.map((x) => x.what)), [["Root"], ["Labels", "Loop"], ["Root"]]);
});

test("every view tag in src has a literal min and what, and viewTags.json is up to date (npm run view-tags)", () => {
  const tags = scanSrcViewTags();
  assert.deepEqual(unnamed(tags).map((t) => `${t.file}:${t.line}`), []);
  assert.deepEqual(JSON.parse(readFileSync("src/features/guide/viewTags.json", "utf8")), tags);
});
