"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import InputChip from "@/components/InputChip";
import { getAudioContext, openInputStream } from "@/features/sound";
import { clockTime, peakLevel, pickMimeType, waveformBars } from "@/features/recorder/recorder";
import { VIDEOS, VIDEO_LIST, type VideoId } from "./data";
import { coversTour, cueOrder, fillCues, speechBounds } from "./ownVoice";
import type { IntroScene, VoiceManifest } from "./timeline";

const API = "/api/dev/intro-voice";
const BARS = 160;

type Phase = "idle" | "recording" | "review" | "marking" | "saving";

/** A take just recorded, not saved yet. Times are seconds into the file. */
interface Take {
  blob: Blob;
  url: string;
  seconds: number;
  start: number;
  end: number;
  bars: number[];
  /** cue name → seconds into the file, as tapped */
  taps: Record<string, number>;
}

const errorOf = async (res: Response) => ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? `The server answered ${res.status}.`;
const fetchError = (e: unknown, what: string) =>
  (e as { name?: string })?.name === "TimeoutError" ? `${what} took too long. Check that the dev server is running, then try again.` : `${what} failed: ${e instanceof Error ? e.message : String(e)}`;

/** The scene's text with its cue phrases marked: tapped (green), the next to tap (blue), the rest underlined. */
function ScriptText({ scene, taps, next }: { scene: IntroScene; taps: Record<string, number>; next: string | null }) {
  const spans = cueOrder(scene).map((name) => ({ name, at: scene.text.indexOf(scene.cues[name]), len: scene.cues[name].length }));
  const parts: React.ReactNode[] = [];
  let i = 0;
  for (const s of spans) {
    if (s.at < i) continue; // a phrase inside the one before: left plain
    parts.push(scene.text.slice(i, s.at));
    const tone = taps[s.name] !== undefined ? "bg-emerald-500/20 text-emerald-100" : s.name === next ? "bg-sky-500/30 text-sky-50" : "underline decoration-slate-500 decoration-dotted underline-offset-4";
    parts.push(<span key={s.name} className={`rounded px-0.5 ${tone}`}>{scene.text.slice(s.at, s.at + s.len)}</span>);
    i = s.at + s.len;
  }
  parts.push(scene.text.slice(i));
  return <p className="text-2xl leading-relaxed text-slate-100">{parts}</p>;
}

/** The take's waveform: the speech between its bounds bright, the cue taps as lines. */
function Wave({ take }: { take: Take }) {
  const pct = (s: number) => `${(s / take.seconds) * 100}%`;
  return (
    <div className="relative h-16 w-full rounded-lg bg-slate-950">
      <div className="absolute inset-0 flex items-center gap-px px-1">
        {take.bars.map((h, i) => {
          const t = ((i + 0.5) / BARS) * take.seconds;
          return <span key={i} className={`flex-1 rounded-sm ${t >= take.start && t <= take.end ? "bg-sky-400/80" : "bg-slate-700"}`} style={{ height: `${Math.max(4, h * 100)}%` }} />;
        })}
      </div>
      {Object.entries(take.taps).map(([name, t]) => (
        <span key={name} title={name} className="absolute inset-y-0 w-0.5 bg-emerald-400" style={{ left: pct(t) }} />
      ))}
    </div>
  );
}

/**
 * /admin/content/tour-voice: record the quick tours' narration yourself, a scene at a time. Read the scene aloud and press Space as
 * you start each marked phrase (the scene's cues: the picture moves on there). The take is cut to its speech, cues not tapped are
 * placed by where they fall in the text, and Save take writes it into the repo (`/api/dev/intro-voice`). A tour plays this voice once
 * every scene of it has a take of its current text (`voiceFor`).
 */
export default function VoiceStudio() {
  const [tour, setTour] = useState<VideoId>("solo");
  const scenes = VIDEOS[tour].scenes;
  const [voice, setVoice] = useState<VoiceManifest | null>(null);
  const [loadError, setLoadError] = useState("");
  const [sceneId, setSceneId] = useState(scenes[0].id);
  const scene = scenes.find((s) => s.id === sceneId) ?? scenes[0];
  const [phase, setPhase] = useState<Phase>("idle");
  const [take, setTake] = useState<Take | null>(null);
  const [taps, setTaps] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [level, setLevel] = useState(0);
  const [clock, setClock] = useState(0);
  const [removing, setRemoving] = useState(false);

  const recorder = useRef<MediaRecorder | null>(null);
  const t0 = useRef(0);
  const player = useRef<HTMLAudioElement>(null);
  const tapsRef = useRef<Record<string, number>>({});
  const stopMarking = useRef<() => void>(() => {});

  useEffect(() => {
    fetch(API, { cache: "no-store", signal: AbortSignal.timeout(15000) })
      .then(async (res) => (res.ok ? setVoice((await res.json()) as VoiceManifest) : setLoadError(res.status === 404 ? "Takes are saved into the repo, so this page works only on the dev server." : await errorOf(res))))
      .catch((e) => setLoadError(fetchError(e, "Loading the saved takes")));
  }, []);

  const order = useMemo(() => cueOrder(scene), [scene]);
  const next = order.find((n) => taps[n] === undefined) ?? null;
  const saved = voice?.scenes[scene.id];
  const stale = saved && saved.text !== scene.text;
  const done = voice ? scenes.filter((s) => voice.scenes[s.id]?.text === s.text).length : 0;
  const index = scenes.indexOf(scene);

  const clear = useCallback(() => {
    setTake((t) => {
      if (t) URL.revokeObjectURL(t.url);
      return null;
    });
    tapsRef.current = {};
    setTaps({});
    setError("");
    setRemoving(false);
  }, []);

  const pick = (id: string) => {
    if (phase === "recording" || phase === "saving") return;
    stopMarking.current();
    clear();
    setPhase("idle");
    setSceneId(id);
  };

  const pickTour = (id: VideoId) => {
    if (phase === "recording" || phase === "saving") return;
    setTour(id);
    pick(VIDEOS[id].scenes[0].id);
  };

  const tap = useCallback((at: number) => {
    const name = order.find((n) => tapsRef.current[n] === undefined);
    if (!name) return;
    tapsRef.current = { ...tapsRef.current, [name]: at };
    setTaps(tapsRef.current);
  }, [order]);

  async function record() {
    clear();
    let stream: MediaStream;
    try {
      stream = await openInputStream({ channelCount: { ideal: 1 }, echoCancellation: false, noiseSuppression: true, autoGainControl: false });
    } catch (e) {
      const name = (e as { name?: string })?.name;
      setError(name === "NotAllowedError" ? "The microphone is blocked. Allow it for this site in the browser's address bar, then press Record again." : `The microphone didn't start: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    const ctx = getAudioContext();
    void ctx.resume();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    const src = ctx.createMediaStreamSource(stream);
    src.connect(analyser);
    const bytes = new Uint8Array(analyser.fftSize);
    let raf = 0;
    const meter = () => {
      analyser.getByteTimeDomainData(bytes);
      setLevel(peakLevel(bytes));
      setClock((performance.now() - t0.current) / 1000);
      raf = requestAnimationFrame(meter);
    };

    const type = pickMimeType((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      cancelAnimationFrame(raf);
      src.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      setLevel(0);
      const blob = new Blob(chunks, { type: rec.mimeType || type || "audio/webm" });
      try {
        const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
        const samples = audio.getChannelData(0);
        const { start, end } = speechBounds(samples, audio.sampleRate);
        setTake({ blob, url: URL.createObjectURL(blob), seconds: audio.duration, start, end, bars: waveformBars(samples, BARS), taps: tapsRef.current });
        setPhase("review");
      } catch (e) {
        setError(`The take couldn't be read back: ${e instanceof Error ? e.message : String(e)}. Press Record to try again.`);
        setPhase("idle");
      }
    };
    recorder.current = rec;
    rec.start();
    t0.current = performance.now();
    raf = requestAnimationFrame(meter);
    setPhase("recording");
  }

  const stop = () => recorder.current?.state === "recording" && recorder.current.stop();

  /** Plays the take from its speech and taps the cues again against the playback. */
  function markAgain() {
    const a = player.current;
    if (!take || !a) return;
    tapsRef.current = {};
    setTaps({});
    a.currentTime = take.start;
    void a.play();
    setPhase("marking");
    const end = () => {
      a.pause();
      a.removeEventListener("ended", end);
      setTake((t) => (t ? { ...t, taps: tapsRef.current } : t));
      setPhase("review");
      stopMarking.current = () => {};
    };
    a.addEventListener("ended", end);
    stopMarking.current = end;
  }

  // Space taps the next cue while recording or marking
  useEffect(() => {
    if (phase !== "recording" && phase !== "marking") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      e.preventDefault();
      tap(phase === "recording" ? (performance.now() - t0.current) / 1000 : player.current?.currentTime ?? 0);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, tap]);

  async function save() {
    if (!take) return;
    const speech = take.end - take.start;
    const fromStart = Object.fromEntries(Object.entries(take.taps).map(([n, t]) => [n, t - take.start]));
    const { cues, estimated } = fillCues(scene, fromStart, speech);
    const form = new FormData();
    form.set("scene", scene.id);
    form.set("text", scene.text);
    form.set("file", take.blob);
    form.set("start", String(Math.round(take.start * 100) / 100));
    form.set("duration", String(Math.round(speech * 100) / 100));
    form.set("cues", JSON.stringify(cues));
    if (estimated) form.set("estimated", "1");
    setPhase("saving");
    setError("");
    try {
      const res = await fetch(API, { method: "POST", body: form, signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(await errorOf(res));
      const v = (await res.json()) as VoiceManifest;
      setVoice(v);
      const after = scenes.slice(index + 1).find((s) => v.scenes[s.id]?.text !== s.text);
      clear();
      setPhase("idle");
      if (after) setSceneId(after.id);
    } catch (e) {
      setError(fetchError(e, "Saving the take"));
      setPhase("review");
    }
  }

  async function remove() {
    setError("");
    try {
      const res = await fetch(`${API}?scene=${encodeURIComponent(scene.id)}`, { method: "DELETE", signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(await errorOf(res));
      setVoice((await res.json()) as VoiceManifest);
      setRemoving(false);
    } catch (e) {
      setError(fetchError(e, "Removing the take"));
    }
  }

  if (loadError) return <p role="alert" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-amber-100">{loadError}</p>;
  if (!voice) return <p className="text-slate-400">Loading the saved takes…</p>;

  const complete = coversTour(VIDEOS[tour], voice);
  const busy = phase === "recording" || phase === "saving" || phase === "marking";
  const tapped = take ? Object.keys(take.taps).length : 0;

  return (
    <div className="grid gap-6">
      <div className="grid gap-2 text-slate-300">
        <p>Read each scene of a quick tour into the microphone. Press Space as you start each marked phrase: the picture moves on at that moment. A phrase you miss is placed by where it falls in the text.</p>
        <p className="text-sm text-slate-400">Takes are saved into the repo: commit <code>public/intro/own</code> with <code>src/features/intro/voices/own.json</code>.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Tour" className="flex rounded-lg border border-slate-700 p-0.5">
          {VIDEO_LIST.map((v) => (
            <button key={v.id} type="button" disabled={busy} onClick={() => pickTour(v.id)} aria-pressed={tour === v.id} className={`rounded-md px-3 py-1 text-sm transition ${tour === v.id ? "bg-sky-500/20 text-sky-100" : "text-slate-400 hover:text-slate-200"}`}>
              {v.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-slate-300">
          {complete
            ? "Every scene is recorded: this tour plays your voice."
            : `${done} of ${scenes.length} scenes recorded. The tour plays your voice once every scene has a take; until then it plays silent, with subtitles.`}
        </p>
        <Link href="/intro" className="ml-auto text-sm text-sky-300 hover:text-sky-200">Open the tours</Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        <ol className="grid content-start gap-1">
          {scenes.map((s, i) => {
            const t = voice.scenes[s.id];
            const state = !t ? "Not recorded" : t.text === s.text ? `Recorded · ${t.duration.toFixed(1)} s` : "Text changed";
            return (
              <li key={s.id}>
                <button type="button" disabled={busy} onClick={() => pick(s.id)} aria-current={s.id === scene.id ? "step" : undefined} className={`w-full rounded-lg border px-3 py-2 text-left transition ${s.id === scene.id ? "border-sky-400 bg-sky-500/10" : "border-slate-800 hover:border-slate-600"}`}>
                  <span className="block text-sm text-slate-100">{i + 1}. {s.caption}</span>
                  <span className={`block text-xs ${!t ? "text-slate-500" : t.text === s.text ? "text-emerald-300" : "text-amber-300"}`}>{state}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <section aria-label={`Scene ${index + 1}: ${scene.caption}`} className="grid content-start gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          {index > 0 && <p className="text-sm text-slate-500">Before this: “{scenes[index - 1].text}”</p>}
          <ScriptText scene={scene} taps={phase === "idle" && !take ? {} : taps} next={phase === "recording" || phase === "marking" ? next : null} />

          {saved && phase === "idle" && !take && (
            <div className="grid gap-2 rounded-lg border border-slate-800 p-3">
              <p className="text-sm text-slate-400">{stale ? "This take was read from older text. Record the scene again." : `Saved take${saved.estimated ? " (some cues placed by the text)" : ""}:`}</p>
              <audio src={saved.file} controls preload="metadata" className="w-full" />
              {removing ? (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-slate-300">Remove the take of {scene.caption}?</span>
                  <button type="button" onClick={remove} className="rounded-md bg-rose-600 px-3 py-1 text-white hover:bg-rose-500">Remove take</button>
                  <button type="button" onClick={() => setRemoving(false)} className="rounded-md px-3 py-1 text-slate-300 hover:text-slate-100">Keep it</button>
                </div>
              ) : (
                <button type="button" onClick={() => setRemoving(true)} className="justify-self-start text-sm text-slate-400 hover:text-rose-300">Remove take</button>
              )}
            </div>
          )}

          {take && (
            <div className="grid gap-2">
              <Wave take={take} />
              <audio ref={player} src={take.url} controls className="w-full" />
              <p className="text-sm text-slate-400">
                Speech from {take.start.toFixed(1)} s to {take.end.toFixed(1)} s. {tapped} of {order.length} cues marked
                {tapped < order.length ? "; the others are placed by where they fall in the text." : "."}
              </p>
            </div>
          )}

          {phase === "recording" && (
            <div className="flex items-center gap-3">
              <span className="h-3 w-3 animate-pulse rounded-full bg-rose-500" aria-hidden />
              <span className="tabular-nums text-slate-200">{clockTime(clock)}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800" aria-hidden>
                <span className={`block h-full ${level > 0.9 ? "bg-rose-500" : "bg-emerald-400"}`} style={{ width: `${level * 100}%` }} />
              </span>
            </div>
          )}
          {(phase === "recording" || phase === "marking") && (
            <p className="text-sm text-sky-200">{next ? <>Press Space as you start “{scene.cues[next]}”.</> : "Every cue is marked."}</p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {phase === "recording" ? (
              <button type="button" onClick={stop} className="rounded-lg bg-rose-600 px-4 py-2 font-medium text-white hover:bg-rose-500">Stop</button>
            ) : phase === "marking" ? (
              <button type="button" onClick={() => stopMarking.current()} className="rounded-lg bg-slate-700 px-4 py-2 font-medium text-white hover:bg-slate-600">Stop marking</button>
            ) : (
              <>
                {take && <button type="button" disabled={phase === "saving"} onClick={save} className="rounded-lg bg-sky-500 px-4 py-2 font-medium text-white hover:bg-sky-400 disabled:opacity-50">{phase === "saving" ? "Saving…" : "Save take"}</button>}
                <button type="button" disabled={phase === "saving"} onClick={record} className={`rounded-lg px-4 py-2 font-medium disabled:opacity-50 ${take ? "border border-slate-600 text-slate-200 hover:border-slate-400" : "bg-rose-600 text-white hover:bg-rose-500"}`}>{take ? "Record again" : "Record"}</button>
                {take && <button type="button" disabled={phase === "saving"} onClick={markAgain} className="rounded-lg border border-slate-600 px-4 py-2 text-slate-200 hover:border-slate-400 disabled:opacity-50">Mark cues again</button>}
              </>
            )}
            <InputChip status={phase === "recording" ? "on" : "off"} quiet align="right" className="ml-auto" />
          </div>

          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        </section>
      </div>
    </div>
  );
}
