import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { wordDiff } from "./wordDiff";

const diff = (a: string, b: string) => {
  const x = a.split(" "), y = b.split(" ");
  const d = wordDiff(x, y);
  return [x.filter((_, i) => d.gone[i]).join(" "), y.filter((_, i) => d.added[i]).join(" ")];
};

describe("wordDiff", () => {
  it("marks nothing in the same text", () => assert.deepEqual(diff("play the scale", "play the scale"), ["", ""]));
  it("marks the words that go and the new ones", () => assert.deepEqual(diff("press Play to hear the 3rds now please", "press Play to hear the exercise now please"), ["3rds", "exercise"]));
  it("marks an added sentence only on the new side", () => assert.deepEqual(diff("it is the D chord.", "it is the D chord. Mute the string."), ["", "Mute the string."]));
  it("takes one kept word between two changes into the mark", () => assert.deepEqual(diff("we slide the shape up here", "we move the finger up here"), ["slide the shape", "move the finger"]));
  it("reads an empty side", () => assert.deepEqual(wordDiff([], ["new"]), { gone: [], added: [true] }));
});
