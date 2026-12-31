import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CLICK_MAX_BPM, ClickTrack, DEFAULT_CLICK, DEFAULT_CLICK_STYLE, beatIndexAt, beatOf, clampClick, clampClickStyle, clickOffsets, nextTone, resizeBeats, tapTempo, toneAt, type ClickStyle } from "./click";

describe("click", () => {
  it("keeps every field in range and falls back on rubbish", () => {
    assert.deepEqual(clampClick(null), DEFAULT_CLICK);
    assert.deepEqual(clampClick({ bpm: 999, beatsPerBar: 0, volume: NaN }), { bpm: CLICK_MAX_BPM, beatsPerBar: 1, volume: DEFAULT_CLICK.volume });
    assert.equal(clampClick({ bpm: 90.6 }).bpm, 91);
  });
  it("finds the beat of the bar, also before the anchor", () => {
    assert.equal(beatOf(0, 4), 0);
    assert.equal(beatOf(5, 4), 1);
    assert.equal(beatOf(-1, 4), 3);
  });
  it("counts beats from the anchor", () => {
    assert.equal(beatIndexAt(9, 10, 120), -1);
    assert.equal(beatIndexAt(10, 10, 120), 0);
    assert.equal(beatIndexAt(11.49, 10, 120), 2);
    assert.equal(beatIndexAt(11.5, 10, 120), 3);
  });
  it("taps a tempo from the recent taps", () => {
    assert.equal(tapTempo([1]), null);
    assert.equal(tapTempo([1, 1.5, 2, 2.5]), 120);
    // an old tap 5 s back is forgotten
    assert.equal(tapTempo([0, 5, 6]), 60);
    assert.equal(tapTempo([0, 0.01]), CLICK_MAX_BPM);
  });
});

describe("click style", () => {
  it("repairs a saved style", () => {
    assert.deepEqual(clampClickStyle(null), DEFAULT_CLICK_STYLE);
    assert.deepEqual(clampClickStyle({ beats: ["bell"], subdivision: 9, sound: "x", playBars: 99, restBars: -1 } as never), { ...DEFAULT_CLICK_STYLE, playBars: 8, restBars: 0 });
    assert.deepEqual(clampClickStyle({ beats: ["bell", "x", "silent"] as never }).beats, ["bell", "normal", "silent"]);
  });
  it("keeps the tones when the bar changes, and steps through them", () => {
    assert.deepEqual(resizeBeats(["bell", "silent", "normal", "high"], 3), ["bell", "silent", "normal"]);
    assert.deepEqual(resizeBeats(["bell", "silent"], 3), ["bell", "silent", "normal"]);
    assert.equal(nextTone("silent"), "normal");
  });
  it("divides a beat, swing moving only the off-beat eighth", () => {
    assert.deepEqual(clickOffsets(1, 1), [0]);
    assert.deepEqual(clickOffsets(2, 0), [0, 0.5]);
    assert.ok(Math.abs(clickOffsets(2, 1)[1] - 2 / 3) < 1e-9);
    assert.deepEqual(clickOffsets(3, 1), [0, 1 / 3, 2 / 3]);
    assert.deepEqual(clickOffsets(4, 0), [0, 0.25, 0.5, 0.75]);
  });
  it("leaves the bars after the played ones silent, then comes back", () => {
    const style: ClickStyle = { ...DEFAULT_CLICK_STYLE, beats: ["bell", "normal", "silent"], playBars: 2, restBars: 1 };
    assert.deepEqual(Array.from({ length: 10 }, (_, i) => toneAt(style, i)), ["bell", "normal", "silent", "bell", "normal", "silent", "silent", "silent", "silent", "bell"]);
  });
});

describe("click track", () => {
  /** the start times of every oscillator while the clock runs from 0 to `seconds` */
  function clicks(style: ClickStyle | undefined, seconds: number, swing = 0) {
    const times: number[] = [];
    const param = { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} };
    const node = () => ({ gain: param, frequency: param, type: "", connect: (n: unknown) => n, disconnect() {}, start: (t: number) => void times.push(Math.round(t * 1000) / 1000), stop() {} });
    const ctx = { currentTime: 0, createGain: node, createOscillator: node };
    const track = new ClickTrack(ctx as unknown as AudioContext, node() as unknown as AudioNode);
    track.start({ bpm: 60, beatsPerBar: style?.beats.length ?? 4, volume: 1, style, swing }, 0);
    for (; ctx.currentTime < seconds; ctx.currentTime += 0.025) (track as unknown as { schedule(): void }).schedule();
    track.dispose();
    return times.filter((t) => t < seconds);
  }
  it("clicks once a beat without a style", () => assert.deepEqual(clicks(undefined, 4), [0, 1, 2, 3]));
  it("clicks each part of a beat once", () => {
    assert.deepEqual(clicks({ ...DEFAULT_CLICK_STYLE, subdivision: 4 }, 2), [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75]);
    assert.deepEqual(clicks({ ...DEFAULT_CLICK_STYLE, subdivision: 2 }, 2, 1), [0, 0.667, 1, 1.667]);
  });
  it("a silent beat is silent all through", () => {
    assert.deepEqual(clicks({ ...DEFAULT_CLICK_STYLE, beats: ["silent", "high"], subdivision: 2 }, 4), [1, 1.5, 3, 3.5]);
  });
});
