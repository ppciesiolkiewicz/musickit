"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui";
import { takeTitle } from "@/features/videos/recording";
import { CAPTURE_WORDS, startRecording, type Recording } from "./capture";
import { dropClip, listClips, putClip, type Clip } from "./clips";
import { makeSeekable } from "./convert";

export type RecorderPhase = "idle" | "starting" | "recording" | "saving";

/** The studio's recorder and its clips. A clip the browser won't store stays in the list until the page closes. */
export default function useRecorder() {
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [seconds, setSeconds] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const recording = useRef<Recording | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    void listClips().then((stored) => {
      if (stored) setClips((now) => [...now, ...stored.filter((s) => !now.some((c) => c.id === s.id))]);
      else setProblem("This browser won't open its storage. Download each clip before you close the page.");
    });
    return () => recording.current?.stop();
  }, []);

  useEffect(() => {
    if (phase !== "recording") return;
    const from = performance.now();
    const id = window.setInterval(() => setSeconds((performance.now() - from) / 1000), 250);
    // leaving the page would lose the take
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("beforeunload", warn);
    };
  }, [phase]);

  const start = useCallback(async (target: HTMLElement, mic: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setProblem(null);
    setSeconds(0);
    setPhase("starting");
    try {
      const rec = await startRecording(target, { mic });
      recording.current = rec;
      setPhase("recording");
      if (!rec.tabSound) setProblem(CAPTURE_WORDS.noTabSound);
      void rec.take.then(async (take) => {
        setPhase("saving");
        const done = await makeSeekable(take);
        const savedAt = Date.now();
        const clip: Clip = { ...done, id: crypto.randomUUID(), title: takeTitle(new Date(savedAt)), trim: { start: 0, end: done.seconds }, savedAt };
        setClips((now) => [clip, ...now]);
        if (!(await putClip(clip))) setProblem("The browser couldn't save this clip. Download it before you close the page.");
        recording.current = null;
        busy.current = false;
        setPhase("idle");
      });
    } catch (e) {
      busy.current = false;
      setPhase("idle");
      setProblem(e instanceof Error ? e.message : "Recording didn't start. Press Record to try again.");
    }
  }, []);

  const stop = useCallback(() => recording.current?.stop(), []);

  const update = useCallback((clip: Clip) => {
    setClips((now) => now.map((c) => (c.id === clip.id ? clip : c)));
    void putClip(clip).then((ok) => {
      if (!ok) toast("The browser couldn't save that change.");
    });
  }, []);

  const remove = useCallback(async (id: string) => {
    if (!(await dropClip(id))) toast("The browser couldn't delete the clip. Try again.");
    else setClips((now) => now.filter((c) => c.id !== id));
  }, []);

  return { phase, seconds, problem, clips, start, stop, update, remove };
}
