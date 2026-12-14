// Builds the attunr overlay for Ultimate Guitar tab pages into the browser extensions that carry it:
// scripts/ug-theory/entry.ts becomes theory.js (window.MusickitTheory); overlay.js and early.js are copied as they are.
// The extensions live next to this repo: ../music-theory-for-ultimate-guitar/extension (public, on GitHub:
// theory, reader view, autoscroll) and ../ug-saved-tabs-export (private: saving tabs, plus the same overlay).
// Pass other folders as arguments.
//   npm run ug-theory [-- ../music-theory-for-ultimate-guitar/extension ../ug-saved-tabs-export]
// Nothing is zipped here: the public repo's Release workflow builds, attests and publishes its zip from a version tag,
// and the /learn article links to that release.
import { build } from "esbuild";
import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const given = process.argv.slice(2);
const dirs = (given.length ? given : ["../../../music-theory-for-ultimate-guitar/extension", "../../../ug-saved-tabs-export"].map((d) => path.join(here, d))).map((d) =>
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
  for (const f of ["overlay.js", "early.js"]) copyFileSync(path.join(here, f), path.join(dir, f));
  console.log(`wrote ${dir}/theory.js, overlay.js and early.js`);
}

