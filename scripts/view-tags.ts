/**
 * Writes src/features/guide/viewTags.json: every view tag in src (`<Tier>`, `useLevelAtLeast`), for /admin/content/views.
 * Run after adding, naming or moving one; src/features/guide/viewTags.test.ts fails while the file is out of date.
 *
 *   npm run view-tags
 */
import { writeFileSync } from "node:fs";
import { unnamed } from "../src/features/guide/viewTags";
import { scanSrcViewTags } from "../src/features/guide/viewTagsScan";

const tags = scanSrcViewTags();
writeFileSync("src/features/guide/viewTags.json", JSON.stringify(tags, null, 1) + "\n");
const bad = unnamed(tags);
console.log(`${tags.length} view tags written to src/features/guide/viewTags.json`);
if (bad.length) {
  console.error(`${bad.length} without a literal min and what:\n${bad.map((t) => `  ${t.file}:${t.line}`).join("\n")}`);
  process.exit(1);
}
