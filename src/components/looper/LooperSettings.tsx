"use client";

import { useEffect, useState, type ReactNode } from "react";
import LevelMeter from "./LevelMeter";
import MasterControls from "./MasterOutput";
import type { LooperEngine, LooperSnapshot } from "@/lib/looper/engine";
import { getMidiInputs, onMidiDevicesChanged, requestMidiAccess, setMidiInputFilter } from "@/features/sound/keyboard/midi";
import { Slider, Modal, btn, Select } from "@/components/ui";
import { useLevelAtLeast } from "@/features/guide/Tier";
import ViewSwitch from "@/features/guide/ViewSwitch";
const MIDI_KEY = "musickit.looper.midi";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
      <h3 className="text-sm font-medium text-slate-100">{title}</h3>
      {children}
    </section>
  );
}

/** Everything about where sound comes from: audio interface, piano, MIDI keyboard and timing. */
export default function LooperSettings({ engine, snap, getLevel, onClose }: { engine: LooperEngine; snap: LooperSnapshot; getLevel: () => number; onClose: () => void }) {
  const ready = snap.status === "ready";
  // Advanced: the latency fix, and the pair of output channels (in view while it is not the main pair)
  const advanced = useLevelAtLeast("advanced", "Output channels and Latency fix");
  return (
    <Modal title="Looper settings" onClose={onClose}>
      <div className="flex flex-col gap-3">
        {!ready && <p className="rounded-lg border border-dashed border-slate-700 p-2.5 text-xs text-slate-400">The audio engine is starting. Settings apply once it is running.</p>}

        <ViewSwitch look="row" />
        <Group title="Inputs">
          <p className="text-xs text-slate-400">Add, remove, mute and solo inputs, and choose the audio interface, in the mixer on the looper page. Each input has its own channel choice, gain and level.</p>
        </Group>

        <Group title="Level">
          <LevelMeter getLevel={getLevel} />
          <p className="text-xs text-slate-500">Shows what is about to be recorded, from every source that is switched on.</p>
        </Group>

        <Group title="Output (master bus)">
          <div className="flex flex-wrap items-center gap-2">
            <MasterControls engine={engine} snap={snap} />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-400">
            Play through
            <Select
              size="sm"
              className="flex-1"
              value={snap.outputId}
              disabled={!snap.canChooseOutput || !ready}
              onChange={(id) => void engine.setOutputDevice(id)}
              aria-label="Audio output device"
              options={[{ value: "", label: "System default" }, ...snap.outputs.map((o) => ({ value: o.id, label: o.label }))]}
            />
          </label>
          {snap.outputChannels > 2 && (advanced || snap.outputPair !== 0) && (
            <label className="flex items-center gap-2 text-xs text-slate-400">
              Output channels
              <Select
                size="sm"
                value={snap.outputPair}
                onChange={(pair) => engine.setOutputPair(pair)}
                aria-label="Pair of output channels"
                options={Array.from({ length: Math.floor(snap.outputChannels / 2) }, (_, i) => ({ value: i, label: `${i * 2 + 1} and ${i * 2 + 2}${i === 0 ? " (main)" : ""}` }))}
              />
            </label>
          )}
          {ready && !snap.canChooseOutput && <p className="text-xs text-amber-300">This browser cannot choose the output. Use Chrome or Edge, or set the interface as the system output.</p>}
          <p className="text-xs text-slate-500">The global output is the master bus: this is the same volume and effect chain as the Master row in the mixer.</p>
        </Group>

        <MidiGroup />

        <Group title="Timing">
          <label className="flex items-center justify-between gap-2 text-xs text-slate-400">
            Quantise recordings
            <Select
              size="sm"
              value={snap.metronome.quantise}
              onChange={(quantise) => engine.do({ type: "metronome.set", patch: { quantise } })}
              aria-label="Quantise recordings to the metronome"
              options={[
                { value: "bar" as const, label: "start and stop on whole bars" },
                { value: "beat" as const, label: "start and stop on whole beats" },
                { value: "off" as const, label: "off: start and stop when pressed" },
              ]}
            />
          </label>
          {advanced && <label className="flex items-center gap-2 text-xs text-slate-400">
            Latency fix
            <Slider min={0} max={250} step={1} value={snap.latencyMs} onChange={(v) => engine.setLatencyMs(v)} className="flex-1" aria-label="Latency compensation in milliseconds" />
            <span className="w-14 tabular-nums">{snap.latencyMs} ms</span>
          </label>}
          {advanced && <p className="text-xs text-slate-500">Applies to microphones and audio interfaces, not to the keyboard. If new takes sound late against the loop, raise it until they line up.</p>}
        </Group>
      </div>
    </Modal>
  );
}

/** Connect a MIDI keyboard and choose which one plays the piano. */
function MidiGroup() {
  const [status, setStatus] = useState<"off" | "connecting" | "on" | "error">("off");
  const [error, setError] = useState<string | null>(null);
  const [inputs, setInputs] = useState<{ id: string; name: string }[]>([]);
  const [selected, setSelected] = useState("");

  const refresh = () => setInputs(getMidiInputs().map((i) => ({ id: i.id, name: i.name ?? "MIDI input" })));

  const connect = async () => {
    setStatus("connecting");
    setError(null);
    const r = await requestMidiAccess();
    if (!r.success) {
      setStatus("error");
      setError(r.error ?? "Could not open MIDI.");
      return;
    }
    setStatus("on");
    refresh();
  };

  useEffect(() => {
    let saved = "";
    try {
      saved = window.localStorage.getItem(MIDI_KEY) ?? "";
    } catch {
      /* ignore */
    }
    setSelected(saved);
    setMidiInputFilter(saved || null);
    const off = onMidiDevicesChanged(refresh);
    if (getMidiInputs().length) {
      setStatus("on");
      refresh();
    }
    return off;
  }, []);

  const choose = (id: string) => {
    setSelected(id);
    setMidiInputFilter(id || null);
    try {
      window.localStorage.setItem(MIDI_KEY, id);
    } catch {
      /* ignore */
    }
  };

  return (
    <Group title="MIDI keyboard">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={() => void connect()} disabled={status === "connecting"}>
          {status === "connecting" ? "Connecting…" : status === "on" ? "Reconnect" : "Connect MIDI"}
        </button>
        <span className="text-xs text-slate-400">
          {status === "on" ? `${inputs.length} device${inputs.length === 1 ? "" : "s"} found` : status === "error" ? "" : "Not connected"}
        </span>
      </div>
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      {status === "on" && (
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          Play the piano from
          <Select size="lg" value={selected} onChange={choose} aria-label="MIDI device" options={[{ value: "", label: "All MIDI devices" }, ...inputs.map((i) => ({ value: i.id, label: i.name }))]} />
        </label>
      )}
      <p className="text-xs text-slate-500">A MIDI keyboard or the MIDI port of your interface plays the on-screen piano, and the piano can be recorded into the loop. MIDI carries notes, not sound, so the sound you hear and record comes from the piano voice. Works in Chrome and Edge.</p>
    </Group>
  );
}
