import type { CourseArticle } from "../model";

/** One strum on beat 1, then three beats to move: the changes drill both songs start from. */
const changes = (chords: string[]) => ({ type: "strum-along", chords, bpm: 60, pattern: "D . . ." });
/** Drums and bass under the player's own chords, one chord a bar. */
const track = (key: string, chords: string[], style: string) => ({ type: "backing-track", key, chords, style, bpm: 60, parts: { drums: "always", bass: "on" } });

/**
 * Course section `barre-songs` of stage 6 (Position 2), written in the /learn articles' style: the changes into the F barre and
 * the chords of Let It Be (C, G, Am, F), then the B and Cm barres and the chords of Creep (G, B, C, Cm), each over drums and bass.
 */
export const barreSongs: CourseArticle = {
  updated: "2026-11-29T15:06",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "A barre chord on its own is one problem. A barre chord in a song is a different one: it has to arrive on time, straight after an easy open chord." },
    { type: "p", text: "So this section is about the changes. Two well-known songs set the work. Let It Be by The Beatles needs the F barre, and Creep by Radiohead needs two barres its key doesn't have: the B and Cm chords." },
    { type: "p", text: "A song is long, and a barre held all the way through one is hard work. It's fine to let a barre go for a beat to keep time." },
    { type: "care", text: "_Stop and shake out your hand when it aches._" },
    { type: "guide", slug: "barre-chord-alternatives", text: "When your hand has had enough, play an easier chord in the barre's place and keep the song going." },

    { type: "exercise", title: "1. Into the F chord and out", lines: [
      "The chord boxes below show the C chord, the Am chord and the F barre. Press a chord box below to hear it, and play it on your guitar.",
      "From the C chord, two fingers are in place already: finger 3 on fret 3 of the A string, and finger 1 on fret 1, where it lies down flat to make the barre.",
      "From the Am chord, finger 1 is on fret 1 too. Lay it flat, and bring the other three fingers over as the F chord box shows.",
    ], tool: { type: "chord-shapes", chords: ["C", "Am", "F"], frets: [null, null, "1 3 3 2 1 1 | 1 3 4 2 1 1"] }, between: [
      "Press the Play button below to start the metronome at 60 bpm. After a bar of count-in, the lit box shows the chord to play: C, F, Am and F, a bar each.",
      "Strum down once on beat 1, then use the rest of the bar to move to the next chord.",
    ], beside: changes(["C", "F", "Am", "F"]), after: [
      "If the F chord comes late, let go of the chord before it one beat early.",
      "The goal is an F chord that's there on beat 1, even with a string or two still quiet.",
    ] },

    { type: "exercise", title: "2. The Let It Be chords", lines: [
      "The verse of Let It Be goes round eight chords: C, G, Am and F, then C, G, F and back to C. The record plays two chords to a bar. Here each chord gets a whole bar.",
      "Press the Play button below to start the backing track: drums and bass, and the chord boxes light as the bars go by. You're the only one playing the chords, so strum down on every beat.",
    ], tool: track("c", ["C", "G", "Am", "F", "C", "G", "F", "C"], "ballad"), after: [
      "The F chord comes round twice: once from the Am chord, and once from the G chord.",
      "If you lose your place, stop strumming, find the lit chord box and come back in on its beat 1.",
    ] },

    { type: "exercise", title: "3. Two barres from outside the key", lines: [
      "Creep goes round four chords from start to finish: G, B, C and Cm. The chord boxes below show them.",
      "The G and C chords belong to the key of G major. The B and Cm chords are borrowed from outside it, and both are barres with the root on the A string, one fret apart.",
      "Press a chord box below to hear it. The B chord is the shape of the open A chord with a barre at fret 2, and the Cm chord is the shape of the Am chord with a barre at fret 3, as in the [Barres in every key](/course/6/barres-every-key) section.",
    ], tool: { type: "chord-shapes", chords: ["G", "B", "C", "Cm"], frets: [null, "x 2 4 4 4 2 | x 1 2 3 4 1", null, "x 3 5 5 4 3 | x 1 3 4 2 1"] }, between: [
      "Press the Play button below to start the metronome at 60 bpm. Strum down once on beat 1 of each bar, and use the other three beats to move.",
    ], beside: changes(["G", "B", "C", "Cm"]), after: [
      "Pick the strings of the B chord one at a time, and fix only the one that buzzes.",
      "Practice until your hand leaves the G chord already shaped for the B chord.",
    ] },

    { type: "exercise", title: "4. Two bars on each chord", lines: [
      "On the record each chord of Creep lasts two bars, and the backing track below does the same: two bars each of G, B, C and Cm.",
      "Press the Play button below to start the backing track, and strum down on every beat. Loosen your grip a little in the second bar of each barre, ready for the next change.",
    ], tool: track("g", ["G", "G", "B", "B", "C", "C", "Cm", "Cm"], "rock"), after: [
      "If a barre is late, leave out its first beat and come in on beat 2.",
      "The goal is to get round all eight bars without stopping, barres included.",
    ] },

    { type: "h2", text: "More from the same two songs" },
    { type: "list", items: [
      "Swap the down strums for the [island strum](/course/2/island-strum) on the Let It Be chords.",
      "Play the chords of exercise 2 with no backing track and two strums on each chord: that's how fast the record changes.",
      "In exercise 4, play the C chord as a barre at fret 3, with its root on the A string. All three barres are then next to each other, and from there to the Cm chord only the note on the B string moves.",
    ] },
    { type: "p", text: "The changes get quicker before the barres get clean: your hand starts to leave early by itself. Next come [drop 3 chords](/course/6/drop-3), four-note shapes that need no barre and build the same strength." },
  ],
};
