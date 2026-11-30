import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_ANSWERS, areasMissingTopics, beginnerAnswers, levelAnswers, levelOf, migrateAnswers, type PlanAnswers } from "./answers";
import { rungsAt, topicsAsked, topicsFor } from "./topics";
import { AREAS } from "../model/concepts";

const base: PlanAnswers = { areas: ["guitar"], topics: {}, minutes: 20, styles: "", notes: "" };

test("unreadable answers give the defaults", () => {
  assert.deepEqual(migrateAnswers(null), DEFAULT_ANSWERS);
  assert.deepEqual(migrateAnswers("x"), DEFAULT_ANSWERS);
  assert.notEqual(migrateAnswers(null).topics, DEFAULT_ANSWERS.topics);
});

test("the old per-area levels shape keeps its areas and drops ratings and focus", () => {
  const a = migrateAnswers({
    levels: { voice: "new", guitar: "intermediate" }, ratings: { caged: 3 }, focus: ["caged"],
    minutes: 30, styles: "blues", notes: "x", voice: { type: "tenor" },
  });
  assert.deepEqual(a, { areas: ["guitar", "voice"], topics: {}, voice: { type: "tenor" }, minutes: 30, styles: "blues", notes: "x" });
});

test("the oldest shape: instruments and one level", () => {
  assert.deepEqual(migrateAnswers({ instruments: ["voice"], level: "beginner" }).areas, ["voice", "theory"]);
  assert.deepEqual(migrateAnswers({ instruments: ["piano"], level: "new" }).areas, ["guitar", "theory"]);
  assert.deepEqual(migrateAnswers({ instrument: "guitar" }).areas, ["guitar", "theory"]);
});

test("today's shape round-trips; bad topics, rungs and areas are dropped", () => {
  const good: PlanAnswers = { areas: ["guitar", "theory"], topics: { "guitar-caged": 2, "theory-ear": 0 }, minutes: 45, styles: "folk", notes: "n" };
  assert.deepEqual(migrateAnswers(good), good);
  const a = migrateAnswers({ ...good, areas: ["theory", "piano", "guitar", "guitar"], topics: { "guitar-caged": 2, nope: 1, "theory-ear": 4, "guitar-scales": "2", "voice-pitch": 1.5 } });
  assert.deepEqual(a.areas, ["guitar", "theory"]);
  assert.deepEqual(a.topics, { "guitar-caged": 2 });
  assert.deepEqual(migrateAnswers({ areas: [], topics: {} }).areas, ["guitar"]);
  assert.equal(migrateAnswers({ areas: ["voice"], minutes: -3 }).minutes, DEFAULT_ANSWERS.minutes);
});

test("a bad voice is dropped, a good range kept", () => {
  assert.equal(migrateAnswers({ areas: ["voice"], voice: { type: "robot", range: { low: 60, high: 50 } } }).voice, undefined);
  assert.deepEqual(migrateAnswers({ areas: ["voice"], voice: { range: { low: 48, high: 72 } } }).voice, { range: { low: 48, high: 72 } });
});

test("levelOf: the mean of the area's answered lines, rounded", () => {
  const g = (topics: PlanAnswers["topics"]) => levelOf({ ...base, topics }, "guitar");
  assert.equal(g({ "guitar-basic-chords": 3, "guitar-barre-chords": 1, "guitar-caged": 0 }), "beginner");
  assert.equal(g({ "guitar-basic-chords": 3, "guitar-barre-chords": 3, "guitar-caged": 2 }), "advanced");
  assert.equal(g({ "guitar-basic-chords": 2, "guitar-scales": 2 }), "intermediate");
  assert.equal(g({ "guitar-caged": 0 }), "new");
  assert.equal(g({}), "beginner");
  assert.equal(g({ "voice-pitch": 3 }), "beginner", "another area's answers don't count");
});

test("areasMissingTopics: chosen areas with no answered topic", () => {
  assert.deepEqual(areasMissingTopics({ ...base, areas: ["guitar", "voice"], topics: { "voice-pitch": 2 } }), ["guitar"]);
  assert.deepEqual(areasMissingTopics({ ...base, areas: ["guitar"], topics: { "guitar-caged": 0 } }), []);
});

test("beginnerAnswers: every topic of the chosen areas at Not yet, no keys, the rest kept", () => {
  const a = beginnerAnswers({ ...base, areas: ["guitar", "voice"], topics: { "guitar-caged": 2, "theory-ear": 3 }, keys: 3, minutes: 30, notes: "n" });
  assert.equal(a.keys, undefined);
  assert.equal(a.minutes, 30);
  assert.equal(a.notes, "n");
  assert.equal(a.topics["theory-ear"], 3);
  assert.equal(a.topics["guitar-caged"], 0);
  assert.equal(Object.keys(a.topics).filter((id) => id.startsWith("voice-")).length, 6);
  assert.equal(levelOf(a, "guitar"), "new");
  assert.equal(levelOf(a, "voice"), "new");
});

test("beginnerAnswers: each chosen area's level is new", () => {
  assert.deepEqual(beginnerAnswers({ ...base, areas: ["guitar", "voice"], levels: { guitar: 2, theory: 3 } }).levels, { guitar: 0, voice: 0, theory: 3 });
});

test("every level asks four or five of an area's topics, and levels share some", () => {
  for (const { id } of AREAS) {
    assert.equal(topicsAsked(id, 0).length, 0, id);
    for (const l of [1, 2, 3] as const) assert.ok([4, 5].includes(topicsAsked(id, l).length), `${id} ${l}`);
    assert.ok(topicsAsked(id, 1).some((t) => topicsAsked(id, 3).includes(t)), `${id}: a topic asked at every level`);
    for (const t of topicsFor(id)) assert.ok(t.ask[0] <= t.ask[1], t.id);
  }
});

test("levelAnswers: topics above the level are Not yet, topics under it sit at the level, its own are left to the player", () => {
  const a = levelAnswers({ ...base, topics: { "voice-pitch": 2 } }, "guitar", 2);
  assert.deepEqual(a.levels, { guitar: 2 });
  assert.equal(a.topics["guitar-basic-chords"], 2, "last asked of a beginner");
  assert.equal(a.topics["guitar-caged"], undefined, "an intermediate player's own question");
  assert.equal(a.topics["voice-pitch"], 2, "another area is untouched");
  const b = levelAnswers(base, "guitar", 1);
  assert.equal(b.topics["guitar-caged"], 0);
  assert.equal(b.topics["guitar-extended-chords"], 0);
  assert.equal(b.topics["guitar-basic-chords"], undefined);
  const adv = levelAnswers(base, "guitar", 3);
  assert.equal(adv.topics["guitar-basic-chords"], 3);
  assert.equal(adv.topics["guitar-barre-chords"], 3);
  assert.equal(adv.topics["guitar-scales"], undefined);
});

test("levelAnswers: a new player has every topic at Not yet; an own answer is kept, down to the lines offered", () => {
  const n = levelAnswers({ ...base, topics: { "guitar-scales": 3 } }, "guitar", 0);
  assert.deepEqual(topicsFor("guitar").map((t) => n.topics[t.id]), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(rungsAt(1), [0, 1, 2]);
  assert.deepEqual(rungsAt(3), [0, 1, 2, 3]);
  assert.equal(levelAnswers({ ...base, topics: { "guitar-scales": 3 } }, "guitar", 1).topics["guitar-scales"], 2);
  assert.equal(levelAnswers({ ...base, topics: { "guitar-scales": 1 } }, "guitar", 3).topics["guitar-scales"], 1);
});

test("levels round-trip; bad ones are dropped", () => {
  const good: PlanAnswers = { ...base, areas: ["guitar", "voice"], levels: { guitar: 3, voice: 0 } };
  assert.deepEqual(migrateAnswers(good), good);
  assert.equal(migrateAnswers({ ...base, levels: { guitar: 7, piano: 1, voice: "new" } }).levels, undefined);
});

test("levelAnswers: what the level before filled in is asked afresh, an own answer is kept", () => {
  const inter = levelAnswers({ ...base, topics: { "guitar-scales": 1 } }, "guitar", 2);
  const beg = levelAnswers(inter, "guitar", 1);
  assert.equal(beg.topics["guitar-basic-chords"], undefined, "filled in at intermediate, a beginner's own question");
  assert.equal(beg.topics["guitar-scales"], 1);
  assert.equal(beg.topics["guitar-caged"], 0);
  assert.equal(levelAnswers(beg, "guitar", 2).topics["guitar-caged"], undefined);
});
