import type { CourseArticle } from "../model";

/** One bar of a three-string power chord struck on every beat: root, 5th and the root an octave up, near `fret`. */
const bar = (chord: string, strings: string, fret: number) => ({ chord, steps: Array.from({ length: 4 }, () => ({ grip: ["1", "5", "1"], strings, fret })) });

/** Course section `power-chords`, written in the /learn articles' style. It builds on `fifths`, which defines the 5th and the power chord: here the octave goes on top and the shape moves. */
export const powerChords: CourseArticle = {
  updated: "2026-11-29T14:38",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "A lot of rock rhythm guitar is one hand shape. Three strings, three fingers, and the same shape at every fret: move it and you have a new chord." },
    { type: "p", text: "It's the power chord from the [5ths & double stops](/course/5/fifths) section, root and 5th, with one note added: the root again, an octave higher. And every note is fretted now, so nothing ties the shape to the open strings." },

    { type: "h2", text: "A bigger stretch" },
    { type: "p", text: "Finger 1 holds the root, and fingers 3 and 4 sit two frets higher. That's a wider hand than any open chord asks for, so keep your thumb behind the neck and your wrist loose." },
    { type: "care", text: "_If the stretch hurts, stop and shake out your hand._" },

    { type: "exercise", title: "1. The octave on top", lines: [
      "The chord boxes below show the chords E5, G5 and A5 on the three lowest strings. Press the Intervals button under a chord box to see its notes: R, 5, and R again.",
      "Press a chord box below to hear it, and play it on your guitar. In E5 the open low E string is the root, so only fingers 3 and 4 press.",
      "In G5 and A5 finger 1 takes the root on the low E string. Fingers 3 and 4 keep their shape.",
    ], tool: { type: "chord-shapes", chords: ["E5", "G5", "A5"], frets: ["0 2 2 x x x | 0 3 4 x x x", "3 5 5 x x x | 1 3 4 x x x", "5 7 7 x x x | 1 3 4 x x x"] }, after: [
      "The note under finger 1 names the chord: G at fret 3 makes G5, and A at fret 5 makes A5.",
      "G5 and A5 use no open strings, so they are one movable shape.",
    ] },

    { type: "exercise", title: "2. Along the low E string", lines: [
      "Press the Play button below to hear E5, G5, A5 and back to G5 with the metronome, and follow the tab: all three strings struck together, once on every beat.",
      "Play along, strumming down each time. Keep your fingers in their shape, and move the whole hand to each new fret.",
      "Lay finger 1 lightly across the higher strings as well, so they stay quiet when your pick goes too far.",
    ], tool: { type: "guitar-play-along", shape: { shape: "chord-steps", chords: [bar("E5", "654", 1), bar("G5", "654", 4), bar("A5", "654", 6), bar("G5", "654", 4)] }, bpm: 60, view: "tab" }, after: [
      "Practice until the shape is in your muscle memory: your hand lands on each new fret with all three fingers ready on beat 1.",
    ] },

    { type: "exercise", title: "3. Root on the A string", lines: [
      "Take the shape one string over and the root is on the A string. The chord boxes below show A5, C5 and D5 there.",
      "Press a chord box below to hear it, and play it. This A5 has the same three notes as the A5 at fret 5 in exercise 1: one chord, two places to play it.",
      "The low E string is silent in all three. Touch it with the tip of finger 1 to keep it quiet.",
    ], tool: { type: "chord-shapes", chords: ["A5", "C5", "D5"], frets: ["x 0 2 2 x x | x 0 3 4 x x", "x 3 5 5 x x | x 1 3 4 x x", "x 5 7 7 x x | x 1 3 4 x x"] }, between: [
      "Now both roots in one loop. Press the Play button below to hear G5, C5, D5 and back to G5 with the metronome, and follow the tab.",
      "G5 has its root on the low E string. For C5 the hand goes straight over to the A string at the same fret, and D5 is two frets higher.",
    ], beside: { type: "guitar-play-along", shape: { shape: "chord-steps", chords: [bar("G5", "654", 4), bar("C5", "543", 4), bar("D5", "543", 6), bar("G5", "654", 4)] }, bpm: 60, view: "tab" }, after: [
      "If the low E string rings under C5 or D5, slow down and check where the tip of finger 1 is.",
      "The goal is a hand that knows which string the root is on before it moves.",
    ] },

    { type: "exercise", title: "4. Palm-muted eighths", lines: [
      "Rest the side of your picking hand on the strings, right where they leave the bridge. That's a palm mute: each strum comes out short and tight.",
      "Press the Play button below to start the metronome at 65 bpm. After a bar of count-in, the lit box shows the chord to play: G5, C5, G5 and D5, as in exercise 3. Strum down twice on every beat, in eighths, with the mute on.",
      "If the notes sound dead, move your hand back towards the bridge until you can hear the chord again.",
    ], tool: { type: "strum-along", chords: ["G5", "C5", "G5", "D5"], bpm: 65, pattern: "D D D D D D D D" }, between: [
      "Next, the same four chords with drums and bass. Press the Play button below to start the backing track. You're the only one playing the chords.",
      "Play the first three bars muted, and lift your hand on D5 so that chord rings open.",
    ], beside: { type: "backing-track", chords: ["G5", "C5", "G5", "D5"], key: "g", style: "rock", bpm: 65, parts: { drums: "always", bass: "on" } }, after: [
      "Listen for the mute coming back: it should be on again by beat 1 of the next G5, without a gap.",
    ] },

    { type: "h2", text: "Riffs from one shape" },
    { type: "list", items: [
      "Play G5, B♭5 and C5 with the root on the low E string, at frets 3, 6 and 8. Those are the three chords of Smoke on the Water by Deep Purple.",
      "Take a song from [First songs](/course/2/first-songs) and play it in power chords: G5 for the G chord, E5 for the Em chord. They fit both, because a power chord has no 3rd.",
      "Put the shape on any fret and name the chord from the note under finger 1. The [chords](/theory/chords?q=power) page has every power chord to check against.",
    ] },
    { type: "p", text: "The stretch is the first thing to ease: after a while fingers 3 and 4 fall into place by themselves. The same two root strings carry the barre chords of [stage 6](/course/6/bm-barre)." },
  ],
};
