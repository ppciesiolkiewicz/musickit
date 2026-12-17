import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { BRAND_GROUPS, downloadName } from "./brandPictures";

const BRAND = join(process.cwd(), "brand");

test("the page lists every picture in brand/, and nothing else", () => {
  const onDisk = readdirSync(BRAND, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) => readdirSync(join(BRAND, d.name)).filter((f) => !f.startsWith(".")).map((f) => `${d.name}/${f}`))
    .sort();
  const listed = BRAND_GROUPS.flatMap((g) => g.pictures.map((p) => p.path)).sort();
  assert.deepEqual(listed, onDisk);
});

test("downloads are named for the brand and the place", () => {
  assert.equal(downloadName("instagram/profile.png"), "attunr-instagram-profile.png");
  assert.equal(downloadName("logo/logo-dark.svg"), "attunr-logo-dark.svg");
  assert.equal(downloadName("mark/favicon.ico"), "attunr-mark-favicon.ico");
  assert.equal(downloadName("mark/mark.svg"), "attunr-mark.svg");
});
