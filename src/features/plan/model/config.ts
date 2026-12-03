import { fitBlocks, blocksOf } from "./blocks";
import { mixesSingAndPlay, tempoWithoutMetronome } from "./checks";
import { checkLink, type CatalogueEntry } from "./catalogue";
import { choiceWarnings } from "./choice";
import { readTitle } from "./hashtags";
import { clashes, paramWarnings, parseMoves } from "./moves";
import { MAX_CELLS, MAX_TAGS, askedTags, cellsOf, exerciseLevelArea, exerciseTags, parseCellDiag, parseChoiceDiag, pickWasInexact, resolveChordPlacement, toolsOf, type Cell } from "./tools";
import { PLAN_DAYS, type Block, type PlanConfig, type PlanDay, type PlanExercise } from "./types";
import { conceptById } from "./concepts";
import { levelOfSteps, stepAt } from "./path";
import { topicById } from "../intake/topics";

/** The longest progress summary kept from a reply. */
export const MAX_PROGRESS = 4000;
const MAX_CONCEPTS = 4;
const MAX_TOOLS = 6, MAX_EXERCISES = 8;
/** What the prompt asks for a day: 2 to 5 exercises. */
const MIN_DAY = 2, MAX_DAY = 5;

export type ParseResult = { ok: true; config: PlanConfig; warnings: string[] } | { ok: false; error: string };

const str = (v: unknown, max = 600): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** The most links a slot keeps. */
export const SLOT_MAX = 3;

/** Cells from the AI's list; what can't be shown (a tool for an unknown scale) is left out with a warning saying why, and what was cut or defaulted is warned. Sections' cells count towards the cap. */
function parseCells(raw: unknown[], where: string, warnings: string[]): Cell[] {
  const out = raw.map((r) => parseCellDiag(r));
  for (const p of out) {
    for (const n of p.notes) warnings.push(`${where}: ${n}`);
    if (p.dropped) warnings.push(`${where}: left out ${p.dropped}.`);
  }
  let kept = out.flatMap((p) => (p.cell ? [p.cell] : []));
  let count = 0;
  const total = cellsOf(kept).length;
  if (total > MAX_CELLS) {
    warnings.push(`${where}: kept the first ${MAX_CELLS} of ${total} cells.`);
    kept = kept.flatMap((c): Cell[] => {
      if (count >= MAX_CELLS) return [];
      if (c.type !== "section") { count++; return [c]; }
      const cells = c.cells.slice(0, MAX_CELLS - count);
      count += cells.length;
      return cells.length ? [{ ...c, cells }] : [];
    });
  }
  for (const t of toolsOf(kept)) if (pickWasInexact(t)) warnings.push(`${where}: no tune matched the pick exactly; used ${"run" in t ? `run ${t.run}` : "tune" in t ? `tune ${t.tune}` : "one"}.`);
  return kept;
}

/** The exercise's link slots, each link checked against the catalogue: an unknown one is dropped with a warning; each slot keeps 3, and a link in both stays in Learn before. */
function parseSlots(e: Record<string, unknown>, entries: CatalogueEntry[], where: string, warnings: string[]): Pick<PlanExercise, "learnBefore" | "exploreMore"> {
  const check = (raw: unknown) => [...new Set((Array.isArray(raw) ? raw : []).filter((h): h is string => typeof h === "string").flatMap((h) => {
    const href = checkLink(h, entries);
    if (!href) warnings.push(`${where}: dropped the link "${h}" (not an attunr page).`);
    return href ? [href] : [];
  }))];
  const learnBefore = check(e.learnBefore).slice(0, SLOT_MAX);
  const exploreMore = check(e.exploreMore).filter((h) => !learnBefore.includes(h)).slice(0, SLOT_MAX);
  return { ...(learnBefore.length ? { learnBefore } : {}), ...(exploreMore.length ? { exploreMore } : {}) };
}

/** The JSON object in what the player pasted: the AI's whole reply is fine (prose, a ```json fence). */
function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("No plan found. Paste the JSON your AI replied with.");
  return JSON.parse(body.slice(start, end + 1));
}

/**
 * An exercise's topic and concepts as the AI tagged them. A topic that is unknown, or belongs to another area than the
 * exercise's, is dropped with a warning; concepts are kept when they are known and of that topic (at most 4), the rest
 * named in a warning. A concept id from before the path (concepts.ts `OLD_CONCEPT_IDS`) is kept as its track's id.
 */
function topicTags(e: Record<string, unknown>, area: PlanExercise["area"], where: string, warnings: string[]): Pick<PlanExercise, "topic" | "concepts"> {
  const out: Pick<PlanExercise, "topic" | "concepts"> = {};
  const id = str(e.topic, 60);
  const topic = id ? topicById(id) : undefined;
  if (id && !topic) warnings.push(`${where}: unknown topic "${id}".`);
  else if (topic && area && topic.area !== area) warnings.push(`${where}: topic "${id}" is not a ${area} topic.`);
  else if (topic) out.topic = topic.id;
  if (!Array.isArray(e.concepts)) return out;
  const ids = [...new Set(e.concepts.filter((c): c is string => typeof c === "string"))];
  const fits = (c: string) => !!conceptById(c) && (!out.topic || conceptById(c)!.topic === out.topic);
  // an id from before the path is kept as its track
  const kept = [...new Set(ids.filter(fits).map((c) => conceptById(c)!.id))].slice(0, MAX_CONCEPTS);
  const dropped = ids.filter((c) => !fits(c));
  if (dropped.length) warnings.push(`${where}: left out concepts that are unknown or of another topic: ${dropped.join(", ")}.`);
  if (kept.length) out.concepts = kept;
  return out;
}

/**
 * An exercise's path steps as the AI named them ("trackId:n", model/path.ts), and the level they set: the highest of their
 * levels, in place of a typed one. A ref that points at no step is dropped with a warning. A step's track is one of the
 * exercise's concepts: a track of its topic that is missing is added (at most 4 concepts), any other step is dropped with
 * a warning.
 */
function stepTags(e: Record<string, unknown>, ex: PlanExercise, where: string, warnings: string[]): Pick<PlanExercise, "steps" | "level" | "concepts"> {
  if (!Array.isArray(e.steps)) return {};
  const refs = [...new Set(e.steps.filter((r): r is string => typeof r === "string").map((r) => r.trim()))];
  const unknown = refs.filter((r) => !stepAt(r));
  if (unknown.length) warnings.push(`${where}: left out unknown steps: ${unknown.join(", ")}.`);
  const concepts = [...(ex.concepts ?? [])];
  const kept: string[] = [], away: string[] = [];
  for (const r of refs.filter((x) => stepAt(x))) {
    const track = stepAt(r)!.track;
    if (!concepts.includes(track.id) && (!ex.topic || track.topic !== ex.topic || concepts.length >= MAX_CONCEPTS)) { away.push(r); continue; }
    if (!concepts.includes(track.id)) concepts.push(track.id);
    kept.push(r);
  }
  if (away.length) warnings.push(`${where}: left out steps of a track that is not one of its concepts: ${away.join(", ")}.`);
  if (!kept.length) return {};
  return { steps: kept, level: levelOfSteps(kept), ...(concepts.length ? { concepts } : {}) };
}

/** A block with moves loses every choice with chips that sets a part its moves set (the block's own, a section's); each is named. */
function dropClashes(block: Block): string[] {
  const out: string[] = [];
  const said = "has moves and a choice that sets the same part; the choice is left out.";
  if (clashes(block.choice, block.moves)) {
    delete block.choice;
    out.push(`the block ${said}`);
  }
  block.cells = block.cells.map((c) => {
    if (c.type !== "section" || !clashes(c.choice, block.moves)) return c;
    const { choice: _choice, ...rest } = c;
    void _choice;
    out.push(`"${c.heading}" ${said}`);
    return rest;
  });
  return out;
}

/**
 * A note: a block alone, with no exercise meta. `draft` keeps what an editor holds while it is being written (an empty text, a
 * section with no heading or no cells yet); cells keep their `id`. Missing or unreadable input is the empty note.
 */
export function parseBlock(raw: unknown, opts: { draft?: boolean } = {}): { block: Block; warnings: string[] } {
  const warnings: string[] = [];
  const e = (raw ?? {}) as Record<string, unknown>;
  const block: Block = { title: str(e.title, 160) ?? "", cells: [] };
  if (e.choice !== undefined) {
    const d = { notes: [] as string[] };
    const c = parseChoiceDiag(e.choice, d);
    for (const n of d.notes) warnings.push(`the note's choice ${n}`);
    if (c.choice) block.choice = c.choice;
  }
  const out = (Array.isArray(e.cells) ? e.cells : []).map((r) => parseCellDiag(r, { draft: opts.draft }));
  for (const p of out) {
    warnings.push(...p.notes);
    if (p.dropped) warnings.push(`left out ${p.dropped}.`);
  }
  block.cells = resolveChordPlacement(out.flatMap((p) => (p.cell ? [p.cell] : [])));
  const moved = parseMoves(e.moves, toolsOf(block.cells));
  warnings.push(...moved.warnings);
  if (moved.moves) {
    block.moves = moved.moves;
    warnings.push(...dropClashes(block));
  }
  warnings.push(...paramWarnings(block));
  warnings.push(...choiceWarnings(block));
  return { block, warnings };
}

/** One exercise parsed: `block` is null when the raw had no title; `warnings` are worded to be pasted back to the AI, each starting with `where`. */
export interface BlockParse { block: PlanExercise | null; warnings: string[] }

/**
 * One exercise (a block with its meta) from the AI's JSON, checked and tidied: the title's hashtags read into area, level
 * and kind tags (fields written as fields win), minutes 1..120 (section minutes scaled to fit), a choice on the block,
 * cells (what can't be shown left out with a warning), links only to attunr pages. Rules the prompt states are checked:
 * at most 6 tools, a learnBefore link, over 5 minutes in two or more timed sections, no singing and playing in one.
 */
export function parseExercise(raw: unknown, where: string, entries: CatalogueEntry[]): BlockParse {
  const warnings: string[] = [];
  const e = (raw ?? {}) as Record<string, unknown>;
  const read = readTitle(str(e.title, 160));
  if (!read.title) return { block: null, warnings };
  const minutes = Math.round(Number(e.minutes));
  const ex: PlanExercise = { title: read.title.slice(0, 120), minutes: Number.isFinite(minutes) ? Math.min(120, Math.max(1, minutes)) : 10, cells: [] };
  if (e.choice !== undefined) {
    const d = { notes: [] as string[] };
    const c = parseChoiceDiag(e.choice, d);
    for (const n of d.notes) warnings.push(`${where}: the block's choice ${n}`);
    if (c.dropped) warnings.push(`${where}: left out ${c.dropped}.`);
    if (c.choice) ex.choice = c.choice;
  }
  const cells = resolveChordPlacement(Array.isArray(e.cells) ? parseCells(e.cells, where, warnings) : []);
  if (!cells.length) {
    warnings.push(Array.isArray(e.sections) && !Array.isArray(e.cells) ? `${where}: has no cells (did you write "sections"?).` : `${where}: no instructions.`);
    cells.push({ type: "text", text: ex.title });
  }
  const fit = fitBlocks(cells, ex.minutes);
  if (fit.changed) warnings.push(`${where}: section minutes didn't add up to ${ex.minutes}; scaled them.`);
  if (ex.minutes > 5 && blocksOf(fit.cells).length < 2) warnings.push(`${where}: over 5 minutes in one block; split it into sections with minutes.`);
  if (mixesSingAndPlay(fit.cells)) warnings.push(`${where}: asks to both sing and play; keep it to one.`);
  if (tempoWithoutMetronome(fit.cells)) warnings.push(`${where}: asks for a tempo but shows no metronome; add one.`);
  ex.cells = fit.cells;
  const moved = parseMoves(e.moves, toolsOf(fit.cells));
  for (const w of moved.warnings) warnings.push(`${where}: ${w}`);
  if (moved.moves) {
    ex.moves = moved.moves;
    for (const w of dropClashes(ex)) warnings.push(`${where}: ${w}`);
  }
  for (const w of paramWarnings(ex)) warnings.push(`${where}: ${w}`);
  for (const w of choiceWarnings(ex)) warnings.push(`${where}: ${w}`);
  // the title's hashtags, then the fields: a field written as a field wins
  Object.assign(ex, { ...(read.area ? { area: read.area } : {}), ...(read.level ? { level: read.level } : {}) }, exerciseLevelArea(e));
  const askedRaw = [...read.tags, ...(Array.isArray(e.tags) ? e.tags : [])];
  const tags = exerciseTags(askedRaw, cells);
  if (tags.length) ex.tags = tags;
  const asked = askedTags(askedRaw);
  if (asked.known.length > MAX_TAGS) warnings.push(`${where}: kept the first ${MAX_TAGS} of ${asked.known.length} kind tags (${asked.known.slice(MAX_TAGS).join(", ")} dropped).`);
  const unknown = [...new Set([...read.unknown, ...asked.unknown])];
  if (unknown.length) warnings.push(`${where}: dropped unknown kind tags: ${unknown.join(", ")}.`);
  Object.assign(ex, topicTags(e, ex.area, where, warnings));
  if (e.kind === "warm-up") {
    // a warm-up is no step on the path: it opens its area's part of a day, picked by its kind
    ex.kind = "warm-up";
    if (e.warmUpPart === 1 || e.warmUpPart === 2 || e.warmUpPart === 3) ex.warmUpPart = e.warmUpPart;
    if (e.warmUpTo === "new" || e.warmUpTo === "beginner" || e.warmUpTo === "intermediate" || e.warmUpTo === "advanced") ex.warmUpTo = e.warmUpTo;
    if (Array.isArray(e.steps) && e.steps.length) warnings.push(`${where}: a warm-up names no steps; left them out.`);
  } else Object.assign(ex, stepTags(e, ex, where, warnings));
  const untagged = [!ex.level && "level", !ex.area && "area", !tags.length && "kind", !ex.topic && "topic"].filter(Boolean);
  if (untagged.length) warnings.push(`${where}: no ${untagged.join(", ")} tag.`);
  const why = str(e.why, 300);
  if (why) ex.why = why;
  Object.assign(ex, parseSlots(e, entries, where, warnings));
  const tools = toolsOf(fit.cells).length;
  if (tools > MAX_TOOLS) warnings.push(`${where}: ${tools} tools; keep it to ${MAX_TOOLS}.`);
  if (!ex.learnBefore?.length) warnings.push(`${where}: no learnBefore link; add an attunr page to learn first.`);
  return { block: ex, warnings };
}

/**
 * A pasted plan, checked and tidied: seven days, each with at least one exercise, minutes 1..120 (block minutes scaled to fit), links only to attunr pages
 * (an unknown link is dropped with a warning, the exercise kept). Extra days are cut, missing ones are an error.
 */
export function parsePlanConfig(text: string, entries: CatalogueEntry[]): ParseResult {
  let raw: unknown;
  try {
    raw = extractJson(text);
  } catch (e) {
    return { ok: false, error: e instanceof SyntaxError ? "That isn't valid JSON. Copy the AI's whole code block again." : (e as Error).message };
  }
  const obj = raw as { title?: unknown; summary?: unknown; progress?: unknown; days?: unknown };
  if (!obj || typeof obj !== "object" || !Array.isArray(obj.days)) return { ok: false, error: "The plan needs a \"days\" list." };
  // a week may plan fewer days than seven (three practice days, say), never none
  if (!obj.days.length) return { ok: false, error: `The plan has no days; it needs 1 to ${PLAN_DAYS}.` };
  const warnings: string[] = [];
  if (obj.days.length > PLAN_DAYS) warnings.push(`Kept the first ${PLAN_DAYS} of ${obj.days.length} days.`);
  const days: PlanDay[] = [];
  for (let d = 0; d < Math.min(obj.days.length, PLAN_DAYS); d++) {
    const day = obj.days[d] as { theme?: unknown; exercises?: unknown };
    const list = Array.isArray(day?.exercises) ? day.exercises : [];
    if (list.length > MAX_EXERCISES) warnings.push(`Day ${d + 1}: kept the first ${MAX_EXERCISES} of ${list.length} exercises.`);
    const exercises: PlanExercise[] = list.slice(0, MAX_EXERCISES).flatMap((x, i) => {
      const { block, warnings: w } = parseExercise(x, `Day ${d + 1}, exercise ${i + 1}`, entries);
      warnings.push(...w);
      return block ? [block] : [];
    });
    if (!exercises.length) return { ok: false, error: `Day ${d + 1} has no exercises.` };
    if (exercises.length < MIN_DAY || exercises.length > MAX_DAY) warnings.push(`Day ${d + 1}: ${exercises.length} exercise${exercises.length > 1 ? "s" : ""}; use ${MIN_DAY} to ${MAX_DAY}.`);
    days.push({ theme: str(day.theme, 80) || `Day ${d + 1}`, exercises });
  }
  const summary = str(obj.summary, 400);
  const progress = str(obj.progress, MAX_PROGRESS);
  if (!progress) warnings.push("No progress summary in the reply.");
  return { ok: true, config: { title: str(obj.title, 80) || "My practice week", ...(summary ? { summary } : {}), ...(progress ? { progress } : {}), days }, warnings };
}
