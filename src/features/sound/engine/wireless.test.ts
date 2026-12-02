import { test } from "node:test";
import assert from "node:assert/strict";
import { lateOutput, looksWireless, outputInUse, playAheadFor } from "./wireless";

const out = (deviceId: string, label: string) => ({ kind: "audiooutput", deviceId, label });
const inp = (deviceId: string, label: string) => ({ kind: "audioinput", deviceId, label });

test("Bluetooth headphones and speakers are known by name; wired and built-in outputs are not", () => {
  for (const l of ["AirPods Pro", "Default - AirPods (Bluetooth)", "Galaxy Buds2", "WH-1000XM5", "Bose QC45", "JBL Flip 6", "Headphones (Bluetooth)"]) assert.equal(looksWireless(l), true, l);
  for (const l of ["MacBook Pro Speakers (Built-in)", "External Headphones", "Scarlett 2i2 USB", "LG HDR 4K (DisplayPort)"]) assert.equal(looksWireless(l), false, l);
});

test("the output in use is the chosen one, else the default, else the mic's name where outputs are not listed (Safari)", () => {
  const list = [out("default", "Default - AirPods Pro (Bluetooth)"), out("a", "AirPods Pro (Bluetooth)"), out("b", "MacBook Pro Speakers")];
  assert.equal(outputInUse(list, null), "AirPods Pro (Bluetooth)");
  assert.equal(outputInUse(list, "b"), "MacBook Pro Speakers");
  assert.equal(outputInUse([inp("x", "AirPods Pro")], null), "AirPods Pro");
});

test("a late output: wireless by name with a typical delay unless measured, or any output measured as late", () => {
  assert.deepEqual(lateOutput("AirPods Pro (Bluetooth)"), { name: "AirPods Pro", lateMs: 160 });
  assert.deepEqual(lateOutput("AirPods Pro", 0.22), { name: "AirPods Pro", lateMs: 220 });
  assert.equal(lateOutput("Speakers", 0.2)?.lateMs, 200);
  assert.equal(lateOutput("Speakers", 0.02), null);
});

test("the play-ahead adds the delay to the usual lag, to 10 ms, within the max", () => {
  assert.equal(playAheadFor({ name: "", lateMs: 160 }, 90, 1000), 250);
  assert.equal(playAheadFor({ name: "", lateMs: 2000 }, 90, 1000), 1000);
});
