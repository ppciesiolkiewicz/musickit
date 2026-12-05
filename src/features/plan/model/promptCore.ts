import { shownTitle } from "./moves";
import type { CatalogueEntry } from "./catalogue";
import { keyName } from "@/features/theory/keySlug";
import { toolsOf } from "./tools";
import { blockGuideParts } from "./blockGuide";
import { part, type PromptPart } from "./promptPart";
import { LEVELS, labelOf } from "./questions";
import { DEFAULT_ANSWERS, levelOf } from "../intake/answers";
import { TOPICS, topicById, topicsFor } from "../intake/topics";
import { VOICES } from "@/features/theory/singing";
import { noteName } from "@/features/theory/voiceRange";
import { AREAS } from "./concepts";
import { doneKey } from "./schedule";
import { ratingText } from "@/features/progress/stars";
import type { CourseRating } from "@/features/course/ratings";
import { PLAN_DAYS, type PlanAnswers, type PlanExercise, type StoredPlan } from "./types";


export { PROMPT_VERSION } from "./promptVersion";

/** The student section's lines: per area a rough level and the line they picked for each topic, then voice, time, notes, styles. */
function studentLines(a: PlanAnswers): string[] {
  const areas = AREAS.filter((x) => a.areas.includes(x.id)).flatMap((x) => [
    `- ${x.label} (about ${labelOf(LEVELS, levelOf(a, x.id))}):`,
    ...topicsFor(x.id).map((t) => `  - ${t.label}: ${a.topics[t.id] === undefined ? "(not answered)" : t.lines[a.topics[t.id]]}`),
  ]);
  const range = a.voice?.range;
  const voice = a.areas.includes("voice") && (a.voice?.type || range)
    ? [`- Voice: ${[a.voice?.type ? VOICES[a.voice.type].label : "", range ? `range ${noteName(range.low)} to ${noteName(range.high)}` : ""].filter(Boolean).join(", ")}`]
    : [];
  return [
    ...areas,
    ...voice,
    `- Time a day: about ${a.minutes} minutes`,
    ...(a.notes.trim() ? [`- In their words: ${a.notes.trim()}`] : []),
    ...(a.styles.trim() ? [`- Styles they love: ${a.styles.trim()}. An exercise may say in one sentence how it fits one of them ("the scale used in blues").`] : []),
  ];
}

/** The settings an exercise was practiced with, read from its tools: `scale-neck, backing-band · A, E · 60-80 bpm · tenor`; "" with no tools. */
export function settingsOf(e: PlanExercise): string {
  const names: string[] = [], keys: number[] = [], bpms: number[] = [], voices: string[] = [];
  const add = <T,>(to: T[], v: T | undefined) => { if (v !== undefined && !to.includes(v)) to.push(v); };
  for (const tool of toolsOf(e.cells)) {
    const t = tool as Record<string, unknown>;
    add(names, tool.type);
    for (const k of [t.key, ...(Array.isArray(t.keys) ? t.keys : [])]) if (typeof k === "number") add(keys, k);
    if (typeof t.bpm === "number") add(bpms, t.bpm);
    if (typeof t.voice === "string") add(voices, t.voice);
  }
  // a choice is no tool to name: its options are more keys and tempos the step was practiced in
  const choices = [e.choice, ...e.cells.flatMap((c) => (c.type === "section" ? [c.choice] : []))].flatMap((c) => (c ? ["options" in c ? c.options : [c.open]] : []));
  for (const o of choices.flat()) {
    if (typeof o.key === "number") add(keys, o.key);
    if (typeof o.bpm === "number") add(bpms, o.bpm);
  }
  bpms.sort((a, b) => a - b);
  const tempo = bpms.length ? `${bpms.length > 1 ? `${bpms[0]}-${bpms[bpms.length - 1]}` : bpms[0]} bpm` : "";
  return [names.join(", "), keys.map(keyName).join(", "), tempo, voices.join(", ")].filter(Boolean).join(" · ");
}

/** The clause after an exercise's title: ` (level · focus; settings)`, or "" when it has none of them. */
const aboutOf = (e: PlanExercise): string => {
  const about = [e.level, settingsOf(e)].filter(Boolean).join("; ");
  return about ? ` (${about})` : "";
};

/** What happened last week, exercise by exercise, so the next week builds on it. */
export function weekReport(plan: StoredPlan): string {
  const lines = [`Plan "${plan.config.title}", started ${plan.startedOn}:`];
  plan.config.days.forEach((d, di) => {
    const ex = d.exercises.map((e, ei) => {
      const mark = markOf(plan, di, ei);
      return `${mark} ${shownTitle(e)}${aboutOf(e)}`;
    }).join("; ");
    lines.push(`- Day ${di + 1} (${d.theme}): ${ex}`);
  });
  if (plan.feedback?.trim()) lines.push(`Player's notes on the week: ${plan.feedback.trim()}`);
  return lines.join("\n");
}

/** How one exercise of a plan went: its stars, "done" for an old tick without stars, or "skipped". */
function markOf(plan: StoredPlan, day: number, exercise: number): string {
  const k = doneKey(day, exercise);
  const r = plan.rated?.[k];
  return r ? `[${ratingText(r.stars)}]` : plan.done[k] ? "[done]" : "[skipped]";
}

/**
 * The week just finished, grouped by questionnaire topic (in questionnaire order; exercises without a topic under
 * "Other"): every exercise with its day, how it went, its level and focus. Then the player's notes on the week.
 */
export function weekByTopic(plan: StoredPlan): string {
  const groups = new Map<string, string[]>();
  plan.config.days.forEach((d, di) => d.exercises.forEach((e, ei) => {
    const key = e.topic && topicById(e.topic) ? e.topic : "";
    groups.set(key, [...(groups.get(key) ?? []), `- Day ${di + 1}: ${markOf(plan, di, ei)} ${shownTitle(e)}${aboutOf(e)}`]);
  }));
  const lines = [`Plan "${plan.config.title}", started ${plan.startedOn}:`];
  for (const t of TOPICS) if (groups.has(t.id)) lines.push(`### ${AREAS.find((a) => a.id === t.area)!.label} · ${t.label}`, ...groups.get(t.id)!);
  if (groups.has("")) lines.push("### Other", ...groups.get("")!);
  if (plan.feedback?.trim()) lines.push(`Player's notes on the week: ${plan.feedback.trim()}`);
  return lines.join("\n");
}

/** How to read the ratings of a finished week. */
const BUILD_ON = "Build on this: ratings are how the exercise went, and the tools, keys, bpm and voice after the semicolon are what they practiced with: the baseline to step from. 1-2 (too hard, hard): make it easier (slower bpm, a lower level, fewer notes, or split it into parts). 3 (just right): keep the level and change one thing (the key, the position, the tempo). 4-5 (easy, too easy): move on: first the next stage of the same level (faster, another key, a help taken away), and when that was already there, the next level, which is a new kind of difficulty (\"Levels\" below says what). Repeat what was skipped in a new form, and keep the thread of their goals.";

export type { PromptPart, PromptPartGroup, PromptPartKind } from "./promptPart";

/**
 * The prompt as labelled parts, in order, without the browser's knowledge of the library: `library` is the part that names the
 * library tools and the showcase blocks (built in `prompt.ts`, which reads the seed files), or null to leave it out. Kept apart so
 * the authoring guide the browser's AI reads (`agentBlocks.ts`) never imports the seed files.
 */
export function promptPartsWith(answers: PlanAnswers | null, entries: CatalogueEntry[], previous: StoredPlan[], course: CourseRating[], library: PromptPart | null): PromptPart[] {
  const profile = answers
    ? studentLines(answers).join("\n")
    : ["The player skipped the questionnaire. Plan from these default answers and from any ratings below:", ...studentLines(DEFAULT_ANSWERS)].join("\n");
  // the week just finished goes in by topic. The AI's memory is the newest summary any stored plan carries (a reply may
  // come without one, and a plan used again carries an old one); the weeks practiced since that summary was written go
  // in full, and with no summary at all the two weeks before this one do.
  const lastWeek = previous[0];
  const at = previous.findIndex((p) => p.config.progress?.trim());
  const summary = at < 0 ? "" : previous[at].config.progress!.trim();
  const history = previous.slice(1, at < 0 ? 3 : Math.min(at + 1, 4)).map(weekReport).join("\n\n");
  return [
    part("plan", "intro", "Intro", "intro", [
      "You are writing a 7-day drill plan for one student. They practice with attunr, a web app; each exercise is a drill that shows the tools it needs right in the plan, between its text. The lessons live elsewhere (see Links below): the exercises say what to do with the tools.",
      "",
    ]),
    part("plan", "student", "The student", "student", [
      "## The student",
      ...(previous.length && answers ? [`This is what they said when they started. What they rated this week${summary ? ", and your progress summary below," : ""} counts for more.`] : []),
      profile,
      "",
    ]),
    ...(lastWeek ? [part("plan", "week", "This week, by topic", "week", ["## This week, by topic", weekByTopic(lastWeek), "", BUILD_ON, ""])] : []),
    ...(summary ? [part("plan", "progress", "Progress summary", "progress", [
      "## Your progress summary",
      `You wrote these notes with ${at === 0 ? "last week's plan" : "an earlier plan"}. They are your memory of this student from the weeks before it:`,
      summary,
      "",
    ])] : []),
    ...(history ? [part("plan", "history", "Earlier weeks", "history", [`## Earlier weeks (newest first${summary ? "; practiced after those notes were written" : ""})`, history, ""])] : []),
    ...(course.length ? [part("plan", "course", "Course ratings", "course", [
      "## Course sections they rated",
      ...course.map((r) => `- ${r.title}: ${ratingText(r.stars)}${r.note ? ` — "${r.note}"` : ""}`),
      "",
      "These show what they can do from the lessons: pitch exercises on those topics to match, easier where they rated 1-2, further where they rated 4-5.",
      "",
    ])] : []),
    part("plan", "how-to-plan", "How to plan", "rules", [
      "## How to plan",
      "- Plan from the lines they picked above. Spend most of the time on topics where they picked \"Not yet\" or the line after it, and build from what they already do: when they play one pentatonic position and don't know the major scale, build the major scale from the pentatonic. A topic that is not answered is unknown: test it gently before building on it.",
      "- The level beside each area is a rough guide worked out from those lines. Pitch each exercise from the line of its own topic.",
      "- Keep a progress summary and return it as \"progress\" in the JSON. It is your memory of this student: the next prompt gives it back to you, with the week's ratings, in place of the earlier weeks.",
      "  - Write one line per topic the student plays, starting with the topic's name: where they stand, what moved this week, what is stuck, what to try next.",
      "  - Rewrite it whole each week from your last summary (when one is given above) plus this week's ratings; with no summary yet, write it from what they said above, any weeks shown, and what this plan starts. Trust ratings over what they said when they started.",
      "  - Keep it under about 300 words, in plain notes for yourself: the student never sees it.",
      "- Singing keys sit inside their voice range; check the lowest and highest note of every exercise against it.",
      "- Serve their direction AND what a good teacher sees they need: weave in fundamentals (time feel, fretboard or keyboard knowledge, ear) even if they didn't ask, aimed at what they find hard.",
      "- Each day has a theme and 2 to 5 exercises whose minutes add up to about their daily time. Warm-up first, something musical (a song, a groove, improvising) last.",
      "- Vary the days; return to the week's key skill at least three times so it sticks, each time in a new form. Day 7 is a fun review that shows progress the student can feel: going back to something that was hard on day 1 and noticing it is easier now.",
      "- Each exercise names the steps the student is working on now, picked from the line they chose for its topic and from their ratings.",
      "- Do not put two exercises of the same kind next to each other in a day. A week may hold singing and playing exercises; no single exercise does both.",
      "- A progression is practiced several ways over the week, not one: hear it as arpeggios or comping (guitar-play-along with a progression shape, a different backing each time), play the shapes (chord-shapes), strum it in time (strum-along), improvise over it (guitar-play-along with solo-over).",
      "- A week that works on long phrases or steady tone gives breath its own exercise.",
      "- Concrete settings: keys, tempos, chords and strings, set in the tools and named in the text where the student needs them. Build each exercise as \"Exercise format\" and the parts after it say, and word it as \"How to word an exercise\" says.",
      "",
    ]),
    ...(library ? [library] : []),
    ...blockGuideParts(entries),
    part("plan", "answer-format", "Answer format", "format", [
      "## Answer format",
      `Reply with ONE JSON code block and nothing else: a PlanConfig with exactly ${PLAN_DAYS} days.`,
      "```ts",
      `interface PlanConfig { title: string; summary?: string; progress: string; days: PlanDay[] } // exactly ${PLAN_DAYS} days; progress: your notes on the student, see How to plan`,
      "interface PlanDay { theme: string; exercises: Exercise[] } // 2 to 5 exercises; Exercise: see The exercise's fields",
      "```",
      "",
      "Before you reply, check your plan against this list:",
      `- Exactly ${PLAN_DAYS} days, each with 2 to 5 exercises, and the "progress" summary is there.`,
      "- Every exercise has 1 to 3 steps, an area, 1 to 3 tags and a topic of its area, and each step is of one of its concepts.",
      "- Every link comes from the Links list, and every exercise has at least one \"learnBefore\".",
      "- Section minutes add up to the exercise's minutes, and an exercise over 5 minutes has 2 or more sections with minutes.",
      "- No exercise both sings and plays.",
      "- Every tempo the text names has a tool that sounds the beat at that tempo.",
      "- No exercise has more than 6 tools.",
    ]),
  ];
}