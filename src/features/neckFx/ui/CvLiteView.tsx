"use client";

import { useEffect, useRef, useState } from "react";
import { boardMarkers } from "../model/cvFrets";
import { LITE_EVERY_MS, holdLite, liteState, type LiteState } from "../model/cvLite";
import { MARKER_MM, OFF_BOARD } from "../model/fx";
import { parsePlaced } from "../model/grid";
import type { Cover } from "../model/layouts";
import type { LiteAnswer, LiteAsk } from "../client/cvLite.worker";

/** Frames are read at most this long on their long side, as by the full reader (its sizes in px are tuned for it). */
const READ_SIDE = 1280;
/** The cover numbers' size, in read px (a frame 1280 wide). */
const NUMBER_PX = 26;

const DOT: Record<LiteState | "loading", { colour: string; words: string }> = {
  loading: { colour: "bg-slate-400", words: "Loading OpenCV…" },
  found: { colour: "bg-emerald-500", words: "Neck found: the frets can be read." },
  markers: { colour: "bg-amber-400", words: "Markers seen, but no frets found. Keep both edges of the board in view." },
  none: { colour: "bg-rose-500", words: "No fret markers seen. Turn the neck toward the camera." },
};

/**
 * OpenCV lite, over the camera: a single dot that says whether the OpenCV reader can use this footage (green: the frets are
 * found; amber: fret markers but no frets; red: no fret markers), and each fret cover found numbered with its fret. The full
 * reader runs in a worker a few times a second (`client/cvLite.worker.ts`), so the camera view keeps its frame rate. Nothing
 * here is in the recorded take.
 */
export default function CvLiteView({ video, markers, covers = [], fit = "contain" }: {
  video: HTMLVideoElement | null;
  /** "id@fret, …" (the Markers setting) */
  markers: string;
  /** the layout's fret covers (`model/layouts.ts`) */
  covers?: Cover[];
  fit?: "contain" | "cover";
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ask = useRef({ markers, covers });
  useEffect(() => { ask.current = { markers, covers }; }, [markers, covers]);
  const [dot, setDot] = useState<LiteState | null>(null);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (!video) return;
    let gone = false, busy = false, timer = 0, k = 1, shown: LiteState | null = null;
    const recent: LiteState[] = [];
    const worker = new Worker(new URL("../client/cvLite.worker.ts", import.meta.url), { type: "module" });
    const draw = (coverAt: { fret: number; at: { x: number; y: number } }[]) => {
      const c = canvas.current;
      if (!c) return;
      const w = video.videoWidth, h = video.videoHeight;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      const ctx = c.getContext("2d")!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.setTransform(1 / k, 0, 0, 1 / k, 0, 0);
      ctx.font = `bold ${NUMBER_PX}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const { fret, at } of coverAt) {
        ctx.fillStyle = "rgba(15,23,42,0.75)";
        ctx.beginPath(); ctx.arc(at.x, at.y, NUMBER_PX * 0.85, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.stroke();
        ctx.fillStyle = "white"; ctx.fillText(String(fret), at.x, at.y + 1);
      }
    };
    worker.onmessage = (e: MessageEvent<LiteAnswer>) => {
      busy = false;
      if (gone) return;
      const a = e.data;
      if (!a.ok) {
        setProblem(a.stage === "load"
          ? `OpenCV didn't load: ${a.error}. Check the connection, then turn OpenCV lite off and on.`
          : `A frame couldn't be read: ${a.error}.`);
        if (a.stage === "load") { gone = true; clearTimeout(timer); }
        return;
      }
      setProblem("");
      recent.push(liteState(a));
      if (recent.length > 4) recent.shift();
      shown = holdLite(shown, recent);
      setDot(shown);
      draw(a.coverAt);
    };
    worker.onerror = (e) => { if (!gone) setProblem(`OpenCV lite stopped: ${e.message || "its worker failed"}. Turn OpenCV lite off and on.`); };
    const tick = () => {
      if (gone) return;
      timer = window.setTimeout(tick, LITE_EVERY_MS);
      if (busy || !video.videoWidth || video.readyState < 2) return;
      const w = video.videoWidth, h = video.videoHeight;
      k = Math.min(1, READ_SIDE / Math.max(w, h));
      busy = true;
      const list = parsePlaced(ask.current.markers);
      const board = boardMarkers(list, (id) => list.find((p) => p.id === id)?.mm ?? MARKER_MM.get(id), OFF_BOARD);
      createImageBitmap(video, { resizeWidth: Math.round(w * k), resizeHeight: Math.round(h * k), resizeQuality: "medium" })
        .then((frame) => {
          if (gone) { frame.close(); return; }
          worker.postMessage({ frame, board, covers: ask.current.covers } satisfies LiteAsk, [frame]);
        })
        .catch(() => { busy = false; });
    };
    tick();
    const drawn = canvas.current;
    return () => {
      gone = true; clearTimeout(timer); worker.terminate();
      setDot(null); setProblem("");
      const ctx = drawn?.getContext("2d");
      ctx?.setTransform(1, 0, 0, 1, 0, 0);
      ctx?.clearRect(0, 0, drawn!.width, drawn!.height);
    };
  }, [video]);

  const d = DOT[dot ?? "loading"];
  return (
    <>
      <canvas ref={canvas} className={`pointer-events-none absolute inset-0 h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"}`} />
      <span title={d.words} aria-label={d.words} role="img" className={`absolute right-2 top-2 h-4 w-4 rounded-full ring-2 ring-slate-900/70 ${d.colour}`} />
      {problem && <span className="absolute left-2 top-2 rounded bg-slate-900/80 px-1.5 text-xs text-rose-300">{problem}</span>}
    </>
  );
}
