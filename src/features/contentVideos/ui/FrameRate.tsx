"use client";

import { useEffect, useState } from "react";

interface Rate { video: number | null; page: number; set: number | null; max: number | null; paused: boolean }

/**
 * How many frames a second a video shows and the page draws, counted over the last second, for a line under the camera or
 * the take. The video's are the frames the browser presented (`requestVideoFrameCallback`; null where it is missing); the
 * page's are animation frames, which drop when something on the page (a neck reader) takes too long. A camera also gives the
 * rate it is set to and the most it can give.
 */
export default function FrameRate({ video, name }: { video: HTMLVideoElement | null; name: string }) {
  const [rate, setRate] = useState<Rate | null>(null);
  useEffect(() => {
    if (!video) return;
    let gone = false, raf = 0, vfc = 0, pages = 0, frames = 0;
    const counts = "requestVideoFrameCallback" in video;
    const onFrame = () => { frames++; if (!gone) vfc = video.requestVideoFrameCallback(onFrame); };
    if (counts) vfc = video.requestVideoFrameCallback(onFrame);
    const onPage = () => { pages++; if (!gone) raf = requestAnimationFrame(onPage); };
    raf = requestAnimationFrame(onPage);
    const tick = setInterval(() => {
      const stream = video.srcObject;
      const track = stream instanceof MediaStream ? stream.getVideoTracks()[0] : undefined;
      const set = track?.getSettings().frameRate ?? null;
      const max = track?.getCapabilities?.().frameRate?.max ?? null;
      setRate({ video: counts ? frames : null, page: pages, set: set ? Math.round(set) : null, max: max ? Math.round(max) : null, paused: video.paused });
      frames = 0; pages = 0;
    }, 1000);
    return () => {
      gone = true; clearInterval(tick); cancelAnimationFrame(raf);
      if (counts) video.cancelVideoFrameCallback(vfc);
    };
  }, [video]);
  if (!video || !rate) return null;
  const shown = rate.paused ? "paused" : rate.video === null ? "not counted in this browser" : `${rate.video} fps${rate.set ? `, set to ${rate.set}` : ""}${rate.max ? `, max ${rate.max}` : ""}`;
  return <p className="font-mono text-xs text-slate-500">{name}: {shown} · Page: {rate.page} fps</p>;
}
