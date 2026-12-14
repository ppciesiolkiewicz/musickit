// Builds the attunr overlay for Ultimate Guitar tab pages into the browser extensions that carry it:
// scripts/ug-theory/entry.ts becomes theory.js (window.MusickitTheory), and overlay.js is copied as it is.
// The extensions live next to this repo: ../attunr-ug (public: theory, reader view, autoscroll) and
// ../ug-saved-tabs-export (private: saving tabs, plus the same overlay). Pass other folders as arguments.
//   npm run ug-theory [-- ../attunr-ug ../ug-saved-tabs-export]
// The public one (attunr-ug) is then zipped into public/downloads/attunr-ug.zip, the file the /learn article
// on it offers for download. The private one is never zipped.
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const given = process.argv.slice(2);
const dirs = (given.length ? given : ["../../../attunr-ug", "../../../ug-saved-tabs-export"].map((d) => path.join(here, d))).map((d) =>
  path.resolve(d),
);

const found = dirs.filter((d) => {
  const ok = existsSync(path.join(d, "manifest.json"));
  if (!ok) console.warn(`ug-theory: skipped ${d} (no manifest.json)`);
  return ok;
});
if (!found.length) {
  console.error("ug-theory: no extension to build into");
  process.exit(1);
}

for (const dir of found) {
  await build({
    entryPoints: [path.join(here, "entry.ts")],
    outfile: path.join(dir, "theory.js"),
    bundle: true,
    format: "iife",
    globalName: "MusickitTheory",
    platform: "browser",
    target: "chrome120",
    minify: false, // readable: the article and the README tell people to read the code before installing it
    legalComments: "none",
    banner: { js: "// Built from musickit scripts/ug-theory/entry.ts by `npm run ug-theory`. Don't edit: rebuild." },
  });
  copyFileSync(path.join(here, "overlay.js"), path.join(dir, "overlay.js"));
  console.log(`wrote ${dir}/theory.js and overlay.js`);
}

const pub = found.find((d) => path.basename(d) === "attunr-ug");
if (pub) {
  const out = path.join(here, "../../public/downloads/attunr-ug.zip");
  mkdirSync(path.dirname(out), { recursive: true });
  rmSync(out, { force: true });
  // From the folder's parent, so the zip unpacks to one attunr-ug folder, the one Chrome's Load unpacked asks for.
  execFileSync("zip", ["-rqX", out, "attunr-ug", "-x", "*/.DS_Store", "*/.*"], { cwd: path.dirname(pub) });
  console.log(`wrote ${path.relative(process.cwd(), out)}`);
}
