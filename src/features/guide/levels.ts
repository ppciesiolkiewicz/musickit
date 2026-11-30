/**
 * The view: how much of each page shows. Simple is the least a beginner needs to practise, Standard adds the everyday
 * options, Advanced shows everything. A control is tagged with the lowest view it shows at (`Tier`, `useLevelAtLeast`).
 */
export const LEVELS = ["simple", "standard", "advanced"] as const;
export type Level = (typeof LEVELS)[number];
export const DEFAULT_LEVEL: Level = "simple";

/** The view's name on the screen, the same wherever the View switch is drawn. */
export const LEVEL_LABEL: Record<Level, string> = { simple: "Simple", standard: "Standard", advanced: "Advanced" };

export function isLevel(v: unknown): v is Level {
  return typeof v === "string" && (LEVELS as readonly string[]).includes(v);
}

/** True when `current` is `min` or above. */
export function atLeast(current: Level, min: Level): boolean {
  return LEVELS.indexOf(current) >= LEVELS.indexOf(min);
}

export function effectiveLevel(global: Level, pageOverride: Level | null): Level {
  return pageOverride ?? global;
}

/** The level a component sees: a pin from a `LevelPin` above it wins (the studio, which has no level switch), else the page's level. */
export function resolveLevel(global: Level, pageOverride: Level | null, pin: Level | null): Level {
  return pin ?? effectiveLevel(global, pageOverride);
}

export function stepUp(l: Level): Level {
  return LEVELS[Math.min(LEVELS.indexOf(l) + 1, LEVELS.length - 1)];
}

export function stepDown(l: Level): Level {
  return LEVELS[Math.max(LEVELS.indexOf(l) - 1, 0)];
}

/** The higher of two views. */
export function higher(a: Level, b: Level): Level {
  return atLeast(a, b) ? a : b;
}

/** How a player rated their own playing in the plan's questions (`Level` in the plan's model, kept apart: `guide` imports nothing of the plan). */
export type Skill = "new" | "beginner" | "intermediate" | "advanced";

/** The view a player of that skill starts in: Simple for a new or beginner player, then one view per step. */
export function levelForSkill(skill: Skill): Level {
  return skill === "advanced" ? "advanced" : skill === "intermediate" ? "standard" : "simple";
}

/**
 * The view the plan's answers move a player to: the view of their strongest area, and never down. A player who picked
 * a view by hand (`picked`) keeps it.
 */
export function levelAfterAnswers(current: Level, picked: boolean, skills: Skill[]): Level {
  if (picked) return current;
  return skills.reduce<Level>((l, s) => higher(l, levelForSkill(s)), current);
}

/** Practice days done before the next view up is offered, by the view the player is in. */
export const OFFER_AFTER_DAYS: Record<Level, number> = { simple: 3, standard: 10, advanced: Infinity };

/**
 * The view to offer a player who has practised `daysDone` days, or null: the next one up, once per view (`offered` is
 * the highest view already offered, taken or not).
 */
export function levelToOffer(current: Level, offered: Level | null, daysDone: number): Level | null {
  const next = stepUp(current);
  if (next === current || daysDone < OFFER_AFTER_DAYS[current]) return null;
  if (offered && atLeast(offered, next)) return null;
  return next;
}
