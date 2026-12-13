// Builds scripts/ug-theory/entry.ts into the UG tabs extension as theory.js (window.MusickitTheory).
// The extension lives next to this repo; pass another folder as the first argument.
//   npm run ug-theory [-- ../ug-saved-tabs-export]
import { build } from "esbuild";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const extDir = path.resolve(process.argv[2] ?? path.join(here, "../../../ug-saved-tabs-export"));
if (!existsSync(path.join(extDir, "manifest.json"))) {
  console.error(`ug-theory: no extension at ${extDir} (no manifest.json)`);
  process.exit(1);
}

const out = path.join(extDir, "theory.js");
await build({
  entryPoints: [path.join(here, "entry.ts")],
  outfile: out,
  bundle: true,
  format: "iife",
  globalName: "MusickitTheory",
  platform: "browser",
  target: "chrome120",
  minify: true,
  legalComments: "none",
  banner: { js: "// Built from musickit scripts/ug-theory/entry.ts by `npm run ug-theory`. Don't edit: rebuild." },
});
console.log(`wrote ${out}`);
