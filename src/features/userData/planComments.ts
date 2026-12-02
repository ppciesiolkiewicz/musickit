import { isStars, type Stars } from "@/features/progress/stars";

/**
 * The words someone wrote on a plan, read from a plan document as stored (not parsed: `sanitiseState` drops an old
 * whole-plan review). Pure and client-safe. Three kinds:
 * - `teacher`: the teacher's comment on a week they made for the student (`StoredPlan.teacher.comment`), for our team only;
 * - `feedback`: the player's own words on how the week went (`StoredPlan.feedback`);
 * - `review`: the why of a whole-plan review, kept on documents stored before reviews were dropped.
 */
export interface PlanComment {
  planId: string;
  kind: "teacher" | "feedback" | "review";
  text: string;
}

/** A whole-plan review as documents stored before reviews were dropped still carry it. */
export interface OldReview {
  stars: Stars;
  why?: string;
  at: string;
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const words = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** Every plan in a stored plan document, as stored: the running one, the earlier ones, the given ones. */
export function rawPlans(raw: unknown): Rec[] {
  if (!isRec(raw)) return [];
  const list = (v: unknown) => (Array.isArray(v) ? v.filter(isRec) : []);
  return [...(isRec(raw.current) ? [raw.current] : []), ...list(raw.history), ...list(raw.given)];
}

/** The old whole-plan review on a stored plan, or null: it needs valid stars and a date. */
export function oldReview(plan: unknown): OldReview | null {
  const r = isRec(plan) && isRec(plan.review) ? plan.review : null;
  if (!r || !isStars(r.stars) || typeof r.at !== "string" || !r.at) return null;
  const why = words(r.why);
  return { stars: r.stars, ...(why ? { why } : {}), at: r.at };
}

/** The comments on one stored plan: the teacher's, the player's notes on the week, an old review's why. Blank ones are left out. */
export function commentsOn(plan: unknown): PlanComment[] {
  if (!isRec(plan)) return [];
  const planId = typeof plan.id === "string" ? plan.id : "";
  const out: PlanComment[] = [];
  const add = (kind: PlanComment["kind"], v: unknown) => {
    const text = words(v);
    if (text) out.push({ planId, kind, text });
  };
  add("teacher", isRec(plan.teacher) ? plan.teacher.comment : undefined);
  add("feedback", plan.feedback);
  add("review", isRec(plan.review) ? plan.review.why : undefined);
  return out;
}

/** Every comment in a stored plan document, in the order of `rawPlans`. `listPlanSummaries` counts the same ones in the database. */
export const planComments = (raw: unknown): PlanComment[] => rawPlans(raw).flatMap(commentsOn);
