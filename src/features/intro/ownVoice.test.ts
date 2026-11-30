import { test } from "node:test";
import assert from "node:assert/strict";
import { OWN_VOICE, VIDEOS, VOICE, voiceFor } from "./data";
import { coversTour, cueOrder, fillCues, SPEECH_PAD, speechBounds } from "./ownVoice";
import { timeline, type VoiceManifest } from "./timeline";

const scene = { text: "One two three. Four five six. Seven eight.", cues: { seven: "Seven", four: "Four" } };

test("speechBounds: from the first loud sample to the last, padded; a silent take is all of it", () => {
  const rate = 100;
  const s = new Float32Array(300);
  s[100] = 0.5;
  s[250] = -0.4;
  const b = speechBounds(s, rate);
  assert.equal(b.start, 1 - SPEECH_PAD);
  assert.equal(b.end, 2.5 + SPEECH_PAD);
  assert.deepEqual(speechBounds(new Float32Array(300), rate), { start: 0, end: 3 });
  s[0] = 1;
  assert.equal(speechBounds(s, rate).start, 0, "never before the file");
});

test("cueOrder: cues in the order their phrases come in the text", () => {
  assert.deepEqual(cueOrder(scene), ["four", "seven"]);
});

test("fillCues: taps kept, the rest placed by character position between the known times", () => {
  assert.deepEqual(fillCues(scene, { four: 2, seven: 4 }, 6), { cues: { four: 2, seven: 4 }, estimated: false });
  const half = fillCues(scene, { four: 3 }, 6);
  assert.equal(half.cues.four, 3);
  assert.equal(half.estimated, true);
  const i = scene.text.indexOf("Seven"), f = scene.text.indexOf("Four");
  assert.equal(half.cues.seven, Math.round((3 + ((i - f) / (scene.text.length - f)) * 3) * 100) / 100);
  // a tap out of order (seven before four) is dropped and placed instead
  const wrong = fillCues(scene, { four: 4, seven: 2 }, 6);
  assert.ok(wrong.cues.seven > wrong.cues.four && wrong.estimated);
});

test("a tour plays the hand-recorded voice only once it has every scene of that tour", () => {
  const solo = VIDEOS.solo;
  const all: VoiceManifest = { scenes: Object.fromEntries(solo.scenes.map((s) => [s.id, { text: s.text, file: `/intro/own/${s.id}.webm`, duration: 3, cues: {}, start: 0.4 }])) };
  assert.equal(coversTour(solo, all), true);
  assert.equal(voiceFor("solo", all), all);
  assert.equal(voiceFor("teachers", all), VOICE, "the other tour stays on Charlie");
  const missing: VoiceManifest = { scenes: { ...all.scenes } };
  delete missing.scenes[solo.scenes[0].id];
  assert.equal(voiceFor("solo", missing), VOICE);
  const changed: VoiceManifest = { scenes: { ...all.scenes, [solo.scenes[1].id]: { ...all.scenes[solo.scenes[1].id], text: "old words" } } };
  assert.equal(voiceFor("solo", changed), VOICE);
  // the take's lead-in is kept in the file and skipped by the player
  assert.equal(timeline(solo, all)[0].audioStart, 0.4);
});

test("every saved own take names a cue time for each of its scene's cues", () => {
  const scenes = Object.values(VIDEOS).flatMap((v) => v.scenes);
  for (const [id, take] of Object.entries(OWN_VOICE.scenes)) {
    const s = scenes.find((x) => x.id === id);
    assert.ok(s, `own take of a scene no tour has: ${id}`);
    for (const name of Object.keys(s.cues)) assert.ok(typeof take.cues[name] === "number", `${id}: no time for ${name}`);
  }
});
