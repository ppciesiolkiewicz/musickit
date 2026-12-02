import type { PlanAnswers } from "@/features/plan/intake/answers";
import { topicById } from "@/features/plan/intake/topics";
import { AREAS } from "@/features/plan/model/concepts";
import { sanitiseState } from "@/features/plan/model/state";
import type { AnswersEntry, StoredPlan } from "@/features/plan/model/types";
import type { Stars } from "@/features/progress/stars";
import { commentsOn, oldReview, rawPlans, type OldReview, type PlanComment } from "@/features/userData/planComments";

/** One rated exercise of a plan: where it sits, its title, the stars and when. */
export interface RatedLine {
  day: number;
  title: string;
  stars: Stars;
  at: string;
}

/** One plan of a player as the admin page shows it. */
export interface PlanLine {
  id: string;
  /** the plan's title, or what it is when it has none ("Week from their teacher", "Untitled plan") */
  title: string;
  /** the player's own, a week their teacher made, or a plan someone shared with them */
  kind: "own" | "teacher" | "shared";
  sharedBy?: string;
  startedOn: string;
  days: number;
  exercises: number;
  /** rated exercises, in plan order */
  rated: RatedLine[];
  comments: PlanComment[];
  /** a whole-plan review from before reviews were dropped, when the stored document still has one */
  review: OldReview | null;
}

/** One finished questionnaire: when, and each answered topic's line in the questionnaire's own words. */
export interface AnsweredLine {
  at: string;
  lines: { label: string; line: string }[];
}

/** A player's plan document, laid out for the admin page. */
export interface UserPlans {
  /** the latest answers in full, or null when they never answered */
  answers: PlanAnswers | null;
  /** every finished questionnaire, newest first */
  answered: AnsweredLine[];
  /** every plan, newest start first */
  plans: PlanLine[];
}

const areaLabel = (id: string) => AREAS.find((a) => a.id === id)?.label ?? id;

function answeredLine(e: AnswersEntry): AnsweredLine {
  const lines = Object.entries(e.topics).flatMap(([id, rung]) => {
    const t = topicById(id);
    return t ? [{ label: `${areaLabel(t.area)}, ${t.label}`, line: t.lines[rung] }] : [];
  });
  return { at: e.at, lines };
}

function planLine(p: StoredPlan, raw: unknown): PlanLine {
  const rated: RatedLine[] = [];
  p.config.days.forEach((d, day) =>
    (d.exercises ?? []).forEach((e, i) => {
      const r = p.rated?.[`${day}:${i}`];
      if (r) rated.push({ day, title: e.title, stars: r.stars, at: r.at });
    }),
  );
  return {
    id: p.id,
    // a teacher's week has no title of its own
    title: p.config.title.trim() || (p.teacher ? "Week from their teacher" : "Untitled plan"),
    kind: p.teacher ? "teacher" : p.from ? "shared" : "own",
    ...(p.sharedBy ? { sharedBy: p.sharedBy } : {}),
    startedOn: p.startedOn,
    days: p.config.days.length,
    exercises: p.config.days.reduce((n, d) => n + (d.exercises?.length ?? 0), 0),
    rated,
    comments: commentsOn(raw),
    review: oldReview(raw),
  };
}

/**
 * A stored plan document as the admin user page shows it: the questionnaires, and every plan with its ratings and the
 * comments on it. The plans are parsed (`sanitiseState`); the comments and an old review are read from the document as
 * stored, by plan id, since parsing drops the review.
 */
export function userPlans(raw: unknown): UserPlans {
  const s = sanitiseState(raw);
  const rawBy = new Map(rawPlans(raw).map((p) => [p.id, p]));
  const plans = [...(s.current ? [s.current] : []), ...s.history, ...s.given].map((p) => planLine(p, rawBy.get(p.id)));
  return {
    answers: s.answers,
    answered: s.answersHistory.map(answeredLine).reverse(),
    plans: plans.sort((a, b) => (a.startedOn < b.startedOn ? 1 : a.startedOn > b.startedOn ? -1 : 0)),
  };
}

/** Every comment of the page in one list: the questionnaire's notes first, then each plan's. */
export function allComments(u: UserPlans): { where: string; kind: PlanComment["kind"] | "notes"; text: string }[] {
  const notes = u.answers?.notes.trim();
  return [
    ...(notes ? [{ where: "Questionnaire", kind: "notes" as const, text: notes }] : []),
    ...u.plans.flatMap((p) => p.comments.map((c) => ({ where: `${p.title}, started ${p.startedOn}`, kind: c.kind, text: c.text }))),
  ];
}
