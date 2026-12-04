"use client";

import { useEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent, type PointerEvent as RPointerEvent, type RefObject } from "react";
import Icon from "../Icon";
import EffectsModal from "./EffectsModal";
import LoopEditor from "./LoopEditor";
import EffectWidgets from "./EffectWidgets";
import { setWidgetSpawn } from "./widgets";
import { GROUP_COLOURS, LOOP_R, STAGE_H, resizeRect, type Corner, STAGE_W, type ChannelInfo, type GroupInfo, type LooperEngine, type LooperSnapshot } from "@/lib/looper/engine";
import { CARD_TOP, CARD_W, arrangeStage } from "@/lib/looper/layout";
import type { LooperAction } from "@/lib/looper/actions";
import { droneName } from "@/features/instruments/model";
import { Slider, InfoTip, tbtn, Select } from "@/components/ui";
import { useLevelAtLeast } from "@/features/guide/Tier";

/** Loops and sequencers sit on a bordered card so they stand out from the stage and the group colours (its size: `layout.ts`). */
const card = "absolute z-10 flex flex-col items-center gap-1.5 rounded-xl border border-slate-500/80 bg-slate-950/85 p-1.5 shadow-md shadow-black/50";
const controlsBox = "flex w-full flex-col gap-1 rounded-lg border border-slate-700 bg-slate-900/70 p-1";

const RING = 40;
const CIRC = 2 * Math.PI * RING;

/** Drag with the pointer: calls onMove with the distance moved in stage units; calls onClick if it never moved. */
function startDrag(e: RPointerEvent, stage: HTMLElement | null, onMove: (dx: number, dy: number) => void, onClick?: () => void) {
  if (!stage || e.button !== 0) return;
  const rect = stage.getBoundingClientRect();
  const sx = e.clientX, sy = e.clientY;
  let moved = false;
  const move = (ev: PointerEvent) => {
    const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    onMove((dx / rect.width) * STAGE_W, (dy / rect.height) * STAGE_H);
  };
  const up = () => {
    window.removeEventListener("pointermove", move);
    if (!moved) onClick?.();
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up, { once: true });
}

const arrowStep = (e: RKeyboardEvent): [number, number] | null => {
  if (!e.altKey) return null;
  const k = e.key;
  const d = e.shiftKey ? 40 : 12;
  return k === "ArrowLeft" ? [-d, 0] : k === "ArrowRight" ? [d, 0] : k === "ArrowUp" ? [0, -d] : k === "ArrowDown" ? [0, d] : null;
};

/** The looping stage: loops are circles with a progress ring; coloured groups are boxes you can move and resize. A loop inside a group plays through that group's bus. */
export default function LoopStage({ engine, snap, openSeqs, onToggleSeq, fill = false, patchSeq = false, pins = false }: { patchSeq?: boolean; /** effect widgets on the stage (the fixed layout); the canvas views show them as canvas widgets */ pins?: boolean; engine: LooperEngine; snap: LooperSnapshot; openSeqs: string[]; onToggleSeq: (id: string) => void; fill?: boolean }) {
  const stage = useRef<HTMLDivElement>(null);
  const [fxFor, setFxFor] = useState<string | null>(null);
  const [editFor, setEditFor] = useState<number | null>(null);
  const editCh = snap.channels.find((c) => c.id === editFor && c.state !== "empty") ?? null;
  const ready = snap.status === "ready";
  const busy = snap.channels.some((c) => c.state === "recording" || c.state === "armed");
  const firstTake = snap.loopSeconds === null;
  // the transport is heading to play (its button shows Stop); group and item buttons show Stop only for armed things then
  const going = snap.transport.state === "countIn" || snap.transport.state === "running";
  const baseBars = (() => {
    if (snap.loopSeconds === null) return null;
    const b = (snap.loopSeconds * snap.metronome.bpm) / 60 / snap.metronome.beatsPerBar;
    return Math.round(b) >= 1 && Math.abs(b - Math.round(b)) < 0.02 ? Math.round(b) : null;
  })();
  const fxGroup = snap.groups.find((g) => g.id === fxFor) ?? null;
  // Standard: the stage's own toolbar (auto layout and its help) and a group's effects
  const standard = useLevelAtLeast("standard", "Auto layout, stage help and group effects");

  // The stage is drawn at 100% whatever the size of its widget or of a group: resizing shows more or less of it and never scales
  // loops, sequencers or text (the canvas zoom does that). The part past the widget scrolls.
  const frame = useRef<HTMLDivElement>(null);
  // Auto layout: groups side by side, each one's loops on its grid and its sequencers below them, in one undo step
  const arrange = () => {
    const items = [
      ...snap.channels.map((c) => ({ kind: "loop" as const, id: c.id, groupId: c.groupId })),
      ...snap.sequencers.map((q) => ({ kind: "seq" as const, id: q.id, groupId: q.groupId })),
    ];
    const plan = arrangeStage(snap.groups, items);
    const actions: LooperAction[] = [
      ...plan.groups.map((g): LooperAction => ({ type: "group.set", id: g.id, patch: { x: g.x, y: g.y, w: g.w, h: g.h } })),
      ...plan.spots.map((p): LooperAction => (p.kind === "loop" ? { type: "loop.move", id: Number(p.id), x: p.x, y: p.y } : { type: "sequencer.move", id: String(p.id), x: p.x, y: p.y })),
    ];
    if (actions.length) engine.do({ type: "batch", label: "Auto layout", actions });
  };
  // new effect widgets appear in the part of the stage you are looking at
  useEffect(() => {
    setWidgetSpawn(() => {
      const el = frame.current;
      return el ? { x: el.scrollLeft, y: el.scrollTop } : { x: 0, y: 0 };
    });
    return () => setWidgetSpawn(null);
  }, []);

  return (
    <div className={`flex flex-col gap-1 ${fill ? "min-h-0 flex-1" : ""}`}>
      {standard && <div className="flex items-center justify-end gap-1">
        <button type="button" className={tbtn} onClick={arrange} disabled={!snap.groups.length && !snap.channels.length && !snap.sequencers.length} title="Auto layout: groups side by side, loops in a grid, sequencers below them" aria-label="Auto layout the stage"><Icon name="layout-dashboard" size={13} /></button>
        <InfoTip label="Stage help">
          <p><b>Size:</b> make the {fill ? "widget" : "section"} bigger or smaller to show more or less of the stage; loops and groups keep their size.</p>
          <p><b>Auto layout:</b> the grid button lines up the groups with their loops and sequencers.</p>
          <p><b>Move around:</b> scroll, or drag empty space on the stage.</p>
          <p><b>Effect widgets:</b> the round + button, Widgets, or the dashboard button on an effect.{pins ? " Its controls appear on the stage; drag the title to place it." : " It appears on the canvas."}</p>
        </InfoTip>
      </div>}
      <div
        ref={frame}
        className={`overflow-auto rounded-xl border border-slate-800 bg-slate-950/60 ${fill ? "min-h-0 flex-1" : "max-h-[88vh]"}`}
        onPointerDown={(e) => {
          // drag empty space to pan
          const el = frame.current;
          if (!el || e.button !== 0 || e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.pan) return;
          const sx = e.clientX, sy = e.clientY, l = el.scrollLeft, t = el.scrollTop;
          const move = (ev: PointerEvent) => {
            el.scrollLeft = l - (ev.clientX - sx);
            el.scrollTop = t - (ev.clientY - sy);
          };
          window.addEventListener("pointermove", move);
          window.addEventListener("pointerup", () => window.removeEventListener("pointermove", move), { once: true });
        }}
      >
        <div data-pan="1" style={{ width: STAGE_W, height: STAGE_H }}>
          <div data-pan="1" className="relative select-none" style={{ width: STAGE_W, height: STAGE_H }}>
            {pins && <EffectWidgets engine={engine} snap={snap} drag={(e, onMove) => startDrag(e, stage.current, onMove)} />}
      <div ref={stage} data-pan="1" className="relative select-none" style={{ width: STAGE_W, height: STAGE_H }}>
        {snap.groups.map((g) => (
          <GroupBox key={g.id} engine={engine} g={g} stage={stage} count={snap.channels.filter((c) => c.groupId === g.id && c.state !== "empty").length + snap.sequencers.filter((q) => q.groupId === g.id).length} running={snap.channels.some((c) => c.groupId === g.id && c.state !== "empty" && c.active && going) || snap.sequencers.some((q) => q.groupId === g.id && q.playing && going)} onFx={() => setFxFor(g.id)} />
        ))}
        {snap.channels.map((c) => {
          const g = snap.groups.find((x) => x.id === c.groupId);
          return <LoopCircle key={c.id} engine={engine} ch={c} colour={g?.colour ?? "#94a3b8"} stage={stage} ready={ready} busy={busy} firstTake={firstTake} baseBars={baseBars} onEdit={() => setEditFor(c.id)} going={going} />;
        })}
        {snap.sequencers.map((q) => {
          const g = snap.groups.find((x) => x.id === q.groupId);
          return <SeqCircle key={q.id} engine={engine} q={q} strip={snap.inputs.find((i) => i.kind === "sequencer" && i.sourceId === q.id)} colour={g?.colour ?? "#94a3b8"} stage={stage} open={openSeqs.includes(q.id)} onOpen={() => onToggleSeq(q.id)} patchId={patchSeq} going={going} />;
        })}
      </div>
          </div>
        </div>
      </div>
      {editCh && <LoopEditor engine={engine} ch={editCh} colour={snap.groups.find((g) => g.id === editCh.groupId)?.colour ?? "#94a3b8"} onClose={() => setEditFor(null)} />}
      {fxGroup && standard && <GroupEffects engine={engine} g={fxGroup} onClose={() => setFxFor(null)} />}
    </div>
  );
}

function LoopCircle({ engine, ch, colour, stage, ready, busy, firstTake, baseBars, onEdit, going }: { engine: LooperEngine; ch: ChannelInfo; colour: string; stage: RefObject<HTMLDivElement | null>; ready: boolean; busy: boolean; firstTake: boolean; baseBars: number | null; onEdit: () => void; going: boolean }) {
  // armed and the transport playing: the button stops it; otherwise it plays (arming starts the transport)
  const on = ch.active && going && ch.state !== "empty";
  const arc = useRef<SVGCircleElement>(null);
  const pulse = useRef<SVGCircleElement>(null);
  const barEl = useRef<HTMLSpanElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const iconBox = useRef<HTMLSpanElement>(null);
  // Simple: the circle, the name, the volume, play and clear. Standard: mute and solo (each in view while it is on) and the
  // length of the next take. Advanced: the waveform editor.
  const standard = useLevelAtLeast("standard", "Loop length, Mute and Solo");
  const advanced = useLevelAtLeast("advanced", "Waveform and edits");
  const recording = ch.state === "recording" || ch.state === "armed";
  const isFreeTake = recording && ch.plan === 0 && (firstTake || ch.state === "recording");
  const running = ch.state === "recording" && ch.plan > 0; // a planned take runs to its end on its own
  const label = isFreeTake ? "Stop the take" : running ? "Recording to the loop end" : recording ? "Cancel" : ch.state === "empty" ? "Record" : "Re-record";
  const act = () => (running ? undefined : recording ? engine.do({ type: "record.stop" }) : engine.do({ type: "loop.record", id: ch.id }));
  const live = ch.state === "recording" ? "var(--color-rose-400)" : ch.state === "armed" ? "var(--color-amber-400)" : colour;

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (pulse.current) {
        // recording: a slow pulse that swells and shivers with the signal arriving on this loop
        const lv = engine.getCaptureLevel(ch.id);
        const t = performance.now() / 1000;
        const sc = 1 + 0.06 * Math.sin(t * 4) + lv * 0.28 + lv * 0.05 * Math.sin(t * 38);
        pulse.current.style.transform = `scale(${sc})`;
        pulse.current.style.opacity = String(0.35 + lv * 0.6);
      }
      if (barEl.current) {
        const st = engine.getTakeStatus(ch.id);
        // the bar being recorded over the bars it is heading for (3/4, then 5/8 as a free take grows) and the beat in the bar
        barEl.current.textContent = st && st.phase !== "armed" ? `${st.bar}/${st.totalBars} \u00b7 ${st.beat}` : "";
      }
      const cd = engine.getCaptureCountdown(ch.id);
      if (count.current && iconBox.current) {
        count.current.textContent = cd ? String(cd.beats) : "";
        count.current.style.color = cd?.ending ? "var(--color-rose-400)" : "var(--color-amber-400)";
        iconBox.current.style.opacity = cd ? "0.25" : "1";
      }
      const p = ch.state === "recording" ? null : engine.getChannelPosition(ch.id);
      if (arc.current) arc.current.style.strokeDashoffset = String(CIRC * (1 - (ch.state === "empty" || isFreeTake || p === null ? 0 : p)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, ch.id, ch.state, isFreeTake]);

  const onPointerDown = (e: RPointerEvent) => {
    const base = { x: ch.x, y: ch.y };
    startDrag(e, stage.current, (dx, dy) => engine.do({ type: "loop.move", id: ch.id, x: base.x + dx, y: base.y + dy }), () => ready && !(busy && !recording) && act());
  };
  const onKeyDown = (e: RKeyboardEvent) => {
    const s = arrowStep(e);
    if (s) {
      e.preventDefault();
      engine.do({ type: "loop.move", id: ch.id, x: ch.x + s[0], y: ch.y + s[1] });
    }
  };
  const size = LOOP_R * 2 - 8;
  return (
    <div className={card} style={{ width: CARD_W, left: `${(ch.x / STAGE_W) * 100}%`, top: `${(ch.y / STAGE_H) * 100}%`, transform: `translate(-50%, -${CARD_TOP}px)` }}>
      <button type="button" onPointerDown={onPointerDown} onKeyDown={onKeyDown} onClick={(e) => e.detail === 0 && ready && !(busy && !recording) && act()} aria-label={`${label}: ${ch.name}. Drag to move; Alt and arrow keys move it.`} title={`${label} (drag to move)`} className="relative grid cursor-grab place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-sky-400 active:cursor-grabbing" style={{ width: size, height: size, touchAction: "none" }}>
        <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
          <circle cx="50" cy="50" r={RING} fill={ch.state === "empty" ? "none" : `color-mix(in oklab, ${live} 13%, transparent)`} className="stroke-slate-800" strokeWidth="8" strokeDasharray={ch.state === "armed" ? "4 5" : undefined} />
          {ch.state === "recording" ? (
            <circle ref={pulse} cx="50" cy="50" r={RING} fill={`color-mix(in oklab, ${live} 33%, transparent)`} stroke={live} strokeWidth="6" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
          ) : (
            <circle ref={arc} cx="50" cy="50" r={RING} fill="none" stroke={live} strokeWidth="8" strokeLinecap="round" strokeDasharray={CIRC} strokeDashoffset={CIRC} transform="rotate(-90 50 50)" opacity={ch.muted || !ch.active ? 0.3 : 1} />
          )}
        </svg>
        <span ref={count} className="pointer-events-none absolute text-lg font-semibold tabular-nums" aria-hidden />
        <span ref={iconBox} className="absolute grid place-items-center" style={{ color: live }}>
          <Icon name={isFreeTake ? "square" : running ? "circle" : recording ? "x" : ch.state === "empty" ? "circle" : "repeat"} size={22} fill={isFreeTake || running || ch.state === "empty"} />
        </span>
      </button>
      <span ref={barEl} className="h-4 text-[11px] font-medium tabular-nums text-rose-300" style={{ display: ch.state === "recording" ? "block" : "none" }} title="Bar being recorded / bars it is heading for, and the beat" />
      {ch.state !== "recording" && ch.state !== "armed" && (standard || ch.multiple > 0 || ch.plan !== 0) && <LengthBadge engine={engine} ch={ch} firstTake={firstTake} baseBars={baseBars} />}
      <input value={ch.name} onChange={(e) => engine.do({ type: "loop.rename", id: ch.id, name: e.target.value })} aria-label={`Name of ${ch.name}`} className="w-full truncate rounded border border-transparent bg-transparent px-1 text-center text-[11px] font-medium text-slate-200 hover:border-slate-700 focus:border-slate-500 focus:outline-none" />
      <div className={controlsBox}>
        <div className="flex items-center gap-1">
          {(standard || ch.muted) && <button type="button" className={`${tbtn} ${ch.muted ? "!border-amber-400/80 !bg-amber-400/15 !text-amber-200" : ""}`} aria-pressed={ch.muted} disabled={ch.state === "empty"} onClick={() => engine.do({ type: "loop.mute", id: ch.id, muted: !ch.muted })} title="Mute" aria-label={`Mute ${ch.name}`}>M</button>}
          {(standard || ch.solo) && <button type="button" className={`${tbtn} ${ch.solo ? "!border-sky-400/80 !bg-sky-400/15 !text-sky-200" : ""}`} aria-pressed={ch.solo} disabled={ch.state === "empty"} onClick={() => engine.do({ type: "loop.solo", id: ch.id, solo: !ch.solo })} title="Solo" aria-label={`Solo ${ch.name}`}>S</button>}
          <Slider min={0} max={1} step={0.01} value={ch.volume} onChange={(v) => engine.do({ type: "loop.volume", id: ch.id, value: v })} className="min-w-0 flex-1" aria-label={`Volume of ${ch.name}`} title={`Volume ${Math.round(ch.volume * 100)}%`} size="sm" />
        </div>
        <div className="flex items-center justify-between gap-1">
          <button type="button" className={`${tbtn} flex-1 ${on ? "!border-emerald-500/70 !bg-emerald-500/15 !text-emerald-200" : ""}`} disabled={ch.state === "empty"} onClick={() => engine.do({ type: "loop.active", id: ch.id, on: !on })} title={on ? "Stop on the next beat" : "Play"} aria-label={on ? `Stop ${ch.name}` : `Play ${ch.name}`} aria-pressed={on}><Icon name={on ? "square" : "play"} size={11} fill /></button>
          {advanced && <button type="button" className={`${tbtn} flex-1`} disabled={ch.state === "empty" || recording} onClick={onEdit} title="Waveform and edits" aria-label={`Edit ${ch.name}`}><Icon name="activity" size={12} /></button>}
          <button type="button" className={`${tbtn} flex-1 hover:!border-rose-400/70 hover:!text-rose-200`} disabled={ch.state === "empty"} onClick={() => engine.do({ type: "loop.clear", id: ch.id })} title="Clear this loop" aria-label={`Clear ${ch.name}`}><Icon name="trash" size={12} /></button>
        </div>
      </div>
    </div>
  );
}

function SeqCircle({ engine, q, strip, colour, stage, open, onOpen, patchId = false, going }: { patchId?: boolean; engine: LooperEngine; q: LooperSnapshot["sequencers"][number]; strip: LooperSnapshot["inputs"][number] | undefined; colour: string; stage: RefObject<HTMLDivElement | null>; open: boolean; onOpen: () => void; going: boolean }) {
  // armed and the transport playing: the button stops it; otherwise it plays (arming starts the transport)
  const on = q.playing && going;
  const arc = useRef<SVGCircleElement>(null);
  // Standard: the mute (in view while muted) and the button that opens its window (in view while the window is open)
  const standard = useLevelAtLeast("standard", "Mute and the step grid or drone settings");
  const toggle = () => engine.do({ type: "sequencer.playing", id: q.id, on: !on });
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = engine.getSequencer(q.id)?.position();
      if (arc.current) arc.current.style.strokeDashoffset = String(CIRC * (1 - (q.instrumentId === "drone" ? (q.running ? 1 : 0) : p === null || p === undefined ? 0 : (p + 1) / q.steps)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [engine, q.id, q.steps, q.instrumentId, q.running]);
  const onPointerDown = (e: RPointerEvent) => {
    const base = { x: q.x, y: q.y };
    startDrag(e, stage.current, (dx, dy) => engine.do({ type: "sequencer.move", id: q.id, x: base.x + dx, y: base.y + dy }), toggle);
  };
  const onKeyDown = (e: RKeyboardEvent) => {
    const s = arrowStep(e);
    if (s) {
      e.preventDefault();
      engine.do({ type: "sequencer.move", id: q.id, x: q.x + s[0], y: q.y + s[1] });
    }
  };
  const size = LOOP_R * 2 - 8;
  const ring = q.running ? "var(--color-emerald-400)" : colour;
  return (
    <div data-patch-id={patchId ? `seq:${q.id}` : undefined} className={card} style={{ width: CARD_W, left: `${(q.x / STAGE_W) * 100}%`, top: `${(q.y / STAGE_H) * 100}%`, transform: `translate(-50%, -${CARD_TOP}px)` }}>
      <button type="button" onPointerDown={onPointerDown} onKeyDown={onKeyDown} onClick={(e) => e.detail === 0 && toggle()} aria-pressed={on} aria-label={`${on ? "Stop" : "Play"} ${q.name} on the next beat. Drag to move; Alt and arrow keys move it.`} title={`${on ? "Stop" : "Play"} on the next beat (drag to move)`} className="relative grid cursor-grab place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-sky-400 active:cursor-grabbing" style={{ width: size, height: size, touchAction: "none" }}>
        <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
          <rect x="14" y="14" width="72" height="72" rx="20" fill={q.running ? `color-mix(in oklab, ${ring} 13%, transparent)` : "none"} className="stroke-slate-800" strokeWidth="8" />
          <circle ref={arc} cx="50" cy="50" r={RING} fill="none" stroke={ring} strokeWidth="8" strokeLinecap="round" strokeDasharray={CIRC} strokeDashoffset={CIRC} transform="rotate(-90 50 50)" opacity={q.running ? 1 : q.playing ? 0.6 : 0.3} />
        </svg>
        <span className="absolute grid place-items-center" style={{ color: ring }}><Icon name={q.instrumentId === "drone" ? "audio-lines" : "drum"} size={24} /></span>
      </button>
      <span className="w-full truncate text-center text-[11px] font-medium text-slate-200" title={q.name}>{q.name}{q.instrumentId === "drone" && <span className="font-normal text-slate-400"> · {droneName(q.drone)}</span>}</span>
      <div className={controlsBox}>
        {strip && (
          <div className="flex items-center gap-1">
            {(standard || strip.muted) && <button type="button" className={`${tbtn} ${strip.muted ? "!border-amber-400/80 !bg-amber-400/15 !text-amber-200" : ""}`} aria-pressed={strip.muted} onClick={() => engine.do({ type: "input.set", id: strip.id, patch: { muted: !strip.muted } })} title="Mute" aria-label={`Mute ${q.name}`}>M</button>}
            <Slider min={0} max={1} step={0.01} value={Math.min(1, strip.volume)} onChange={(v) => engine.do({ type: "input.set", id: strip.id, patch: { volume: v } })} className="min-w-0 flex-1" aria-label={`Volume of ${q.name}`} title={`Volume ${Math.round(strip.volume * 100)}%`} size="sm" />
          </div>
        )}
        <div className="flex items-center justify-between gap-1">
        <button type="button" className={`${tbtn} flex-1 ${on ? "!border-emerald-500/70 !text-emerald-200" : ""}`} onClick={toggle} aria-pressed={on} title={on ? "Stop on the next beat" : "Play"} aria-label={on ? `Stop ${q.name}` : `Play ${q.name}`}><Icon name={on ? "square" : "play"} size={11} fill /></button>
        {(standard || open) && <button type="button" className={`${tbtn} flex-1 ${open ? "!border-sky-400 !text-sky-200" : ""}`} onClick={onOpen} aria-pressed={open} title={q.instrumentId === "drone" ? "Open the drone settings" : "Open the step grid"} aria-label={`Open the ${q.instrumentId === "drone" ? "settings" : "step grid"} of ${q.name}`}><Icon name="sliders-horizontal" size={12} /></button>}
        </div>
      </div>
    </div>
  );
}

function GroupBox({ engine, g, stage, count, running, onFx }: { engine: LooperEngine; g: GroupInfo; stage: RefObject<HTMLDivElement | null>; count: number; running: boolean; onFx: () => void }) {
  const move = (e: RPointerEvent) => {
    if ((e.target as HTMLElement).closest("button,input,select")) return;
    engine.bringGroupToFront(g.id);
    const base = { x: g.x, y: g.y };
    startDrag(e, stage.current, (dx, dy) => engine.do({ type: "group.set", id: g.id, patch: { x: base.x + dx, y: base.y + dy } }));
  };
  const size = (corner: Corner) => (e: RPointerEvent) => {
    e.stopPropagation();
    engine.bringGroupToFront(g.id);
    const base = { x: g.x, y: g.y, w: g.w, h: g.h };
    startDrag(e, stage.current, (dx, dy) => engine.do({ type: "group.set", id: g.id, patch: resizeRect(base, corner, dx, dy) }));
  };
  const onKeyDown = (e: RKeyboardEvent) => {
    const s = arrowStep(e);
    if (!s) return;
    e.preventDefault();
    if (e.shiftKey) engine.do({ type: "group.set", id: g.id, patch: { w: g.w + s[0], h: g.h + s[1] } });
    else engine.do({ type: "group.set", id: g.id, patch: { x: g.x + s[0], y: g.y + s[1] } });
  };
  const nextColour = GROUP_COLOURS[(GROUP_COLOURS.indexOf(g.colour) + 1) % GROUP_COLOURS.length];
  // the bus's effects are a Standard control
  const effects = useLevelAtLeast("standard", "Bus effects");
  return (
    <div data-patch-id={`group:${g.id}`} onPointerDown={move} className="absolute cursor-grab rounded-xl border-2 active:cursor-grabbing" style={{ left: `${(g.x / STAGE_W) * 100}%`, top: `${(g.y / STAGE_H) * 100}%`, width: `${(g.w / STAGE_W) * 100}%`, height: `${(g.h / STAGE_H) * 100}%`, borderColor: `${g.colour}99`, background: `${g.colour}14` }}>
      <div onKeyDown={onKeyDown} tabIndex={0} role="group" aria-label={`Group ${g.name}. Alt and arrow keys move it, Alt Shift and arrows resize it.`} className="flex cursor-grab items-center gap-1.5 rounded-t-lg px-2.5 py-2 outline-none focus-visible:ring-2 focus-visible:ring-sky-400 active:cursor-grabbing" style={{ touchAction: "none", background: `${g.colour}26` }}>
        <button type="button" onClick={() => engine.do({ type: "group.set", id: g.id, patch: { colour: nextColour } })} className="h-4 w-4 shrink-0 rounded-full border border-white/30" style={{ background: g.colour }} title="Change colour" aria-label="Change colour" />
        <input value={g.name} maxLength={24} onChange={(e) => engine.do({ type: "group.set", id: g.id, patch: { name: e.target.value } })} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur(); }} onFocus={(e) => e.currentTarget.select()} title="Rename" aria-label="Group name" className="min-w-0 flex-1 cursor-text truncate rounded border border-transparent bg-transparent px-1 text-xs font-medium text-slate-100 hover:border-white/20 focus:border-white/40 focus:bg-slate-950/40 focus:outline-none" />
        <button type="button" className={`${tbtn} ${running ? "!border-emerald-500/70 !text-emerald-200" : ""}`} disabled={count === 0} onClick={() => engine.do({ type: "group.active", id: g.id, on: !running })} title={running ? "Stop everything in this group on the next beat" : "Start everything in this group on the next beat"} aria-label={running ? `Stop ${g.name}` : `Start ${g.name}`} aria-pressed={running}><Icon name={running ? "square" : "play"} size={11} fill /></button>
        {effects && <button type="button" className={`${tbtn} relative`} onClick={onFx} title={`Effects on this bus${g.effects.length ? ` (${g.effects.length})` : ""}`} aria-label={`Effects of ${g.name}`}>
          <Icon name="audio-lines" size={13} />
          {g.effects.length > 0 && <span className="absolute -right-1 -top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-sky-500 px-0.5 text-[9px] font-semibold text-slate-950">{g.effects.length}</span>}
        </button>}
        <button type="button" className={tbtn} onClick={() => engine.do({ type: "group.remove", id: g.id })} title={count ? "Remove this group (its loops go to the main output)" : "Remove this group"} aria-label={`Remove ${g.name}`}><Icon name="x" size={12} /></button>
      </div>
      {(["nw", "ne", "sw", "se"] as const).map((c) => (
        <span key={c} onPointerDown={size(c)} className={`absolute z-10 h-5 w-5 ${c === "nw" || c === "se" ? "cursor-nwse-resize" : "cursor-nesw-resize"} ${c[0] === "n" ? "-top-1" : "-bottom-1"} ${c[1] === "w" ? "-left-1" : "-right-1"}`} style={{ touchAction: "none" }} role="presentation">
          <span className={`absolute h-3 w-3 ${c[0] === "n" ? "top-1 border-t-2" : "bottom-1 border-b-2"} ${c[1] === "w" ? "left-1 border-l-2" : "right-1 border-r-2"} ${c === "nw" ? "rounded-tl-lg" : c === "ne" ? "rounded-tr-lg" : c === "sw" ? "rounded-bl-lg" : "rounded-br-lg"}`} style={{ borderColor: g.colour }} />
        </span>
      ))}
    </div>
  );
}

/** The effects of a group's bus, in the shared effects modal. */
export function GroupEffects({ engine, g, onClose }: { engine: LooperEngine; g: GroupInfo; onClose: () => void }) {
  return (
    <EffectsModal
      title={<span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: g.colour }} />{g.name}: effects</span>}
      effects={g.effects}
      pinScope={`g:${g.id}`}
      volume={{ value: g.volume, onChange: (v) => engine.do({ type: "group.set", id: g.id, patch: { volume: v } }) }}
      onAdd={(k, post) => engine.do({ type: "fx.add", target: { group: g.id }, fx: { kind: k, post } })}
      onRemove={(id) => engine.do({ type: "fx.remove", target: { group: g.id }, id })}
      onParam={(id, key, v) => engine.do({ type: "effect.param", groupId: g.id, fxId: id, key, value: v })}
      onBypass={(id) => engine.do({ type: "effect.bypass", groupId: g.id, fxId: id, bypass: !g.effects.find((e) => e.id === id)?.bypass })}
      onPost={(id, post) => engine.do({ type: "effect.post", groupId: g.id, fxId: id, post })}
      onClose={onClose}
    />
  );
}

/** Under a loop: its length once recorded (bars, or times the first loop); before that a menu to plan it. */
function LengthBadge({ engine, ch, firstTake, baseBars }: { engine: LooperEngine; ch: ChannelInfo; firstTake: boolean; baseBars: number | null }) {
  const cls = "rounded border border-slate-700 bg-slate-900 px-1 text-[10px] leading-4 text-slate-300";
  const label = (n: number) => (firstTake ? `${n} bar${n === 1 ? "" : "s"}` : baseBars ? `${n * baseBars} bars` : `x${n}`);
  if (ch.multiple > 0) return <span className={cls} title="Length of this loop">{firstTake || baseBars === null ? `x${ch.multiple}` : `${ch.multiple * baseBars} bar${ch.multiple * baseBars === 1 ? "" : "s"}`}</span>;
  if (ch.state !== "empty") return null;
  return (
    <Select
      size="2xs"
      value={ch.plan}
      onChange={(plan) => engine.do({ type: "loop.plan", id: ch.id, plan })}
      aria-label={`Length of ${ch.name}`}
      title="Length of the next take"
      options={[{ value: 0, label: "free" }, ...[1, 2, 4, 8, 16].map((n) => ({ value: n, label: label(n) }))]}
    />
  );
}
