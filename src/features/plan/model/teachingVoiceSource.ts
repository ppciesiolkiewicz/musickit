/**
 * The wording rules the prompt carries, cut out of the teaching-voice skill (`.claude/skills/teaching-voice/SKILL.md`): the text
 * between each `<!-- prompt:start -->` and `<!-- prompt:end -->`, joined, with every heading one level down so it sits under the
 * prompt's own "How to word an exercise". Pure, so the script that writes `teachingVoice.gen.ts` and the test that holds the two
 * together read the skill the same way. Throws on a start without an end, or with nothing marked.
 */
export function voiceOf(skill: string): string {
  const START = "<!-- prompt:start -->", END = "<!-- prompt:end -->";
  const out: string[] = [];
  let rest = skill;
  for (let at = rest.indexOf(START); at >= 0; at = rest.indexOf(START)) {
    const end = rest.indexOf(END, at);
    if (end < 0) throw new Error("teaching-voice: a prompt:start has no prompt:end");
    out.push(rest.slice(at + START.length, end).trim());
    rest = rest.slice(end + END.length);
  }
  if (!out.length) throw new Error("teaching-voice: nothing is marked for the prompt");
  return out.join("\n\n").replace(/^(#+ )/gm, "#$1");
}

/** `teachingVoice.gen.ts` as the script writes it. */
export function voiceFile(skill: string): string {
  return [
    "// Written by scripts/gen-teaching-voice.ts from .claude/skills/teaching-voice/SKILL.md; don't edit by hand.",
    "// Change the skill, then run `npm run -s gen:teaching-voice`.",
    "",
    "/** The wording half of the block-writing prompt: the teaching-voice skill's text between its prompt comments. */",
    `export const TEACHING_VOICE = ${JSON.stringify(voiceOf(skill))};`,
    "",
  ].join("\n");
}
