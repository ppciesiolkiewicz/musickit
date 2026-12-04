/** What a part holds, for the dev prompt studio's colours. */
export type PromptPartKind = "intro" | "student" | "week" | "progress" | "history" | "course" | "rules" | "interface" | "links" | "format" | "library";

/**
 * Which of the prompts a part belongs to. "plan": plan-writing, which blocks on which days (the student, how to plan, the library,
 * the answer format). "build" and "word": the two halves of block-writing (`blockGuide.ts`), how one exercise is built and how
 * its text is worded.
 */
export type PromptPartGroup = "plan" | "build" | "word";

/** One labelled piece of the prompt. */
export interface PromptPart {
  id: string;
  label: string;
  kind: PromptPartKind;
  group: PromptPartGroup;
  text: string;
}

export const part = (group: PromptPartGroup, id: string, label: string, kind: PromptPartKind, lines: string[]): PromptPart => ({ id, label, kind, group, text: lines.join("\n") });
