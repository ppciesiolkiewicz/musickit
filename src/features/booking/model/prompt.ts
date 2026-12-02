import type { Availability } from "./availability";
import { PROMPT } from "./words";

/** The text a teacher copies into their AI agent: the ask, the context, the steps and the change format. */
export function buildPrompt(input: { ask: string; today: string; av: Availability; link: string; expires: string }): string {
  const { ask, today, av, link, expires } = input;
  return [
    PROMPT.intro,
    "",
    PROMPT.askHeading,
    ask,
    "",
    PROMPT.contextHeading,
    PROMPT.today(today),
    PROMPT.zone(av.zone),
    PROMPT.link(link, expires),
    PROMPT.get,
    "",
    PROMPT.currentHeading,
    JSON.stringify(av),
    "",
    PROMPT.stepsHeading,
    ...PROMPT.steps.map((s, i) => `${i + 1}. ${s}`),
    "",
    PROMPT.opsHeading,
    ...PROMPT.ops.map((o) => `- ${o}`),
    PROMPT.rangeNote,
  ].join("\n");
}
