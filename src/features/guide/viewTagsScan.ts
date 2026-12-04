import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { scanViewTags, type ViewTag } from "./viewTags";

/** Files that hold the tag functions themselves, or the scanner: their mentions are not tags. */
const SKIP = new Set(["src/features/guide/Tier.tsx", "src/features/guide/viewTags.ts"]);

/** Node only (the script and the test): every view tag under `<root>/src`, as the files are on disk now. */
export function scanSrcViewTags(root = process.cwd()): ViewTag[] {
  const sources: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) {
        const rel = relative(root, p).split("\\").join("/");
        const text = readFileSync(p, "utf8");
        if (!SKIP.has(rel) && /\bTier\b|useLevelAtLeast/.test(text)) sources[rel] = text;
      }
    }
  };
  walk(join(root, "src"));
  return scanViewTags(sources);
}
