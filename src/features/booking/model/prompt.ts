import type { Availability } from "./availability";
import { AI_LINK_MINUTES, AI_TRIES, MAX_OPS } from "./changes";
import { PROMPT } from "./words";

/** The change format: every op with an example, and the limit. The prompt carries it, and a GET on the link answers it. */
export function changeFormat(): string {
  return [PROMPT.opsHeading(MAX_OPS), ...PROMPT.ops.map((o) => `- ${o}`), PROMPT.rangeNote].join("\n");
}

/**
 * The text a teacher copies into their AI agent: the ask, today, the zone, the link and when it stops working (`expires`,
 * worded by `PROMPT.until`), the current availability, the steps and the change format. Nothing else about the teacher.
 */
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
    PROMPT.link(link, AI_LINK_MINUTES, expires),
    PROMPT.get,
    "",
    PROMPT.currentHeading,
    JSON.stringify(av),
    "",
    PROMPT.stepsHeading,
    ...PROMPT.steps(AI_TRIES).map((s, i) => `${i + 1}. ${s}`),
    "",
    changeFormat(),
  ].join("\n");
}
