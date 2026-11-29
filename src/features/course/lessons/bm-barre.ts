import type { CourseArticle } from "../model";

/** The loop of E minor with the Bm chord where stage 5 played B7. */
const LOOP = ["Em", "Am", "Bm", "Em"];

/**
 * Course section `bm-barre` of stage 6 (Position 2), written in the /learn articles' style: the Bm chord as the Am chord two
 * frets up with finger 1 as a barre, checked one string at a time, then changed to in time and played over a backing track.
 */
export const bmBarre: CourseArticle = {
  updated: "2026-11-29T15:04",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "E minor and G major share six major and minor chords. Five of them are open chords, and the sixth, the Bm chord, has no open shape: it's the Am chord two frets higher, and the open strings of the Am chord can't come along." },
    { type: "p", text: "So finger 1 lies across the strings at fret 2 and presses those notes itself. That's a barre chord, and fair warning: barres are hard. Most players need weeks before every string rings, and that's normal." },

    { type: "h2", text: "Press with your arm, not your thumb" },
    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "Keep finger 1 straight and close to the fret, and roll it a little onto its bony side.",
      "Let the weight of your arm pull the finger into the strings. Your thumb only rests behind the neck.",
    ] },
    { type: "care", text: "_Stop and shake out your hand when it aches._" },

    { type: "exercise", title: "1. Am, two frets up", lines: [
      "The chord boxes below show the Am chord and the Bm chord. Press a chord box to hear it.",
      "Fret the Am chord as its chord box shows. The fingers aren't your usual ones: they leave finger 1 free.",
      "Now slide the whole shape up two frets and lay finger 1 across fret 2, from the A string to the high e string. That's the Bm chord.",
    ], tool: { type: "chord-shapes", chords: ["Am", "Bm"], frets: ["x 0 2 2 1 0 | x 0 3 4 2 0", "x 2 4 4 3 2 | x 1 3 4 2 1"] }, after: [
      "Press the Intervals button under each chord box: both chords show R, 5, R, ♭3 and 5 on the same strings. Every note moved up by the same two frets, so the chord is still minor and only its root is new.",
      "Finger 1 does the job of the nut, the strip at the top of the neck that the open strings rest on. It's the move that made the Gm chord from the Em chord in the [Move it: G minor](/course/5/move-it) section.",
      "The low E string is in neither chord. Touch it with the tip of finger 1 to keep it quiet.",
    ] },

    { type: "exercise", title: "2. Find the string that buzzes", lines: [
      "Press the Play button below to hear the Bm chord with the metronome: one string on each beat, from the A string up to the high e string, and three strums after that. Follow the tab.",
      "Play along, and listen to each string as you pick it.",
      "When one buzzes or stays silent, fix only that one: move finger 1 a little closer to the fret, or roll it further onto its side.",
    ], tool: { type: "guitar-play-along", shape: { shape: "chord-steps", chords: [{ chord: "Bm", steps: ["1", "5", "1", "b3", "5", "strum", "strum", "strum"] }] }, bpm: 50, view: "tab" }, after: [
      "Finger 1 lies across five strings, but only two of them need it: the A string and the high e string. Fingers 2, 3 and 4 fret the three in between.",
      "So the press that matters is at the tip of finger 1 and at its base, and the middle of the finger can relax.",
      "Practice until you can tell which string is buzzing from the strum alone.",
    ] },

    { type: "exercise", title: "3. A bar to get there", lines: [
      "Press the Play button below to start the metronome at 60 bpm. After a bar of count-in, the lit chord box shows the chord to play: Em, Am, Bm and back to Em.",
      "Strum down once on beat 1, and use the rest of the bar to move to the next chord.",
      "If the Bm chord comes late, keep counting and catch the next beat 1.",
    ], tool: { type: "strum-along", chords: LOOP, bpm: 60, pattern: "D . . ." }, after: [
      "With the Am chord fretted as in exercise 1, the change to the Bm chord is one slide and one finger. Try the loop with both fingerings of the Am chord, and keep the one that gets you there sooner.",
      "The goal is finger 1 down by beat 1, even on a day when a string still buzzes.",
    ] },

    { type: "exercise", title: "4. Bm in a song", lines: [
      "Next, the same four chords with drums and bass. Press the Play button below to start the backing track: the chord boxes light as the bars go by.",
      "You're the only one playing the chords, so strum down on every beat.",
      "If the barre isn't ready in time, strum that bar muted, with your fingers resting on the strings.",
    ], tool: { type: "backing-track", chords: LOOP, key: "e", style: "pop", bpm: 60, parts: { drums: "always", bass: "on" } }, after: [
      "Listen for the bar where the Bm chord changes back to the Em chord. It's the bar B7 played in the loop of the [Chords](/course/5/chords) section.",
    ] },

    { type: "h2", text: "A little every day" },
    { type: "list", items: [
      "A short go every day does more for a barre than one long one a week.",
      "Squeeze and let go: hold the shape, press for one strum, and relax your hand with the fingers still touching the strings.",
      "Slide the whole shape up one fret, to fret 3, and it's the Cm chord. The [Barres in every key](/course/6/barres-every-key) section takes it from there.",
      "On a day your hand is tired, play one of the chords from the [next section](/course/6/easier-bm) in its place.",
    ] },
    { type: "p", text: "What you'll notice is one string after another starting to ring, and the change from the Am chord getting shorter. Don't wait for a perfect Bm chord before you use it in a song." },
  ],
};
