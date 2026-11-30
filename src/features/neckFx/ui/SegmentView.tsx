"use client";

import { useEffect, useRef, useState } from "react";
import { PARTS, placeSeed, pointOnPicture, type PartId, type Seed, type SegSettings } from "../model/segment";
import { loadSegmenter, type PartMask, type Segmenter } from "../client/segmenter";

const colourOf = new Map(PARTS.map((p) => [p.id, p.rgb]));
const labelOf = new Map(PARTS.map((p) => [p.id, p.label]));

/**
 * Over a video (the live camera or a take), the guitar cut into parts by MediaPipe's interactive segmenter: each part with a
 * point (`seg.seeds`) is filled in its colour, and the point follows the part's middle as the guitar moves (`seg.follow`). While
 * `placing` names a part, a click on the picture puts that part's point there (`onPlace`). Reads each new frame, one at a time,
 * in the drawing loop.
 */
export default function SegmentView({ video, seg, placing, onPlace, fit = "contain", bare = false }: {
  video: HTMLVideoElement | null;
  seg: SegSettings;
  /** the part a click places, or null: clicks go through to the video */
  placing: PartId | null;
  onPlace: (seeds: Seed[]) => void;
  fit?: "contain" | "cover";
  /** no status line: the take is being exported with the drawing in it */
  bare?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // the points as they follow the guitar; set again from `seg.seeds` when a point is placed or cleared
  const seeds = useRef<Seed[]>(seg.seeds);
  useEffect(() => { seeds.current = seg.seeds; }, [seg.seeds]);
  const settings = useRef(seg);
  useEffect(() => { settings.current = seg; }, [seg]);
  const [status, setStatus] = useState("Loading the segmenter…");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (!video) return;
    let gone = false, id = 0, lastTime = -1, model: Segmenter | null = null;
    let masks: PartMask[] = [];
    const drawn = canvas.current;
    const readAt: number[] = [];
    // the masks drawn at their own size, then scaled onto the canvas
    const small = document.createElement("canvas");

    const paint = (c: HTMLCanvasElement) => {
      const ctx = c.getContext("2d")!;
      ctx.clearRect(0, 0, c.width, c.height);
      const alpha = Math.round(settings.current.opacity * 255);
      if (masks.length) {
        const { w, h } = masks[0];
        if (small.width !== w || small.height !== h) { small.width = w; small.height = h; }
        const sctx = small.getContext("2d")!;
        const img = sctx.createImageData(w, h);
        // later parts over earlier ones where they overlap
        for (const m of masks) {
          if (m.w !== w || m.h !== h) continue;
          const [r, g, b] = colourOf.get(m.part)!;
          for (let i = 0; i < m.on.length; i++) {
            if (!m.on[i]) continue;
            const o = i * 4;
            img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = alpha;
          }
        }
        sctx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(small, 0, 0, c.width, c.height);
      }
      // each point, with its part's name
      const px = Math.max(6, c.width / 160);
      ctx.font = `${Math.round(px * 2.6)}px system-ui, sans-serif`;
      ctx.textBaseline = "middle";
      for (const s of seeds.current) {
        const [r, g, b] = colourOf.get(s.part)!;
        const x = s.x * c.width, y = s.y * c.height;
        ctx.beginPath();
        ctx.arc(x, y, px, 0, Math.PI * 2);
        ctx.fillStyle = `rgb(${r} ${g} ${b})`;
        ctx.fill();
        ctx.lineWidth = px / 3;
        ctx.strokeStyle = "#0f172a";
        ctx.stroke();
        ctx.lineWidth = px / 2;
        ctx.strokeText(labelOf.get(s.part)!, x + px * 1.6, y);
        ctx.fillStyle = "#fff";
        ctx.fillText(labelOf.get(s.part)!, x + px * 1.6, y);
      }
    };

    void loadSegmenter().then((m) => {
      if (gone) return;
      model = m;
      setStatus("Press a part's button, then click that part on the picture.");
      const frame = () => {
        if (gone) return;
        id = requestAnimationFrame(frame);
        const c = canvas.current;
        if (!c || !video.videoWidth || !model) return;
        const w = video.videoWidth, h = video.videoHeight;
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        const now = performance.now() / 1000;
        if (video.currentTime !== lastTime && video.readyState >= 2) {
          lastTime = video.currentTime;
          if (seeds.current.length) {
            try {
              const read = model.read(video, w / h, seeds.current, settings.current.follow);
              masks = read.masks;
              seeds.current = read.seeds;
              readAt.push(now);
              while (readAt.length && now - readAt[0] > 1) readAt.shift();
              setStatus(`Segment · ${w} × ${h} · ${read.masks.map((k) => labelOf.get(k.part)).join(", ")} · ${readAt.length} frames a second · ${Math.round(read.ms)} ms a frame`);
            } catch (e) {
              setProblem(`The segmenter stopped: ${e instanceof Error ? e.message : String(e)}. Turn Segment the guitar off and on.`);
              gone = true;
              return;
            }
          } else {
            masks = [];
            setStatus("Press a part's button, then click that part on the picture.");
          }
        }
        paint(c);
      };
      id = requestAnimationFrame(frame);
    }).catch((e: unknown) => {
      if (!gone) setProblem(`The segmenter didn't load: ${e instanceof Error ? e.message : String(e)}. Check the connection, then turn Segment the guitar off and on.`);
    });
    return () => {
      gone = true; cancelAnimationFrame(id);
      drawn?.getContext("2d")?.clearRect(0, 0, drawn.width, drawn.height);
    };
  }, [video]);

  const place = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!placing || !video) return;
    const r = e.currentTarget.getBoundingClientRect();
    const p = pointOnPicture(e.clientX - r.left, e.clientY - r.top, r.width, r.height, video.videoWidth, video.videoHeight, fit);
    if (!p) return;
    const next = placeSeed(seeds.current, { part: placing, ...p });
    seeds.current = next;
    onPlace(next);
  };

  return (
    <>
      <canvas ref={canvas} onClick={place}
        className={`absolute inset-0 h-full w-full ${placing ? "z-10 cursor-crosshair" : "pointer-events-none"} ${fit === "cover" ? "object-cover" : "object-contain"}`} />
      {!bare && <span className="pointer-events-none absolute left-2 top-2 z-10 rounded bg-slate-900/80 px-1.5 text-xs text-slate-300">{problem || (placing ? `Click the ${labelOf.get(placing)!.toLowerCase()} on the picture.` : status)}</span>}
    </>
  );
}
