import type { Plan } from "../plans";

/**
 * The selling words on the plan cards, here and on /account/setup. The plans themselves (name, price, allowance,
 * students) are rows in the database; what each is for and what it gives in plain words is written here, by plan id.
 * A plan with no entry shows its database lines only.
 */

/** Who a plan is for: the switch over the plans. A Teacher plan is for teachers; Student is for someone on their own. */
export type Audience = "individual" | "teachers";
export const audienceOf = (p: Pick<Plan, "role">): Audience => (p.role === "teacher" ? "teachers" : "individual");

export const AUDIENCES: { id: Audience; label: string; line: string }[] = [
  { id: "individual", label: "Individual", line: "For your own practice" },
  { id: "teachers", label: "Teachers", line: "For you and your students" },
];

/** Over the plans of each audience: what every plan on that side gives, said once. */
export const AUDIENCE_LEAD: Record<Audience, string> = {
  individual: "One plan, monthly or yearly. You get a daily practice plan made for your level and your time, plus every tool to practice with.",
  teachers: "Everything in Individual, plus a practice plan for each of your students and lesson notes you can send as a link.",
};

export type Pitch = {
  /** One line under the name: who it is for. */
  forWho: string;
  /** What it gives, in the player's words, before the lines from its database row (students, trial). */
  points: string[];
};

export const PLAN_PITCH: Record<string, Pitch> = {
  // what a free account really opens: the open tools in full and the course, never the practice plan
  free: {
    forWho: "For getting started, with nothing to pay.",
    points: [
      "Scales, Chords and CAGED in full",
      "The Tuner, and Metronome & drone with drums and bass",
      "The course, at your own pace",
    ],
  },
  student: {
    forWho: "For you, if you're learning guitar or voice on your own.",
    points: [
      "A practice plan made for your level and the minutes you have",
      "Each new plan builds on how the last one went",
      "Every tool, lesson and drill, as much as you like",
    ],
  },
  "teacher-basic": {
    forWho: "For you and your own students.",
    points: [
      "Share a practice plan with each student as a link",
      "Send lesson notes when a lesson ends",
    ],
  },
  "teacher-pro": {
    forWho: "For a busy teaching week, or a small school.",
    points: [
      "Share a practice plan with each student as a link",
      "Send lesson notes when a lesson ends",
      "Room for more students each month",
    ],
  },
  "teacher-unlimited": {
    forWho: "For a school with lots of students.",
    points: [
      "Share a practice plan with each student as a link",
      "Send lesson notes when a lesson ends",
      "Your school's name and logo on your students' pages",
      "We'll set it up together",
    ],
  },
};

export const pitchOf = (p: Pick<Plan, "id">): Pitch | null => PLAN_PITCH[p.id] ?? null;
