import type { CourseArticle } from "../model";

/** One bar of a 5th struck on every beat: root and 5th on two strings, held low on the neck by the open strings. */
const bar = (chord: string, strings: string) => ({ chord, steps: Array.from({ length: 4 }, () => ({ grip: ["1", "5"], strings, fret: 1 })) });

/** Course section `fifths`, written in the /learn articles' style: the 5th as a double stop, and the power chord it makes, defined here once. */
export const fifths: CourseArticle = {
  updated: "2026-11-29T14:38",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "Take the 3rd out of a chord and two notes are left: the root and the 5th. Play them together and you have the smallest chord there is." },
    { type: "p", text: "It's called a power chord, and it's written with a 5: E5 is E and its 5th, B. The 3rd is the note that makes a chord major or minor, so a power chord is neither. E5 fits where the E chord fits, and where the Em chord fits too." },
    { type: "p", text: "Two notes played together like this are a double stop. The 5th is a good first one: by the open strings it takes one finger." },

    { type: "h2", text: "Only two strings ring" },
    { type: "p", text: "The hard part of a double stop is the four strings you don't play. Aim your pick at the two you want and make the strum small." },
    { type: "p", text: "Let your fretting finger lie a little flat, so it touches the next string up and keeps it quiet. Tune your guitar first — [tuner](/tuner)." },

    { type: "exercise", title: "1. One finger, three chords", lines: [
      "The chord boxes below show the chords E5, A5 and D5. Each one is an open string, and fret 2 on the next string up.",
      "Press a chord box below to hear it, and play it on your guitar with finger 1. Strum only the two strings that aren't marked ×.",
      "Now press the Intervals button under a chord box: R is the root, and 5 is its 5th.",
    ], tool: { type: "chord-shapes", chords: ["E5", "A5", "D5"], frets: ["0 2 x x x x | 0 1 x x x x", "x 0 2 x x x | x 0 1 x x x", "x x 0 2 x x | x x 0 1 x x"] }, after: [
      "When you go over one string, the shape stays the same and the root is a new note.",
      "E is the home note of E minor, so in that key E5 is Do and Sol. Counted from its own root, every one of these chords is R and 5.",
    ] },

    { type: "exercise", title: "2. A bar on each", lines: [
      "Press the Play button below to hear E5, A5, D5 and E5 again with the metronome, and follow the tab: both strings struck together, once on every beat.",
      "Play along, strumming down each time. Your finger stays on fret 2 the whole time and only changes string.",
      "If a third string rings, make the strum smaller before you make it quieter.",
    ], tool: { type: "guitar-play-along", shape: { shape: "chord-steps", chords: [bar("E5", "65"), bar("A5", "54"), bar("D5", "43"), bar("E5", "65")] }, bpm: 60, view: "tab" }, after: [
      "Practice until both notes sound at once and nothing else rings.",
    ] },

    { type: "exercise", title: "3. G5 and C5, across a quiet string", lines: [
      "The chords G5 and C5 turn the shape around. The root is on fret 3, and the 5th is an open string, with one string between them that must stay quiet.",
      "Press a chord box below to hear it. On your guitar, let the finger on fret 3 lean onto the string between, then strum through all three strings.",
    ], tool: { type: "chord-shapes", chords: ["G5", "C5"], frets: ["3 x 0 x x x | 3 x 0 x x x", "x 3 x 0 x x | x 3 x 0 x x"] }, between: [
      "Press the Play button below to hear G5, C5, D5 and back to G5 with the metronome, and follow the tab. The D5 is the one from exercise 1.",
    ], beside: { type: "guitar-play-along", shape: { shape: "chord-steps", chords: [bar("G5", "64"), bar("C5", "53"), bar("D5", "43"), bar("G5", "64")] }, bpm: 60, view: "tab" }, after: [
      "If the string between rings, flatten that finger a little more.",
      "The goal is a muted string you can't hear at all: two notes, with a soft click of the pick between them.",
    ] },

    { type: "exercise", title: "4. Under minor and major chords", lines: [
      "Press the Play button below to start the backing track: the chords Em, Am, D and back to Em, a bar each. The lit box shows the chord playing now.",
      "Play E5, A5 and D5 over it, and strum down on every beat.",
    ], tool: { type: "backing-track", chords: ["Em", "Am", "D", "Em"], key: "e", style: "rock", bpm: 65 }, after: [
      "Listen for the 3rd: it's in the backing track's chords, minor in Em and Am and major in D. Your two notes fit under all three.",
      "If you lose your place, stop, watch for the Em box to light, and come back in on E5.",
    ] },

    { type: "h2", text: "More from two notes" },
    { type: "list", items: [
      "Play each 5th one note at a time, root and then 5th, and say \"R, 5\" as you go.",
      "Find E5 an octave higher: fret 2 on the D string and fret 4 on the G string. It's the same shape with no open string, so it takes two fingers.",
      "Double stops come in other sizes. The [double stops](/theory/double-stops) page plays the 3rds and 6ths of a key up the neck.",
    ] },
    { type: "p", text: "What gets easier is the aim: your pick finds two strings out of six without you looking. The [power chords](/course/5/power-chords) section puts one more note on top and takes the shape up the neck." },
  ],
};
