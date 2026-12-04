/**
 * Writes `src/features/plan/model/teachingVoice.gen.ts`: the part of the teaching-voice skill the prompt carries as
 * "How to word an exercise". Run after every change to the skill's text between its prompt comments.
 *
 *   npm run -s gen:teaching-voice
 */
import fs from "node:fs";
import path from "node:path";
import { voiceFile } from "../src/features/plan/model/teachingVoiceSource";

const skill = fs.readFileSync(path.join(process.cwd(), ".claude/skills/teaching-voice/SKILL.md"), "utf8");
const out = voiceFile(skill);
fs.writeFileSync(path.join(process.cwd(), "src/features/plan/model/teachingVoice.gen.ts"), out);
console.log(`wrote teachingVoice.gen.ts (${out.length} characters)`);
