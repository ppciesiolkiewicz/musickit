"use client";

import { useEffect, useRef } from "react";
import Icon from "@/components/Icon";

function Video({ stream, fit, mirrored = false, cropTop = 0 }: { stream: MediaStream; fit: "cover" | "contain"; mirrored?: boolean; cropTop?: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  // cuts the source picture before it is fitted (Chrome; elsewhere the whole picture shows)
  const crop = cropTop > 0 ? ({ objectViewBox: `inset(${cropTop * 100}% 0 0 0)` } as React.CSSProperties) : undefined;
  return <video ref={ref} autoPlay muted playsInline style={crop} className={`h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"} ${mirrored ? "-scale-x-100" : ""}`} />;
}

export interface MediaControls {
  /** the layer fills the frame now */
  full: boolean;
  onToggleFull: () => void;
  onClose: () => void;
  /** "camera" or "screen share", for the buttons' names */
  name: string;
  /** the camera only: the picture is flipped left to right, and the button that flips it */
  mirrored?: boolean;
  onToggleMirror?: () => void;
}

const cornerBtn = "flex h-6 w-6 items-center justify-center rounded-md bg-slate-950/80 text-slate-200 ring-1 ring-slate-700 hover:bg-slate-800";

/** Fullscreen/minimize and close, in the layer's top-right corner on hover. `data-chrome`: never in a recording. */
function Corner({ c }: { c: MediaControls }) {
  return (
    <div data-chrome className="absolute right-1.5 top-1.5 z-10 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100" onPointerDown={(e) => e.stopPropagation()}>
      {c.onToggleMirror && (
        <button type="button" title={`Mirror ${c.name}`} aria-label={`Mirror ${c.name}`} aria-pressed={c.mirrored ?? false} onClick={c.onToggleMirror} className={`${cornerBtn} ${c.mirrored ? "text-sky-300 ring-sky-500/60" : ""}`}>
          <Icon name="flip-horizontal" size={13} />
        </button>
      )}
      <button type="button" title={c.full ? `Minimize ${c.name}` : `Fullscreen ${c.name}`} aria-label={c.full ? `Minimize ${c.name}` : `Fullscreen ${c.name}`} onClick={c.onToggleFull} className={cornerBtn}>
        <Icon name={c.full ? "minimize" : "maximize"} size={13} />
      </button>
      <button type="button" title={`Close ${c.name}`} aria-label={`Close ${c.name}`} onClick={c.onClose} className={`${cornerBtn} hover:text-rose-300`}>
        <Icon name="x" size={13} />
      </button>
    </div>
  );
}

/**
 * A camera layer: the live video cropped to fill its rect (any shape: portrait, square, wide). Until the camera is started, or after
 * it fails, a button the recording never shows (`data-chrome`) asks for a click, the only way the camera ever opens.
 */
export function CameraLayer({ stream, error, onStart, controls }: { stream: MediaStream | null; error: string | null; onStart: () => void; controls?: MediaControls }) {
  return (
    <div className="relative h-full w-full">
      {stream ? (
        <div className="h-full w-full overflow-hidden rounded-md bg-black"><Video stream={stream} fit="cover" mirrored={controls?.mirrored} /></div>
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-md border border-dashed border-slate-700 bg-slate-900/60">
          <button data-chrome type="button" onClick={onStart} className="rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-400">
            {error ? "Camera off: click to retry" : "Start camera"}
          </button>
        </div>
      )}
      {controls && <Corner c={controls} />}
    </div>
  );
}

export interface CropControl {
  /** share of the picture's height cut off its top */
  top: number;
  max: number;
  onChange: (top: number) => void;
}

/** A screen-share layer: the shared window shown whole (letterboxed) inside its rect, less what is cropped off its top. */
export function ScreenLayer({ stream, onStart, controls, crop }: { stream: MediaStream | null; onStart: () => void; controls?: MediaControls; crop?: CropControl }) {
  return (
    <div className="relative h-full w-full">
      {stream ? (
        <div className="h-full w-full bg-black"><Video stream={stream} fit="contain" cropTop={crop?.top} /></div>
      ) : (
        <div className="flex h-full w-full items-center justify-center border border-dashed border-slate-700 bg-slate-900/60">
          <button data-chrome type="button" onClick={onStart} className="rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:border-slate-400">
            Share a screen or window
          </button>
        </div>
      )}
      {stream && crop && (
        <label data-chrome className="absolute bottom-1.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-md bg-slate-950/80 px-2 py-1 text-xs text-slate-200 opacity-0 ring-1 ring-slate-700 transition-opacity focus-within:opacity-100 group-hover:opacity-100" onPointerDown={(e) => e.stopPropagation()}>
          Crop top
          <input type="range" min={0} max={crop.max} step={0.002} value={crop.top} onChange={(e) => crop.onChange(Number(e.target.value))} onKeyDown={(e) => e.stopPropagation()} className="w-32" />
        </label>
      )}
      {controls && <Corner c={controls} />}
    </div>
  );
}
