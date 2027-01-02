"use client";

import type { ReactNode } from "react";
import Icon from "@/components/Icon";
import { useCallback, useEffect, useRef, useState } from "react";
import NoteNeck, { type NeckDot } from "@/components/theory/NoteNeck";
import { OPEN_MIDI } from "@/lib/chordKit/shapeTools";
import { playMelody } from "@/features/sound";
import {
  EASY_MS, allEasy, answerChoices, isCorrect, nextNoteQuestion, nextString, noteSettingsQuery, pcName, positionsOf, recordHeat, sameQuestion,
  type Heat, type NoteMode, type NoteQuestion, type NoteSettings,
} from "@/lib/practice/noteGame";
import { useMicPitch } from "./useMicPitch";
import { micGate } from "@/lib/practice/mic";
import { GameChoice, SetupTag, Stage, Stat, Target, btn, btnBig, writeQuery } from "./shared";
import { useToolKeys } from "./toolKeys";
import { Button, Chip, ChipRow, Hint, KeyCap, SettingsPanel, SettingsSection } from "@/components/ui";
import { VolumeRow } from "@/features/settings";
import { NoteGameSettings, STRING_LETTERS } from "./NoteGameSettings";
import { useCoverage } from "@/features/guide/useCoverage";
import { userDoc, useUserDoc } from "@/features/userData/client/useUserDoc";
import { Tier, useLevelAtLeast } from "@/features/guide/Tier";
import InputChip, { micStatusMessage } from "@/components/InputChip";
import { useBringIntoView } from "./bringIntoView";

const MODES: { id: NoteMode; title: string; about: string }[] = [
  { id: "find", title: "Find it on a string", about: "Get a note and a string, and find the fret." },
  { id: "every", title: "Find every one", about: "Find one note everywhere it sits on your strings." },
  { id: "name", title: "Name the dot", about: "A dot lights up on the neck diagram. Pick its name." },
];
const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SPRINT_MS = 60_000;

/** The strings a game asks on, as words: "E and A strings", "G, B and e strings". */
const stringList = (strings: number[]) => {
  const l = strings.map((i) => STRING_LETTERS[i]);
  return `${l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : l[0]} string${l.length > 1 ? "s" : ""}`;
};

type Feedback = { ok: boolean; text: string } | null;

/** The fretboard note game: find a named note (tap or play it), find every instance, or name a lit dot. */
export default function NoteGame({ initial, syncUrl = true, bare = false }: { initial: NoteSettings; /** write the settings to the address bar (off when embedded in another page) */ syncUrl?: boolean; /** settings fixed by the host: only how to answer stays */ bare?: boolean }) {
  useCoverage({ hints: 3 });
  const [s, setS] = useState(initial);
  const [q, setQ] = useState<NoteQuestion | null>(null);
  const [found, setFound] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [streak, setStreak] = useState(0);
  // "find every one": the note just finished and the next one, over the neck for a moment, so the new round is plain
  const [cue, setCue] = useState<{ id: number; done: string; next: string } | null>(null);
  useEffect(() => {
    if (!cue) return;
    const t = setTimeout(() => setCue(null), 1800);
    return () => clearTimeout(t);
  }, [cue]);
  // a right answer in "find it" and "name the dot": the note, big in the middle of the neck diagram for a moment
  const [pop, setPop] = useState<{ id: number; name: string } | null>(null);
  useEffect(() => {
    if (!pop) return;
    const t = setTimeout(() => setPop(null), 900);
    return () => clearTimeout(t);
  }, [pop]);
  const [heat, setHeat] = useState<Heat>({});
  const [heatOn, setShowHeat] = useState(false);
  // the sprint and weak spots are Advanced controls, on the notes page and in an exercise alike.
  // Hidden, the weak spots are off.
  const extras = useLevelAtLeast("advanced", "Best sprint, 60-second sprint and Show weak spots");
  const showHeat = extras && heatOn;
  const [mic, setMic] = useState(false);
  const [sprint, setSprint] = useState<{ ends: number; count: number } | null>(null);
  const [now, setNow] = useState(0);
  // the best sprint is one of the player's records, kept with the account
  const best = useUserDoc("records")[0].noteGameBest;
  const asked = useRef(0);
  /** the questions of this game, oldest first, so a note comes back only after all the others */
  const history = useRef<NoteQuestion[]>([]);
  /** the questions whose newest answer was easy: first time and quick */
  const easy = useRef<NoteQuestion[]>([]);
  /** a wrong answer, or a skip, on the question now asked */
  const missed = useRef(false);
  /** the string offered once every note comes easily; "kept" once the player answered the offer */
  const [offer, setOffer] = useState<number | "kept" | null>(null);
  const newGame = () => {
    history.current = [];
    easy.current = [];
    missed.current = false;
    setOffer(null);
  };
  const gate = useRef(micGate.initial);
  const stage = useRef<HTMLDivElement>(null);
  const bringIntoView = useBringIntoView();

  const update = (patch: Partial<NoteSettings>) => {
    const next = { ...s, ...patch };
    if (!next.strings.length) return;
    setS(next);
    if (syncUrl) writeQuery(noteSettingsQuery(next));
    newGame();
    setQ(null);
    setFound([]);
    setFeedback(null);
    setCue(null);
    setPop(null);
  };

  const ask = useCallback((settings: NoteSettings = s) => {
    const n = nextNoteQuestion(settings, Math.random, history.current);
    history.current.push(n);
    missed.current = false;
    setQ(n);
    setFound([]);
    asked.current = performance.now();
    return n;
  }, [s]);

  /** The offer taken: the game goes on at once with the new string in play. */
  const addString = (string: number) => {
    const next = { ...s, strings: [...s.strings, string].sort((a, b) => a - b) };
    update(next);
    ask(next);
  };

  const hit = useCallback((string: number, fret: number, cur: NoteQuestion) => {
    const ms = performance.now() - asked.current;
    setHeat((h) => recordHeat(h, string, fret, true, ms));
    setStreak((n) => n + 1);
    setSprint((sp) => (sp && performance.now() < sp.ends ? { ...sp, count: sp.count + 1 } : sp));
    setFeedback({ ok: true, text: `Yes: ${pcName(cur.pc, s.flats)}` });
    if (s.mode !== "every") setPop({ id: performance.now(), name: pcName(cur.pc, s.flats) });
    playMelody([OPEN_MIDI[string] + fret], 600);
    const places = s.mode === "every" ? positionsOf(cur.pc, s).length : 1;
    easy.current = easy.current.filter((e) => !sameQuestion(s.mode, e, cur));
    if (!missed.current && ms <= EASY_MS * places) easy.current.push(cur);
    const add = nextString(s.strings);
    if (add !== null && allEasy(s, easy.current)) setOffer((o) => o ?? add);
    return ask();
  }, [ask, s]);

  const tap = (string: number, fret: number) => {
    if (!q || s.mode === "name") return;
    if (!isCorrect(q, s, string, fret)) {
      missed.current = true;
      setHeat((h) => recordHeat(h, string, fret, false, performance.now() - asked.current));
      setStreak(0);
      setFeedback({ ok: false, text: `That was ${pcName((OPEN_MIDI[string] + fret) % 12, s.flats)} (string ${STRING_LETTERS[string]}, fret ${fret})` });
      // the note you hit, then the one you were asked for
      const target = positionsOf(q.pc, s).find((p) => p.string === q.string) ?? positionsOf(q.pc, s)[0];
      playMelody(target ? [OPEN_MIDI[string] + fret, OPEN_MIDI[target.string] + target.fret] : [OPEN_MIDI[string] + fret], 550);
      return;
    }
    if (s.mode === "every") {
      const key = `${string}:${fret}`;
      const nextFound = found.includes(key) ? found : [...found, key];
      setFound(nextFound);
      playMelody([OPEN_MIDI[string] + fret], 500);
      if (nextFound.length >= positionsOf(q.pc, s).length) {
        const next = hit(string, fret, q);
        setCue({ id: performance.now(), done: `All ${nextFound.length} ${pcName(q.pc, s.flats)} found`, next: `Next: find every ${pcName(next.pc, s.flats)}` });
      }
      else setFeedback({ ok: true, text: `${nextFound.length} of ${positionsOf(q.pc, s).length} found` });
      return;
    }
    hit(string, fret, q);
  };

  const name = (pc: number) => {
    if (!q || q.fret === undefined) return;
    if (pc === q.pc) hit(q.string, q.fret, q);
    else {
      missed.current = true;
      setHeat((h) => recordHeat(h, q.string, q.fret!, false, performance.now() - asked.current));
      setStreak(0);
      setFeedback({ ok: false, text: `Not ${pcName(pc, s.flats)}. Count up from the open string or the nearest dot.` });
    }
  };

  /** plays the note asked, on the string asked when there is one */
  const hearNote = (cur: NoteQuestion) => {
    const p = positionsOf(cur.pc, s).find((x) => x.string === cur.string) ?? positionsOf(cur.pc, s)[0];
    if (p) playMelody([OPEN_MIDI[p.string] + p.fret], 700);
  };
  // Space presses the big button: Start, then Hear the note. Skip has no key, so Space never throws a note away. Naming
  // the dot, a letter key answers with that natural note (and stops the notes panel's shortcut for it). On a page of
  // several tools, the one last tapped or most on screen takes the keys.
  const keys = useToolKeys((e, onControl) => {
    if (e.key === " ") {
      if (onControl) return;
      if (q) hearNote(q);
      else {
        showNeck();
        ask();
      }
      return true;
    }
    const pc = LETTER_PC[e.key.toUpperCase()];
    if (!q || s.mode !== "name" || pc === undefined) return;
    e.stopImmediatePropagation();
    name(pc);
    return true;
  });

  const onPlayed = useCallback((pc: number | null) => {
    if (!q || s.mode !== "find") return;
    const r = micGate.step(gate.current, pc, q.pc);
    gate.current = r.state;
    if (!r.score) return;
    const pos = q.fret !== undefined ? { string: q.string, fret: q.fret } : positionsOf(q.pc, s).find((p) => p.string === q.string)!;
    hit(pos.string, pos.fret, q);
  }, [q, s, hit]);
  const { status, heard } = useMicPitch(mic && !!q && s.mode === "find", onPlayed);

  useEffect(() => {
    if (!sprint) return;
    const id = setInterval(() => {
      const t = performance.now();
      setNow(t);
      if (t >= sprint.ends) {
        clearInterval(id);
        if (sprint.count > best) userDoc("records").update((r) => ({ ...r, noteGameBest: Math.max(r.noteGameBest, sprint.count) }));
      }
    }, 250);
    return () => clearInterval(id);
  }, [sprint, best]);

  /** Starting a game on a short screen: bring the whole neck into view, since the low strings can sit below the fold. */
  /** Key caps only where the keys work: on the tool that has them, not on touch screens. */
  const cap = (key: string) => keys.armed && <KeyCap className="hidden md:inline">{key}</KeyCap>;
  const showNeck = () => {
    const el = stage.current;
    if (!el || el.getBoundingClientRect().bottom <= window.innerHeight) return;
    bringIntoView(el, "start");
  };

  const startSprint = () => {
    showNeck();
    const t = performance.now();
    setSprint({ ends: t + SPRINT_MS, count: 0 });
    setNow(t);
    setStreak(0);
    ask();
  };
  const sprintLeft = sprint ? Math.max(0, Math.ceil((sprint.ends - now) / 1000)) : 0;

  const dots: NeckDot[] = [];
  if (q && s.mode === "name" && q.fret !== undefined) dots.push({ string: q.string, fret: q.fret, label: "?", fill: "#f59e0b", big: true });
  if (q && s.mode === "every") found.forEach((k) => {
    const [st, fr] = k.split(":").map(Number);
    dots.push({ string: st, fret: fr, label: pcName(q.pc, s.flats), fill: "#34d399" });
  });
  const heatFill = (string: number, fret: number) => {
    const h = heat[`${string}:${fret}`];
    if (!h) return undefined;
    const miss = h.misses / h.tries, slow = Math.min(1, h.ms / h.tries / 6000);
    return miss > 0 ? `rgba(244,63,94,${0.2 + 0.5 * miss})` : `rgba(245,158,11,${0.1 + 0.4 * slow})`;
  };
  const dim = (string: number, fret: number) => (!s.strings.includes(string) || fret < s.from || fret > s.to ? "rgba(148,163,184,0.06)" : undefined);
  const prompt: ReactNode = !q ? "Press Start to begin" : s.mode === "name" ? "Name the lit note" : s.mode === "every"
    ? <>Find every<Target>{pcName(q.pc, s.flats)}</Target>on the {stringList(s.strings)} <span className="text-base text-slate-400">frets {s.from}–{s.to}</span></>
    : <>Find<Target>{pcName(q.pc, s.flats)}</Target>on the {STRING_LETTERS[q.string]} string</>;
  const choices = answerChoices(s.naturals, q?.pc ?? 0);
  const micText = micStatusMessage(status);
  // only offer what works right now: playing the note does nothing until the mic is on
  const hint = !q ? (bare ? "Press Start." : "Pick a game above, then press Start.")
    : s.mode === "name" ? `Pick its name below${keys.armed ? " or press its letter key" : ""}.`
    : mic && s.mode !== "every" ? "Play it on your guitar, or tap the neck."
    : "Tap the neck.";
  // naming the dot is answered with the name buttons alone, so it has no Answer by row
  const answerBy = s.mode !== "name" && (
    <div data-tour="note-finder-answer-by" className="flex flex-col gap-2">
      <ChipRow label="Answer by" info="Tap the note on the neck, or play it on your guitar and let the mic hear it. With the mic, any octave counts.">
        <Chip on={!mic} onClick={() => setMic(false)}>Tapping the neck</Chip>
        <Chip on={mic} onClick={() => setMic(true)}>Playing it (mic)</Chip>
        {mic && <InputChip status={status} />}
      </ChipRow>
      {mic && (
        <p className="text-xs text-slate-400">
          {s.mode === "every" ? "The mic can't tell which string you used, so “find every one” is answered by tapping." : micText ? (status === "asking" ? micText : `${micText} Or answer by tapping.`) : status === "on" ? `Listening${heard !== null ? `: hearing ${pcName(heard, s.flats)}` : "…"} Any octave counts.` : "Press Start, then play the note."}
        </p>
      )}
    </div>
  );

  const settings = (
    <SettingsSection first>
      <div data-tour="notes-settings" className="flex flex-col gap-2">
        <NoteGameSettings settings={s} onChange={update} />
        <VolumeRow />
      </div>
      <Tier min="advanced" what="Note on sharing the settings link"><p className="text-xs text-slate-400">These settings are in the page address. Copy the link to give a student the same exercise.</p></Tier>
    </SettingsSection>
  );

  const game = (
    <div ref={keys.ref} className="flex flex-col gap-4">
      {!bare && <div data-tour="notes-setup"><GameChoice label="Game" options={MODES} value={s.mode} onChange={(mode) => update({ mode })} tone="amber" /></div>}
      <div ref={stage} className="scroll-mt-4">
      <Stage tone="amber">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {bare && (
              <div className="mb-2 flex flex-wrap items-center gap-1.5" aria-label="Set up as">
                <SetupTag tone="sky">{MODES.find((m) => m.id === s.mode)!.title}</SetupTag>
                <SetupTag tone="amber">Strings {s.strings.map((i) => STRING_LETTERS[i]).join(" ")}</SetupTag>
                <SetupTag tone="teal">Frets {s.from}–{s.to}</SetupTag>
                {s.naturals && <SetupTag tone="violet">Natural notes</SetupTag>}
                {s.flats && <SetupTag tone="violet">Flat names</SetupTag>}
              </div>
            )}
            <p className="text-2xl leading-snug text-slate-50 sm:text-3xl" style={{ fontFamily: "var(--font-display), serif", fontVariationSettings: '"SOFT" 100, "opsz" 96' }}>{prompt}</p>
          </div>
          <div className="flex gap-2">
            <Stat label="streak" value={streak} tone="text-emerald-300" />
            {extras && <Stat label="best sprint" value={best} tone="text-amber-300" />}
            {sprint && <Stat label={sprintLeft > 0 ? "sec left" : "time!"} value={sprintLeft > 0 ? sprintLeft : sprint.count} tone="text-sky-300" />}
          </div>
        </div>
        <div data-tour="note-finder-start" className="flex flex-wrap items-center gap-2">
          {!q
            ? <Hint title="Start" description="Asks for the first note."><button type="button" className={btnBig} onClick={() => { showNeck(); ask(); }}><Icon name="play" size={16} />Start{cap("Space")}</button></Hint>
            : <>
              <Hint title="Hear the note" description="Plays the note to find."><button type="button" className={btnBig} onClick={() => hearNote(q)}><Icon name="volume-2" size={16} />Hear the note{cap("Space")}</button></Hint>
              <Hint title="Skip" description="Moves on to the next note."><button type="button" className={`${btn} py-2`} onClick={() => { easy.current = easy.current.filter((e) => !sameQuestion(s.mode, e, q)); ask(); }}>Skip</button></Hint>
            </>}
          {extras && <span data-tour="note-finder-extras" className="ml-auto flex flex-wrap items-center gap-2">
            <button type="button" className={`${btn} py-2`} onClick={startSprint} disabled={!!sprint && sprintLeft > 0}>60-second sprint</button>
            <Chip on={showHeat} onClick={() => setShowHeat((v) => !v)}>Show weak spots</Chip>
          </span>}
        </div>
        {sprint && sprintLeft === 0 && <p className="text-sm text-slate-300">Time! You found <b className="text-slate-50">{sprint.count}</b>.</p>}
        <div role="status" className="flex min-h-9 items-center">
          {feedback ? (
            <p className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset ${feedback.ok ? "bg-emerald-400/15 text-emerald-200 ring-emerald-400/30" : "bg-rose-400/15 text-rose-200 ring-rose-400/30"}`}>
              <Icon name={feedback.ok ? "check" : "x"} size={14} />{feedback.text}
            </p>
          ) : <p className="text-sm text-slate-400">{hint}</p>}
        </div>
        {typeof offer === "number" && (
          <div role="status" className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-400/50 bg-sky-500/10 px-3 py-2">
            <p className="mr-auto text-sm text-slate-100">These notes come easily now. Add the {STRING_LETTERS[offer]} string?</p>
            <Button size="sm" className="border-sky-400 text-sky-100" onClick={() => addString(offer)}>Add the {STRING_LETTERS[offer]} string</Button>
            <Button size="sm" onClick={() => setOffer("kept")}>Keep these notes</Button>
          </div>
        )}
        <div data-tour="note-finder-neck" className="relative min-w-0 rounded-2xl border border-slate-800 bg-slate-950/40 p-2">
          <NoteNeck fill from={0} to={15} dots={dots} onCell={q && s.mode !== "name" ? tap : undefined} cellFill={(st, fr) => (showHeat ? heatFill(st, fr) : undefined) ?? dim(st, fr)} />
          {pop && (
            <div key={pop.id} aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="answer-pop flex items-center gap-2 rounded-full border-2 border-emerald-300 bg-emerald-500/90 px-5 py-2 text-emerald-950 shadow-[0_0_32px] shadow-emerald-400/60">
                <Icon name="check" size={28} />
                <span className="text-3xl font-semibold" style={{ fontFamily: "var(--font-display), serif" }}>{pop.name}</span>
              </div>
            </div>
          )}
          {cue && (
            <div key={cue.id} aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="flex flex-col items-center gap-0.5 rounded-2xl border border-sky-400/50 bg-slate-900/95 px-5 py-3 text-center shadow-xl">
                <span className="text-sm text-slate-300">{cue.done}</span>
                <span className="text-xl font-semibold text-sky-100 sm:text-2xl" style={{ fontFamily: "var(--font-display), serif" }}>{cue.next}</span>
              </div>
            </div>
          )}
        </div>
        {q && s.mode === "name" && (
          <div className="flex flex-wrap gap-2">{choices.map((pc) => <button key={pc} type="button" onClick={() => name(pc)} className="min-w-14 cursor-pointer rounded-xl border-2 border-slate-600 bg-slate-800 px-4 py-2 text-base font-semibold text-slate-50 transition hover:border-amber-400 hover:bg-slate-700 active:scale-[0.96]">{pcName(pc, s.flats)}</button>)}</div>
        )}
        {showHeat && <p className="text-xs text-slate-400">Red cells are where you missed, amber where you were slow. Practice those next: narrow the strings and frets in the settings.</p>}
        {answerBy}
      </Stage>
      </div>
    </div>
  );
  // the settings in the page's panel; fixed by the host (an exercise in the plan): none
  return bare ? game : <SettingsPanel foldOnPhone side={syncUrl} settings={settings}>{game}</SettingsPanel>;
}
