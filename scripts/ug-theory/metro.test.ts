import assert from "node:assert/strict";
import { test } from "node:test";
import { Metro, barBeatsFor, metroDots } from "./metro";
import { barsPlayed, cut, isSilent, mixGain, wavOf } from "./recorder";

test("barBeatsFor: a time signature's beats, the long ones split into bars the metronome has", () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8, 9, 12, 11].map(barBeatsFor), [2, 3, 4, 5, 6, 7, 4, 3, 6, 4]);
});

test("Metro: old or broken settings are repaired, and the 4/4 groove kept", () => {
  const m = new Metro({ sound: "drums", groove: "funk", drumVol: 7, click: { beats: ["loud"] } as never });
  assert.equal(m.beats, 4);
  assert.equal(m.named.id, "funk");
  assert.equal(m.prefs.drumVol, 1);
});

test("Metro: drums follow the beats, each meter with its own groove and pattern", () => {
  const m = new Metro({ sound: "drums", groove: "rock" });
  m.step("kick", 1);
  assert.equal(m.own?.drums.kick?.[1], "x");
  m.setBeats(3);
  assert.equal(m.named.id, "waltz");
  assert.equal(m.own === null, true);
  m.step("snare", 0);
  assert.equal(m.own?.drums.snare?.length, 12);
  m.setBeats(5);
  assert.equal(m.drumming, false); // the click plays instead
  m.setBeats(4);
  assert.equal(m.own?.drums.kick?.[1], "x");
  m.setGroove("pop");
  assert.equal(m.own === null, true);
});

test("Metro: a step goes on, accent, off", () => {
  const m = new Metro({ sound: "drums", groove: "pop" });
  const seen = [1, 2, 3].map(() => { m.step("tom", 2); return m.pattern.drums.tom?.[2]; });
  assert.deepEqual(seen, ["x", "X", "."]);
});

test("Metro: tap tempo, and the tempo's limits", () => {
  const m = new Metro({});
  assert.equal(m.tap(10), false);
  m.tap(10.5);
  assert.equal(m.bpm, 120);
  m.setBpm(1000);
  assert.equal(m.bpm, 220);
  m.setBpm(NaN);
  assert.equal(m.bpm, 220);
});

test("metroDots: one dot a beat in its tone", () => {
  const m = new Metro({});
  m.setStyle({ beats: ["bell", "silent", "normal"] });
  assert.deepEqual(metroDots(m).match(/data-t="\w+"/g), ['data-t="bell"', 'data-t="silent"', 'data-t="normal"']);
});

test("cut: exact samples across chunks, silence in a gap", () => {
  const c = (frame: number, ...data: number[]) => ({ frame, data: Float32Array.from(data) });
  assert.deepEqual([...cut([c(10, 1, 2, 3), c(13, 4, 5, 6), c(17, 8)], 11, 18)], [2, 3, 4, 5, 6, 0, 8]);
  assert.equal(cut([], 5, 3).length, 0);
});

test("barsPlayed: the nearest whole bar, one at least", () => {
  assert.deepEqual([0.3, 2.1, 2.9, 3.1, 8].map((s) => barsPlayed(s, 2)), [1, 1, 1, 2, 4]);
});

test("mixGain: the channels with sound share the level, an empty input takes none of it", () => {
  const chunk = (peaks: number[]) => ({ frame: 0, data: new Float32Array(1), peaks });
  assert.equal(mixGain([]), 1);
  assert.equal(mixGain([chunk([0.5, 0.0002])]), 1);
  assert.equal(mixGain([chunk([0.5, 0]), chunk([0, 0, 0, 0.4])]), 0.5);
});

test("wavOf: a 16-bit mono file, loud samples held to full scale", () => {
  const v = new DataView(wavOf(Float32Array.from([0, 1.5, -1]), 48000));
  assert.equal(v.byteLength, 50);
  assert.equal(v.getUint32(24, true), 48000);
  assert.deepEqual([44, 46, 48].map((i) => v.getInt16(i, true)), [0, 32767, -32767]);
  assert.equal(isSilent(new Float32Array(9)), true);
  assert.equal(isSilent(Float32Array.from([0, 0.2])), false);
});

/** A context whose clock the test moves, noting when each click's oscillator starts. */
function fakeAudio() {
  const starts: number[] = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} });
  const node = (): Record<string, unknown> => ({ gain: param(), frequency: param(), Q: param(), connect: (to: unknown) => to, stop() {}, start() {} });
  const ctx = {
    currentTime: 0, sampleRate: 100, outputLatency: 0, starts,
    createGain: () => ({ ...node(), context: ctx }),
    createBiquadFilter: node,
    createBufferSource: node,
    createOscillator: () => ({ ...node(), start: (t: number) => starts.push(Math.round(t * 1000) / 1000) }),
    createBuffer: (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
  };
  return ctx;
}
/** Runs the metronome's own scheduler up to `to` seconds. */
function run(m: Metro, ctx: ReturnType<typeof fakeAudio>, to: number) {
  for (; ctx.currentTime < to - 1e-9; ctx.currentTime += 0.025) (m as unknown as { schedule(): void }).schedule();
}

test("Metro: clicks on the beat, silent beats and silent bars left out, a new bar from the next beat", () => {
  const ctx = fakeAudio(), m = new Metro({});
  m.setBpm(120);
  m.setStyle({ beats: ["high", "silent"], playBars: 1, restBars: 1 });
  m.start(ctx as never, ctx.createGain() as never, 0);
  try {
    run(m, ctx, 3.5);
    assert.deepEqual(ctx.starts, [0, 2]); // bars of 1 s: heard, silent, heard, silent
    assert.equal(m.nextBar(3.2), 4);
    m.set({ clickVol: 0.5 }); // a volume doesn't move the grid
    assert.equal(m.nextBar(3.2), 4);
    ctx.starts.length = 0;
    m.setStyle({ beats: ["high", "normal", "normal"], restBars: 0 });
    run(m, ctx, 5);
    assert.deepEqual(ctx.starts, [4, 4.5, 5]);
    assert.equal(m.nextBar(4.1), 5.5);
  } finally { m.stop(); }
});

test("Metro: moving the drums' volume in the middle of a beat drops no hit", () => {
  const ctx = fakeAudio(), m = new Metro({ sound: "drums", custom: { drums: { kick: "xxxxxxxxxxxxxxxx" }, swing: 0 } });
  m.setBpm(60);
  m.start(ctx as never, ctx.createGain() as never, 0);
  try {
    for (let t = 0.1; t < 2; t += 0.1) { run(m, ctx, t); m.set({ drumVol: 0.5 }); }
    assert.deepEqual(ctx.starts.slice(0, 8), [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75]);
  } finally { m.stop(); }
});

test("Metro: the count-in clicks every beat, then the bars start, silent beats and silent bars counted from there", () => {
  const ctx = fakeAudio(), m = new Metro({ countIn: true });
  m.setBpm(120);
  m.setStyle({ beats: ["high", "silent"], subdivision: 2, playBars: 1, restBars: 1 });
  m.start(ctx as never, ctx.createGain() as never, 0);
  try {
    assert.equal(m.nextBar(0), 1); // a take waits for the count to end
    run(m, ctx, 3.5);
    assert.deepEqual(ctx.starts, [0, 0.5, 1, 1.25, 3, 3.25]);
    assert.equal(m.nextBar(3.2), 4);
  } finally { m.stop(); }
});

test("Metro: changes in the count-in: drums leave the count as it is, other beats count again", () => {
  const ctx = fakeAudio(), m = new Metro({ countIn: true });
  m.setBpm(120);
  m.start(ctx as never, ctx.createGain() as never, 0);
  try {
    run(m, ctx, 0.6);
    m.set({ sound: "drums" });
    assert.equal(m.nextBar(0.6), 2);
    m.setBeats(3);
    assert.equal(m.nextBar(0.6), 2.5); // a bar of 3 from the beat at 1 s
    m.setBpm(60); // the beat due at 1 s stays
    assert.equal(m.nextBar(0.6), 4);
  } finally { m.stop(); }
});

test("Metro: a broken count-in is repaired", () => {
  assert.deepEqual([undefined, "x", 1, true].map((countIn) => new Metro({ countIn } as never).prefs.countIn), [false, false, false, true]);
});
