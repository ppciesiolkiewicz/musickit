/**
 * The shared 1–5 scale a student rates plan exercises and course sections on: how hard it was, from Too hard (1) to Too easy
 * (5). Stored and named "stars" in code; the screen shows the labels, never stars, so it doesn't read as a review.
 */

export type Stars = 1 | 2 | 3 | 4 | 5;

export const STARS: readonly Stars[] = [1, 2, 3, 4, 5];

export const STAR_LABELS: Record<Stars, string> = {
  1: "Too hard",
  2: "Hard",
  3: "Just right",
  4: "Easy",
  5: "Too easy",
};

export function isStars(v: unknown): v is Stars {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5;
}

/** One rating as stored: the stars and when they were given (ISO datetime). */
export interface StarRating {
  stars: Stars;
  at: string;
}

/** A stored rating made safe: null unless it has valid stars and a date. */
export function cleanRating(v: unknown): StarRating | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  return isStars(r.stars) && typeof r.at === "string" && r.at ? { stars: r.stars, at: r.at } : null;
}

/** The question the scale answers, the same wherever it is asked. */
export const RATING_QUESTION = "How hard was it?";

/** "3/5 Just right", for lists and the AI prompt */
export const ratingText = (s: Stars): string => `${s}/5 ${STAR_LABELS[s]}`;
