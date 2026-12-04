import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { blockGuideParts } from "./blockGuide";
import { TEACHING_VOICE } from "./teachingVoice.gen";
import { voiceFile, voiceOf } from "./teachingVoiceSource";

const skill = readFileSync(join(process.cwd(), ".claude/skills/teaching-voice/SKILL.md"), "utf8");

test("teachingVoice.gen.ts is the skill's text: run `npm run -s gen:teaching-voice` after changing the skill", () => {
  assert.equal(readFileSync(join(__dirname, "teachingVoice.gen.ts"), "utf8"), voiceFile(skill));
  assert.equal(TEACHING_VOICE, voiceOf(skill));
});

test("the marked text holds the wording sections, one heading level down, and nothing of the repo", () => {
  for (const h of ["What we teach for: practice and understanding", "Who you're writing for: the level", "Sentences", "Words", "Words about the app", "Picture and text agree"])
    assert.ok(TEACHING_VOICE.includes(`### ${h}\n`), h);
  assert.doesNotMatch(TEACHING_VOICE, /^## /m);
  assert.doesNotMatch(TEACHING_VOICE, /Facts first|In the repo|Before you hand it over|When you change a rule here|prompt:(start|end)/);
  assert.doesNotMatch(TEACHING_VOICE, /src\/|scripts\/|npm run|\.tsx?\b|grep /);
});

test("voiceOf: joins the marked ranges, refuses a start with no end and a file with nothing marked", () => {
  assert.equal(voiceOf("a\n<!-- prompt:start -->\n## One\nx\n<!-- prompt:end -->\nb\n<!-- prompt:start -->\n## Two\n<!-- prompt:end -->"), "### One\nx\n\n### Two");
  assert.throws(() => voiceOf("<!-- prompt:start -->\nx"));
  assert.throws(() => voiceOf("no marks"));
});

test("the wording half of the block guide is the skill's text and nothing else", () => {
  const word = blockGuideParts([]).filter((p) => p.group === "word");
  assert.deepEqual(word.map((p) => p.id), ["wording"]);
  assert.ok(word[0].text.startsWith("## How to word an exercise\n"));
  assert.ok(word[0].text.includes(TEACHING_VOICE));
  assert.ok(word[0].text.length - TEACHING_VOICE.length < 300, "no wording rule is written beside the skill's");
});
