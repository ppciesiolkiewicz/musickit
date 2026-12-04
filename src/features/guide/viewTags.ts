import { isLevel, type Level } from "./levels";

/**
 * Every view tag in the code: each `<Tier min what force>` and `useLevelAtLeast(min, what, force)`, read from the source
 * text. /admin/content/views draws them as what each view adds; `viewTags.json` holds the scan (`npm run view-tags`
 * writes it, and a test fails when it is out of date or a tag has no literal `min` and `what`).
 */
export type ViewTag = {
  /** repo-relative path */
  file: string;
  line: number;
  /** null when `min` is not a string literal */
  min: Level | null;
  /** the control's label on the screen; null when `what` is not a string literal */
  what: string | null;
  /** the code that keeps it in view below `min`, as written; null when there is none */
  force: string | null;
};

/** The source with comments blanked out (strings kept, line breaks kept), so a tag named in a comment is not counted. */
export function stripComments(src: string): string {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const next = src[i + 1];
    if (c === "/" && next === "/") {
      while (i < src.length && src[i] !== "\n") { out += " "; i++; }
    } else if (c === "/" && next === "*") {
      const end = src.indexOf("*/", i + 2);
      const stop = end < 0 ? src.length : end + 2;
      for (; i < stop; i++) out += src[i] === "\n" ? "\n" : " ";
    } else if (c === '"' || c === "'" || c === "`") {
      out += c;
      i++;
      while (i < src.length && src[i] !== c) {
        if (src[i] === "\\") { out += src[i++]; }
        out += src[i++];
      }
      if (i < src.length) out += src[i++];
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

/** The index just past the bracket that closes the one opened at `open` (strings skipped). */
function closeOf(src: string, open: number): number {
  const pairs: Record<string, string> = { "(": ")", "{": "}", "[": "]" };
  const stack: string[] = [];
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'" || c === "`") {
      i++;
      while (i < src.length && src[i] !== c) { if (src[i] === "\\") i++; i++; }
    } else if (pairs[c]) stack.push(pairs[c]);
    else if (c === stack[stack.length - 1]) {
      stack.pop();
      if (!stack.length) return i + 1;
    }
  }
  return src.length;
}

/** Top-level comma-separated parts of `src` (brackets and strings kept whole), trimmed. */
function splitArgs(src: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "(" || c === "{" || c === "[" || c === '"' || c === "'" || c === "`") i = (c === "(" || c === "{" || c === "[" ? closeOf(src, i) : closeString(src, i)) - 1;
    else if (c === ",") { out.push(src.slice(start, i).trim()); start = i + 1; }
  }
  const last = src.slice(start).trim();
  if (last) out.push(last);
  return out;
}

function closeString(src: string, open: number): number {
  const q = src[open];
  let i = open + 1;
  while (i < src.length && src[i] !== q) { if (src[i] === "\\") i++; i++; }
  return i + 1;
}

/** A string literal's text, or null when `code` is not one. */
function literal(code: string | undefined): string | null {
  const m = code?.match(/^(["'`])((?:\\.|(?!\1)[\s\S])*)\1$/);
  return m && !(m[1] === "`" && m[2].includes("${")) ? m[2].replace(/\\(.)/g, "$1") : null;
}

const lineAt = (src: string, i: number) => src.slice(0, i).split("\n").length;
const level = (s: string | null): Level | null => (isLevel(s) ? s : null);

/** The JSX attributes of an opening tag's text (after the tag name, before `>`): name → its code (`"x"` or the braces' inside). */
function attrs(src: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([A-Za-z]+)\s*=\s*/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    const at = m.index + m[0].length;
    const c = src[at];
    if (c === "{") {
      const end = closeOf(src, at);
      out[m[1]] = src.slice(at + 1, end - 1).trim();
      re.lastIndex = end;
    } else if (c === '"' || c === "'") {
      const end = closeString(src, at);
      out[m[1]] = src.slice(at, end);
      re.lastIndex = end;
    }
  }
  return out;
}

/** The view tags in one file's source. */
export function scanFile(file: string, source: string): ViewTag[] {
  const src = stripComments(source);
  const tags: ViewTag[] = [];
  for (const m of src.matchAll(/<Tier\s/g)) {
    let i = m.index + m[0].length;
    // the opening tag ends at the first `>` outside braces and strings
    while (i < src.length && src[i] !== ">") {
      const c = src[i];
      if (c === "{") i = closeOf(src, i);
      else if (c === '"' || c === "'") i = closeString(src, i);
      else i++;
    }
    const a = attrs(src.slice(m.index + m[0].length, i));
    tags.push({ file, line: lineAt(src, m.index), min: level(literal(a.min) ?? null), what: literal(a.what), force: a.force ?? null });
  }
  for (const m of src.matchAll(/(?<![\w.])useLevelAtLeast\s*\(/g)) {
    if (/function\s+$/.test(src.slice(Math.max(0, m.index - 20), m.index))) continue;
    const open = m.index + m[0].length - 1;
    const [min, what, force] = splitArgs(src.slice(open + 1, closeOf(src, open) - 1));
    tags.push({ file, line: lineAt(src, m.index), min: level(literal(min)), what: literal(what), force: force ?? null });
  }
  return tags.sort((x, y) => x.line - y.line);
}

/** Every file's view tags, by path then line. */
export function scanViewTags(sources: Record<string, string>): ViewTag[] {
  return Object.keys(sources).sort().flatMap((f) => scanFile(f, sources[f]));
}

/** The tags a person can't read off the page: no literal `min` or no literal `what`. */
export const unnamed = (tags: ViewTag[]): ViewTag[] => tags.filter((t) => !t.min || !t.what);

/** One file's tags, as /admin/content/views draws a row: what each view adds, and what Simple keeps while it is set. */
export type ViewRow = { file: string; simple: ViewTag[]; standard: ViewTag[]; advanced: ViewTag[] };

/** Rows by file: a tag goes under its `min`; a tag with a `force` is also listed under Simple (and Standard, for an Advanced one). */
export function viewRows(tags: ViewTag[]): ViewRow[] {
  const rows = new Map<string, ViewRow>();
  for (const t of tags) {
    const row = rows.get(t.file) ?? { file: t.file, simple: [], standard: [], advanced: [] };
    rows.set(t.file, row);
    if (t.min === "advanced") row.advanced.push(t);
    else if (t.min === "standard") row.standard.push(t);
    if (t.force && t.min !== "simple") row.simple.push(t);
  }
  return [...rows.values()];
}

/** The folder a row is grouped under on the page: `src/components/chordKit/X.tsx` → `components/chordKit`. */
export const areaOf = (file: string): string => file.replace(/^src\//, "").split("/").slice(0, -1).slice(0, 3).join("/");
