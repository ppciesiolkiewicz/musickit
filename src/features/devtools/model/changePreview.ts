/*
 * A change preview: what a set of content changes will look like, before any file is changed. An agent writes one JSON
 * file per set to `tmp/changes/<name>.json` (gitignored) and /admin/content/changes draws it, each change as what the page
 * says now beside what it will say, with the app's own exercise card and article blocks. The `change-preview` skill says
 * how to write one. Pure: the page's server part reads the files (`server/changePreviews.ts`).
 */

/** One piece of a side, as the file writes it. */
export type ChangePart =
  /** plain text, a paragraph per line; `~~words~~` are words that go, `++words++` words that are new */
  | { text: string }
  /** a seed block as it is on disk now, by its id: drawn as the player sees it */
  | { block: string }
  /** a whole seed block file as it will be (`{ exercise, choices, … }`): drawn as the player sees it */
  | { seed: Record<string, unknown> }
  /** article blocks (`ArticleBlock[]`, as in `src/features/articles/content`): drawn as /learn draws them */
  | { article: unknown[]; key?: string }
  /** a small table, the first row its headings */
  | { rows: string[][] };

export type ChangeSide = ChangePart | ChangePart[];

export interface ChangeItem {
  /** the page and the place on it: "/plan · A slow trill with two fingers" */
  where: string;
  /** what changes, in a few words */
  title: string;
  /** where the reader can open it as it is now, a path in the app: "/admin/content/library?item=<id>" for a seed block, "/learn/<slug>" for an article */
  link?: string;
  now?: ChangeSide;
  after?: ChangeSide;
  /** one or two sentences under the pair: what else it touches, what it needs */
  note?: string;
  /** true once the change is made in the files: the page marks it Applied. Left out while it waits for an answer */
  applied?: boolean;
}

export interface ChangePreview {
  title: string;
  /** the day it was written, YYYY-MM-DD */
  date: string;
  summary?: string;
  items: ChangeItem[];
  /** rules that change with it, one sentence each; `**bold**` leads */
  rules?: string[];
  /** where else the same fixes land */
  also?: { what: string; where: string; files: number }[];
  /** what was read one way and could be wrong: the reader answers these before the changes are made */
  questions?: string[];
}

export type ParsedChangePreview = { ok: true; preview: ChangePreview } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** A file name a preview may have: lowercase words joined by hyphens. Keeps the page from reading any other file. */
export const isChangeName = (name: string): boolean => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name);

function partError(p: unknown, at: string): string | null {
  if (!isObj(p)) return `${at}: a part is an object`;
  const kinds = ["text", "block", "seed", "article", "rows"].filter((k) => k in p);
  if (kinds.length !== 1) return `${at}: a part has exactly one of text, block, seed, article, rows`;
  if ("text" in p && !isStr(p.text)) return `${at}: text is a string`;
  if ("block" in p && !isStr(p.block)) return `${at}: block is a seed block id`;
  if ("seed" in p && !(isObj(p.seed) && isObj(p.seed.exercise) && Array.isArray(p.seed.choices))) return `${at}: seed is a whole seed block file, with exercise and choices`;
  if ("article" in p && !(Array.isArray(p.article) && p.article.every(isObj))) return `${at}: article is a list of article blocks`;
  if ("rows" in p && !(Array.isArray(p.rows) && p.rows.length > 0 && p.rows.every((r) => Array.isArray(r) && r.every((c) => typeof c === "string")))) return `${at}: rows is a list of rows of strings`;
  return null;
}

/** A side's parts as a list. */
export const partsOf = (side: ChangeSide | undefined): ChangePart[] => (side === undefined ? [] : Array.isArray(side) ? side : [side]);

/** Reads a preview file's JSON, saying what is wrong with it in words an agent can act on. */
export function parseChangePreview(raw: unknown): ParsedChangePreview {
  if (!isObj(raw)) return { ok: false, error: "The file is not a JSON object" };
  if (!isStr(raw.title)) return { ok: false, error: "title is missing" };
  if (!isStr(raw.date) || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return { ok: false, error: "date is YYYY-MM-DD" };
  if (!Array.isArray(raw.items) || raw.items.length === 0) return { ok: false, error: "items is a list with at least one change" };
  for (const [i, it] of raw.items.entries()) {
    const at = `items[${i}]`;
    if (!isObj(it) || !isStr(it.where) || !isStr(it.title)) return { ok: false, error: `${at}: where and title are needed` };
    if (it.link !== undefined && !(isStr(it.link) && /^\/(?!\/)/.test(it.link))) return { ok: false, error: `${at}: link is a path in the app, starting with "/"` };
    if (it.applied !== undefined && typeof it.applied !== "boolean") return { ok: false, error: `${at}: applied is true or false` };
    if (it.now === undefined && it.after === undefined) return { ok: false, error: `${at}: now or after is needed` };
    for (const side of ["now", "after"] as const) {
      for (const [j, p] of partsOf(it[side] as ChangeSide | undefined).entries()) {
        const e = partError(p, `${at}.${side}[${j}]`);
        if (e) return { ok: false, error: e };
      }
    }
  }
  for (const k of ["rules", "questions"] as const) {
    if (raw[k] !== undefined && !(Array.isArray(raw[k]) && (raw[k] as unknown[]).every(isStr))) return { ok: false, error: `${k} is a list of sentences` };
  }
  if (raw.also !== undefined && !(Array.isArray(raw.also) && raw.also.every((a) => isObj(a) && isStr(a.what) && isStr(a.where) && typeof a.files === "number"))) {
    return { ok: false, error: "also is a list of { what, where, files }" };
  }
  return { ok: true, preview: raw as unknown as ChangePreview };
}

/** A run of a text part: words that stay, go (`~~…~~`), are new (`++…++`) or lead (`**…**`). */
export interface ChangeRun {
  text: string;
  mark?: "gone" | "new" | "bold";
}

/** Splits a line of a text part into its runs. */
export function changeRuns(line: string): ChangeRun[] {
  const out: ChangeRun[] = [];
  const re = /~~(.+?)~~|\+\+(.+?)\+\+|\*\*(.+?)\*\*/g;
  let at = 0;
  for (const m of line.matchAll(re)) {
    if (m.index > at) out.push({ text: line.slice(at, m.index) });
    out.push(m[1] !== undefined ? { text: m[1], mark: "gone" } : m[2] !== undefined ? { text: m[2], mark: "new" } : { text: m[3], mark: "bold" });
    at = m.index + m[0].length;
  }
  if (at < line.length) out.push({ text: line.slice(at) });
  return out;
}
