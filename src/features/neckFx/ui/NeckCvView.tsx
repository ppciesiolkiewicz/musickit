"use client";

import { useEffect, useRef, useState } from "react";
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import { boardMarkers, type BoardMarker } from "../model/cvFrets";
import type { CvSettings, TakeNote } from "../model/cvFx";
import { MARKER_MM, OFF_BOARD } from "../model/fx";
import { parsePlaced } from "../model/grid";
import type { Cover } from "../model/layouts";
import { loadCvReader, type CvReader } from "../client/cv";
import { createCvPaint, wantsHands } from "../client/cvPaint";
import { loadHands } from "../client/hands";
import { listenForPicks } from "../client/listen";

/**
 * Over a video (the live camera or a take), the OpenCV reader: the fret markers it finds, each fret wire across the board,
 * and what `cv` ticks: fret numbers above and below the board, the strings, the note under each fingertip (MediaPipe's hand
 * model), Neck fire, and Pick pulse: a ring from each note's place as it is played (a take: on its riff's string and fret, on
 * the video's clock, so it holds through a seek and an export), its name while it sounds, and the chord the notes sounding make.
 * On a take, also the layers `cv` ticks: Chord shapes (notes played together joined in one shape, the chord's name over it,
 * instead of Pick pulse's name above the board), Coming next (the next notes' places as faint rings) and Fingers (each note's
 * finger beside it). Every note's label is its name or, with `keyOf`, its number in the key (`cv.labels`). A note heard (live: from `video`'s stream; a take: `notes` at their times) is placed by the fingers
 * and lights its spot and string. Markers come from `markers` (each one's size from Markers or the layouts); `covers` are
 * the layout's fret covers, read for more places along the neck and for which edge the low E string is on.
 */
export default function NeckCvView({ video, markers, covers = [], cv, keyOf, live = false, notes, clock, fit = "contain", bare = false }: {
  video: HTMLVideoElement | null;
  /** "id@fret, …" (the Markers setting) */
  markers: string;
  /** the layout's fret covers (`model/layouts.ts`) */
  covers?: Cover[];
  cv: CvSettings;
  /** the page's key, for labels as numbers in the key */
  keyOf?: { tonic: number; scale: string };
  /** the video is the live camera: notes are heard in its stream's sound */
  live?: boolean;
  /** a take's notes, at their times in the video, with their string and fret when the riff has them */
  notes?: TakeNote[];
  /** live only: the time `notes` are timed on, now (s; null while the tool is stopped). While it runs, the notes are drawn
   * as on a take and the sound heard is not used; without it, or while it is null, the notes heard are. */
  clock?: () => number | null;
  fit?: "contain" | "cover";
  /** no status line: the take is being exported with the drawing in it */
  bare?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const placed = useRef<BoardMarker[]>([]);
  useEffect(() => {
    const list = parsePlaced(markers);
    placed.current = boardMarkers(list, (id) => list.find((p) => p.id === id)?.mm ?? MARKER_MM.get(id), OFF_BOARD);
  }, [markers]);
  const coversRef = useRef(covers);
  useEffect(() => { coversRef.current = covers; }, [covers]);
  const settings = useRef(cv);
  useEffect(() => { settings.current = cv; }, [cv]);
  const keyRef = useRef(keyOf);
  useEffect(() => { keyRef.current = keyOf; }, [keyOf]);
  const timed = useRef(notes);
  useEffect(() => { timed.current = notes; }, [notes]);
  const clockRef = useRef(clock);
  useEffect(() => { clockRef.current = clock; }, [clock]);
  const picks = useRef<{ midi: number | null; level: number }[]>([]);
  const [status, setStatus] = useState("Loading OpenCV…");
  const [problem, setProblem] = useState("");
  const [heardWords, setHeardWords] = useState("");
  const [deaf, setDeaf] = useState("");
  const [chordWords, setChordWords] = useState("");

  // live: the notes picked, heard in the camera's sound
  const listens = live && (cv.notes || cv.fire || cv.pulse);
  useEffect(() => {
    if (!listens || !video) return;
    let stop: (() => void) | null = null, gone = false;
    const start = () => {
      const stream = video.srcObject;
      if (stop || gone || !(stream instanceof MediaStream)) return;
      stop = () => undefined;
      listenForPicks(stream, (p) => { picks.current.push(p); })
        .then((s) => { if (gone) s(); else stop = s; })
        .catch((e: unknown) => { if (!gone) setDeaf(`Notes aren't heard: ${e instanceof Error ? e.message : String(e)}.`); });
    };
    start();
    video.addEventListener("loadedmetadata", start);
    return () => { gone = true; video.removeEventListener("loadedmetadata", start); stop?.(); setDeaf(""); };
  }, [listens, video]);

  useEffect(() => {
    if (!video) return;
    let gone = false, id = 0, lastTime = -1, reader: CvReader | null = null, hand: HandLandmarker | null = null, handLoading = false;
    const drawn = canvas.current;
    // when each of the last second's frames was read
    const readAt: number[] = [];
    let lastNow = -1, shownChord = "";

    void loadCvReader().then((r) => {
      if (gone) { r.close(); return; }
      reader = r;
      const paint = createCvPaint(r);
      setStatus("Play the take to read it.");
      const frame = () => {
        if (gone) return;
        id = requestAnimationFrame(frame);
        const c = canvas.current;
        if (!c || !video.videoWidth) return;
        const w = video.videoWidth, h = video.videoHeight;
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        const now = performance.now() / 1000, dt = lastNow < 0 ? 0 : Math.min(0.1, now - lastNow);
        lastNow = now;
        const set = settings.current;
        // the notes' time now: the video's, or live the page's clock (null: the tool is stopped, so the notes heard count)
        const noteT = clockRef.current ? clockRef.current() : video.currentTime;
        const onClock = !!clockRef.current && noteT !== null;
        if (wantsHands(set) && !hand && !handLoading) {
          handLoading = true;
          loadHands().then((m) => { hand = m; }).catch(() => setDeaf("The hand model didn't load: notes under fingers are off.")).finally(() => { handLoading = false; });
        }

        if (video.currentTime !== lastTime) {
          lastTime = video.currentTime;
          const hands = hand;
          const { read, handMs } = paint.read(video, w, h, {
            now, set, placed: placed.current, covers: coversRef.current,
            hands: hands ? () => hands.detectForVideo(video, performance.now()).landmarks : null,
          });
          readAt.push(now);
          while (readAt.length && now - readAt[0] > 1) readAt.shift();
          const words = paint.hear({ now, noteT, onClock, set, notes: timed.current, picked: picks.current.splice(0) });
          if (words) setHeardWords(words);
          const ids = read.markers.map((m) => m.id).sort((a, b) => a - b);
          setStatus(`OpenCV · ${w} × ${h} · Markers: ${ids.length ? ids.join(", ") : "none"} · ${coversRef.current.length ? `Covers: ${read.covers.length ? read.covers.join(", ") : "none"} · ` : ""}${read.neck ? "Frets found" : ids.length >= 2 ? "No frets: the board's edges weren't found" : "No frets: under two fret markers seen"} · ${readAt.length} frames a second · OpenCV ${Math.round(read.ms)} ms${handMs ? `, hands ${Math.round(handMs)} ms` : ""} a frame`);
        }
        const words = paint.draw(c.getContext("2d")!, w, h, { now, dt, noteT, set, keyOf: keyRef.current, notes: timed.current });
        if (words !== shownChord) { shownChord = words; setChordWords(words); }
      };
      id = requestAnimationFrame(frame);
    }).catch((e: unknown) => {
      if (!gone) setProblem(`OpenCV didn't load: ${e instanceof Error ? e.message : String(e)}. Check the connection, then turn Read the neck (OpenCV) off and on.`);
    });
    return () => {
      gone = true; cancelAnimationFrame(id); reader?.close();
      const ctx = drawn?.getContext("2d");
      ctx?.setTransform(1, 0, 0, 1, 0, 0);
      ctx?.clearRect(0, 0, drawn!.width, drawn!.height);
    };
  }, [video]);

  return (
    <>
      <canvas ref={canvas} className={`pointer-events-none absolute inset-0 h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"}`} />
      {!bare && <span className="absolute left-2 top-2 rounded bg-slate-900/80 px-1.5 text-xs text-slate-300">{problem || [status, heardWords, chordWords, deaf].filter(Boolean).join(" · ")}</span>}
    </>
  );
}
