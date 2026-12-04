import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { SEED_BLOCKS, seedExercise, type SeedBlockFile } from "@/features/library/seed";
import { isChangeName, parseChangePreview, partsOf, type ChangePart, type ChangeSide } from "../model/changePreview";

/** Where change previews are kept: tmp/changes at the repo root (gitignored), one JSON file per set of changes. */
export const CHANGES_DIR = path.join(process.cwd(), "tmp/changes");

/** A part ready to draw: a seed block is already the exercise the plan's card takes. */
export type DrawnPart =
  | { kind: "text"; text: string }
  | { kind: "exercise"; json: string }
  | { kind: "article"; blocks: unknown[] }
  | { kind: "rows"; rows: string[][] }
  | { kind: "problem"; text: string };

export interface DrawnItem {
  where: string;
  /** where to open it as it is now, a path in the app */
  link?: string;
  title: string;
  note?: string;
  applied: boolean;
  now: DrawnPart[];
  after: DrawnPart[];
}

export interface DrawnPreview {
  name: string;
  title: string;
  date: string;
  summary?: string;
  items: DrawnItem[];
  rules: string[];
  also: { what: string; where: string; files: number }[];
  questions: string[];
}

export interface ChangeListing {
  name: string;
  title: string;
  date: string;
  changes: number;
  /** how many of them are made in the files */
  applied: number;
  /** what is wrong with the file, when it doesn't read */
  error?: string;
}

function drawPart(p: ChangePart): DrawnPart {
  if ("text" in p) return { kind: "text", text: p.text };
  if ("rows" in p) return { kind: "rows", rows: p.rows };
  if ("article" in p) return { kind: "article", blocks: p.article };
  if ("block" in p) {
    const f = SEED_BLOCKS.find((b) => b.id === p.block);
    return f ? { kind: "exercise", json: JSON.stringify(seedExercise(f)) } : { kind: "problem", text: `No seed block has the id ${p.block}` };
  }
  try {
    return { kind: "exercise", json: JSON.stringify(seedExercise(p.seed as unknown as SeedBlockFile)) };
  } catch (e) {
    return { kind: "problem", text: `The seed file doesn't read: ${e instanceof Error ? e.message : String(e)}` };
  }
}

const drawSide = (side: ChangeSide | undefined): DrawnPart[] => partsOf(side).map(drawPart);

async function readRaw(name: string, dir: string): Promise<unknown | null> {
  if (!isChangeName(name)) return null;
  try {
    return JSON.parse(await readFile(path.join(dir, `${name}.json`), "utf8"));
  } catch {
    return null;
  }
}

/** One preview ready to draw; an error says what is wrong with its file; null when there is no such file. */
export async function readChangePreview(name: string, dir = CHANGES_DIR): Promise<{ ok: true; preview: DrawnPreview } | { ok: false; error: string } | null> {
  const raw = await readRaw(name, dir);
  if (raw === null) return null;
  const r = parseChangePreview(raw);
  if (!r.ok) return r;
  const p = r.preview;
  return {
    ok: true,
    preview: {
      name,
      title: p.title,
      date: p.date,
      summary: p.summary,
      items: p.items.map((it) => ({ where: it.where, link: it.link, title: it.title, note: it.note, applied: it.applied === true, now: drawSide(it.now), after: drawSide(it.after) })),
      rules: p.rules ?? [],
      also: p.also ?? [],
      questions: p.questions ?? [],
    },
  };
}

/** Every preview file, newest first. */
export async function listChangePreviews(dir = CHANGES_DIR): Promise<ChangeListing[]> {
  let files: string[];
  try {
    files = await readdir(dir);
  } catch {
    return [];
  }
  const out: ChangeListing[] = [];
  for (const file of files) {
    const name = file.replace(/\.json$/, "");
    if (!file.endsWith(".json") || !isChangeName(name)) continue;
    const raw = await readRaw(name, dir);
    const r = parseChangePreview(raw);
    out.push(r.ok ? { name, title: r.preview.title, date: r.preview.date, changes: r.preview.items.length, applied: r.preview.items.filter((it) => it.applied === true).length } : { name, title: name, date: "", changes: 0, applied: 0, error: r.error });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
}
