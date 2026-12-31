import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { findGroove, grooveBassCells, grooveDrumCells } from "../sequencer/grooves";
import { DEFAULT_LEVEL, JamRig, clampLevel } from "./rig";

describe("jam part levels", () => {
  it("repairs a saved level", () => {
    assert.deepEqual(clampLevel(undefined), DEFAULT_LEVEL);
    assert.deepEqual(clampLevel({ volume: 2, muted: true }), { volume: 1, muted: true });
    assert.deepEqual(clampLevel({ volume: -1 }), { volume: 0, muted: false });
    assert.deepEqual(clampLevel({ volume: "x" as unknown as number, muted: "yes" as unknown as boolean }), DEFAULT_LEVEL);
  });

  it("saves and loads each part's level, without audio", () => {
    const rig = new JamRig();
    rig.setLevel("drums", { volume: 0.4 });
    rig.setLevel("bass", { muted: true });
    assert.deepEqual(rig.snapshot().parts.drums.volume, 0.4);
    const again = new JamRig();
    again.load(JSON.parse(JSON.stringify(rig.save())));
    const parts = again.snapshot().parts;
    assert.equal(parts.drums.volume, 0.4);
    assert.equal(parts.drums.muted, false);
    assert.equal(parts.bass.muted, true);
    assert.equal(parts.bass.volume, 1);
  });

  it("saves and loads the master volume, repaired, full by default", () => {
    const rig = new JamRig();
    assert.equal(rig.snapshot().master, 1);
    rig.setMaster(0.3);
    assert.equal(rig.snapshot().master, 0.3);
    const again = new JamRig();
    again.load(JSON.parse(JSON.stringify(rig.save())));
    assert.equal(again.snapshot().master, 0.3);
    again.setMaster(5);
    assert.equal(again.snapshot().master, 1);
    again.load({ bpm: 90, parts: {} });
    assert.equal(again.snapshot().master, 1);
  });

  it("mutes the following click by default and saves its mute", () => {
    assert.equal(new JamRig().snapshot().click.muted, false);
    const rig = new JamRig({ followClick: true });
    assert.equal(rig.snapshot().click.muted, true);
    rig.setClickMuted(false);
    const again = new JamRig({ followClick: true });
    again.load(JSON.parse(JSON.stringify(rig.save())));
    assert.equal(again.snapshot().click.muted, false);
    const old = new JamRig({ followClick: true });
    old.load({ bpm: 90, parts: {}, click: { volume: 0.5 } });
    assert.equal(old.snapshot().click.muted, true);
  });
});

describe("jam grooves", () => {
  const swings = (r: JamRig) => [r.save().parts.drums?.swing, r.save().parts.bass?.swing];

  it("sets drums and bass from a groove, with its swing", () => {
    const rig = new JamRig();
    rig.setGroove("funk");
    const p = rig.snapshot().parts;
    assert.equal(rig.snapshot().groove, "funk");
    assert.deepEqual(p.drums.state.cells, grooveDrumCells(findGroove("funk")!));
    assert.deepEqual(p.bass.state.cells, grooveBassCells(findGroove("funk")!));
    assert.equal(p.drums.state.bars, 1);
    assert.deepEqual(swings(rig), [0, 0]);
    rig.setGroove("swing");
    assert.deepEqual(swings(rig), [1, 1]);
  });

  it("an edited step is Custom and survives a reload", () => {
    const rig = new JamRig();
    rig.setGroove("funk");
    rig.setStep("drums", 0, 3, 2);
    assert.equal(rig.snapshot().groove, null);
    assert.equal(rig.snapshot().parts.drums.state.cells[0][3], 2);
    const again = new JamRig();
    again.load(JSON.parse(JSON.stringify(rig.save())));
    assert.equal(again.snapshot().groove, null);
    assert.equal(again.snapshot().parts.drums.state.cells[0][3], 2);
  });

  it("restores a saved groove without reloading the cells", () => {
    const rig = new JamRig();
    rig.setGroove("rock");
    const saved = JSON.parse(JSON.stringify(rig.save()));
    saved.parts.drums.cells[0][3] = 2;
    const again = new JamRig();
    again.load(saved);
    assert.equal(again.snapshot().groove, "rock");
    assert.equal(again.snapshot().parts.drums.state.cells[0][3], 2);
  });

  it("clear, preset and bars make it Custom", () => {
    for (const edit of [(r: JamRig) => r.clear("bass"), (r: JamRig) => r.loadPreset("drums", "rock"), (r: JamRig) => r.setBars("drums", 2)]) {
      const rig = new JamRig();
      rig.setGroove("pop");
      edit(rig);
      assert.equal(rig.snapshot().groove, null);
    }
    const rig = new JamRig();
    rig.setGroove("swing");
    rig.loadPreset("drums", "rock");
    assert.equal(rig.save().parts.drums?.swing, 0);
  });

  it("a key change keeps the groove and the cells", () => {
    const rig = new JamRig();
    rig.setGroove("pop");
    const before = JSON.stringify(rig.snapshot().parts.bass.state.cells);
    rig.setDrone({ root: 2 });
    assert.equal(rig.snapshot().groove, "pop");
    assert.equal(JSON.stringify(rig.snapshot().parts.bass.state.cells), before);
    assert.equal(rig.key(), 2);
  });

  it("an old save has no groove and no swing", () => {
    const rig = new JamRig();
    rig.setGroove("swing");
    rig.load({ bpm: 90, parts: {} });
    assert.equal(rig.snapshot().groove, null);
    const fresh = new JamRig();
    fresh.load({ bpm: 90, parts: {} });
    assert.equal(fresh.snapshot().groove, null);
    assert.deepEqual(swings(fresh), [0, 0]);
  });
});

describe("beats in a bar", () => {
  const drums = (r: JamRig) => JSON.stringify(r.snapshot().parts.drums.state.cells);

  it("brings a 3/4 groove, and the 4/4 pattern back as it was", () => {
    const rig = new JamRig();
    rig.setGroove("funk");
    rig.setStep("drums", 0, 3, 2);
    const four = drums(rig);
    rig.setBeats(3);
    assert.equal(rig.snapshot().groove, "waltz");
    assert.equal(rig.snapshot().parts.drums.steps, 12);
    rig.setGroove("jazz-waltz");
    assert.equal(rig.snapshot().swing, 1);
    rig.setBeats(4);
    assert.equal(drums(rig), four);
    assert.equal(rig.snapshot().groove, null);
    assert.equal(rig.snapshot().swing, 0);
    rig.setBeats(6);
    assert.equal(rig.snapshot().groove, "jazz-waltz");
  });

  it("saves the bar, the click's style and both patterns", () => {
    const rig = new JamRig();
    rig.setGroove("funk");
    rig.setBeats(3);
    rig.setClickStyle({ subdivision: 3, restBars: 2 });
    const again = new JamRig();
    again.load(JSON.parse(JSON.stringify(rig.save())));
    assert.deepEqual(again.snapshot().click.style, rig.snapshot().click.style);
    assert.equal(again.snapshot().groove, "waltz");
    again.setBeats(4);
    assert.equal(again.snapshot().groove, "funk");
    assert.deepEqual(again.snapshot().parts.drums.state.cells, grooveDrumCells(findGroove("funk")!));
  });

  it("has no drums or bass in 5 and 7, and keeps their pattern", () => {
    const rig = new JamRig();
    rig.setGroove("funk");
    const before = drums(rig);
    rig.setBeats(5);
    assert.equal(rig.snapshot().bandPlays, false);
    rig.setBeats(4);
    assert.equal(rig.snapshot().bandPlays, true);
    assert.equal(drums(rig), before);
  });

  it("a groove brings its beats", () => {
    const rig = new JamRig();
    rig.setGroove("waltz");
    assert.equal(rig.snapshot().click.style.beats.length, 3);
    rig.setGroove("rock");
    assert.equal(rig.snapshot().click.style.beats.length, 4);
  });

  it("recorded loops hold the beats", () => {
    const rig = new JamRig();
    rig.follow({ busy: () => false, locksTempo: () => true, onGrid() {}, startAt() {}, stopAt() {}, onTempo() {} });
    rig.setBeats(3);
    assert.equal(rig.snapshot().click.style.beats.length, 4);
  });

  it("one swing for all; a preset leaves the one set by hand", () => {
    const rig = new JamRig();
    rig.setSwing(0.5);
    rig.loadPreset("drums", "rock");
    assert.deepEqual([rig.save().parts.drums?.swing, rig.save().parts.bass?.swing, rig.snapshot().swing], [0.5, 0.5, 0.5]);
  });
});
