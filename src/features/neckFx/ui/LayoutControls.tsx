"use client";

import { wireMm } from "../model/cvFrets";
import type { FxSettings } from "../model/fx";
import { DOT_FRETS } from "../model/cvFx";
import { LAYOUTS, STICKER_HEX, bandsFromLowE, buttonsOf, layoutOf, markersOf, type LayoutId, type NeckLayout } from "../model/layouts";

const input = "rounded border border-slate-700 bg-slate-950 px-2 py-1 text-sm text-slate-200";
const btn = "rounded border border-slate-700 px-2 py-1 text-xs text-slate-200 hover:bg-slate-800 disabled:opacity-40";

/** The neck's frets on a Squier Strat, and its board's width at a place along it: about 42 mm at the nut to 56 mm at fret 22. */
const FRETS = 21;
const boardAt = (mm: number) => 42 + (14.4 * mm) / wireMm(22);
const END = wireMm(FRETS) + 8;
const mid = (f: number) => (wireMm(f - 1) + wireMm(f)) / 2;

/**
 * A layout on the neck, as the player looks down at it: nut on the left, the high E edge at the top. In mm: markers as black
 * squares with their ids, the fret covers in their six bands (as stuck, so a turned one runs the other way), the dots.
 */
export function NeckDiagram({ layout }: { layout: NeckLayout }) {
  const half = (x: number) => boardAt(Math.max(0, Math.min(x, END))) / 2;
  const board = `M0 ${-half(0)} L${END} ${-half(END)} L${END} ${half(END)} L0 ${half(0)} Z`;
  const head = layout.markers.find((m) => m.fret === 0);
  const headX = head ? -(head.gap ?? 0) - head.mm / 2 : -30;
  const marker = (id: number, mm: number, x: number, y: number) => (
    <g key={`m${id}`}>
      <rect x={x - mm / 2 - 1} y={y - mm / 2 - 1} width={mm + 2} height={mm + 2} fill="#fff" />
      <rect x={x - mm / 2} y={y - mm / 2} width={mm} height={mm} fill="#111" />
      <text x={x} y={y + 2.2} textAnchor="middle" fontSize={Math.min(7, mm / 2.6)} fill="#fff">{id}</text>
    </g>
  );
  let buttons = 0;
  return (
    <svg viewBox={`-90 -48 ${END + 147} 128`} className="w-full max-w-3xl" role="img" aria-label={`Where the stickers go: ${layout.name}`}>
      {/* body and headstock */}
      <rect x={wireMm(15)} y={-46} width={END + 55 - wireMm(15)} height={124} rx={18} fill="#7c3a12" opacity={0.45} />
      <rect x={-85} y={-28} width={87} height={60} rx={10} fill="#d9c49a" />
      <path d={board} fill="#e7d3a6" stroke="#8a7650" strokeWidth={0.6} />
      {/* the inlay dots, then the wires */}
      {DOT_FRETS.filter((f) => f <= FRETS).flatMap((f) => (f === 12 ? [-half(mid(f)) / 2, half(mid(f)) / 2] : [0]).map((y) => (
        <circle key={`i${f}${y}`} cx={mid(f)} cy={y} r={2.6} fill="#3b3b3b" />
      )))}
      {Array.from({ length: FRETS + 1 }, (_, f) => (
        <line key={`w${f}`} x1={wireMm(f)} x2={wireMm(f)} y1={-half(wireMm(f))} y2={half(wireMm(f))} stroke={f ? "#9ca3af" : "#f5f5f4"} strokeWidth={f ? 1 : 2.5} />
      ))}
      {/* the covers, the low E band at the bottom */}
      {layout.covers.map((c) => {
        const a = wireMm(c.fret - 1) + 1.25, b = wireMm(c.fret) - 1.25, w = 2 * half(b), bands = bandsFromLowE(c);
        return (
          <g key={`c${c.fret}`}>
            {bands.map((colour, i) => (
              <rect key={i} x={a} y={w / 2 - ((i + 1) * w) / bands.length} width={b - a} height={w / bands.length + 0.05} fill={STICKER_HEX[colour]} />
            ))}
            {c.turned && <text x={(a + b) / 2} y={-w / 2 - 2.5} textAnchor="middle" fontSize={4.5} fill="#cbd5e1">turned</text>}
          </g>
        );
      })}
      {layout.dots.map((d) => {
        const x = d.fret === 0 ? headX : mid(d.fret);
        const y = d.fret === 0 ? -((head?.mm ?? 20) / 2 + d.mm / 2 + 3) : half(x) * (1 - 2 * d.across);
        return <circle key={`d${d.fret}${d.colour}`} cx={x} cy={y} r={d.mm / 2} fill={STICKER_HEX[d.colour]} stroke="#fff" strokeWidth={0.7} />;
      })}
      {layout.markers.map((m) => {
        if (m.fret === 0) return marker(m.id, m.mm, headX, 0);
        if (m.fret === null) return marker(m.id, m.mm, END + 30, -21 + 46 * buttons++);
        const x = mid(m.fret);
        if (!m.edge) return marker(m.id, m.mm, x, half(x) + 12 + m.mm / 2);
        const sign = m.edge === "high" ? -1 : 1;
        return marker(m.id, m.mm, x, sign * (half(x) - m.mm / 2 - 1.5));
      })}
      {/* fret numbers under the board, and which edge is which */}
      {[1, 3, 5, 7, 9, 12, 15, 17, 19, 21].map((f) => (
        <text key={`n${f}`} x={mid(f)} y={half(mid(f)) + 7} textAnchor="middle" fontSize={5} fill="#94a3b8">{f}</text>
      ))}
      <text x={-84} y={-32} fontSize={5} fill="#94a3b8">high E edge</text>
      <text x={-84} y={41} fontSize={5} fill="#94a3b8">low E edge</text>
    </svg>
  );
}

/**
 * Stickers: which layout is stuck on the guitar (picking one fills Markers and Buttons with its markers), drawn on the neck,
 * with where each sticker goes. For a page with Read the neck or Read the neck (OpenCV): the OpenCV reader reads its covers.
 */
export default function LayoutControls({ fx, set }: { fx: FxSettings; set: (part: Partial<FxSettings>) => void }) {
  const layout = layoutOf(fx.layout);
  const same = fx.markers === markersOf(layout) && fx.buttons === buttonsOf(layout);
  const use = (l: NeckLayout) => set({ layout: l.id, markers: markersOf(l), buttons: buttonsOf(l) });
  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <label className="flex items-center gap-1.5 text-slate-300" title="The stickers on the guitar. Picking a layout fills Markers and Buttons with its markers.">
          Stickers
          <select value={layout.id} onChange={(e) => use(layoutOf(e.target.value as LayoutId))} className={input}>
            {LAYOUTS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <span className="text-xs text-slate-400">{layout.about}</span>
        {!same && (
          <>
            <span className="text-xs text-amber-300">Markers or Buttons differ from this layout.</span>
            <button type="button" onClick={() => use(layout)} className={btn}>Use this layout</button>
          </>
        )}
      </div>
      <NeckDiagram layout={layout} />
      <details className="text-slate-300">
        <summary className="cursor-pointer text-slate-400">Where each sticker goes</summary>
        <div className="mt-2 flex flex-col gap-1 text-xs">
          <p className="text-slate-400">
            Cut from the {layout.sheets.map((s, i) => (
              <span key={s.href}>{i ? " and " : ""}<a href={s.href} target="_blank" rel="noreferrer" className="text-sky-400 underline">{s.label}</a></span>
            ))} {layout.sheets.length > 1 ? "sheets" : "sheet"}.
          </p>
          <ul className="grid gap-x-6 gap-y-0.5 sm:grid-cols-2">
            {layout.markers.map((m) => (
              <li key={m.id}><span className="font-mono text-slate-100">{m.id}</span> · {m.mm} mm · {m.where}{m.filter ? ` · turns on ${m.filter[0].toUpperCase()}${m.filter.slice(1)}` : ""}</li>
            ))}
            {layout.covers.map((c) => (
              <li key={`c${c.fret}`}>Cover · fret {c.fret} · {bandsFromLowE(c).join(", ").toLowerCase()} from the low E edge{c.turned ? " (turned round)" : ""}</li>
            ))}
            {layout.dots.map((d) => <li key={`d${d.fret}${d.colour}`}>{d.colour} dot · {d.mm} mm · {d.where}</li>)}
          </ul>
        </div>
      </details>
    </div>
  );
}
