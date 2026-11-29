import type { CourseArticle } from "../model";

/**
 * Course section `drop-3` of stage 6, written in the /learn articles' style. Every chord box is drawn from exact `frets`, so the
 * page never depends on a library label: the shapes with the root on the low E string (R, 7th, 3rd, 5th, the A string muted) are
 * drop 3s, the third note down from the top of a close voicing dropped an octave; the shapes on four strings in a row from the A string
 * (R, 5th, 7th, 3rd) are drop 2s and are called that, though `chordKit/shapes.ts` labels them "drop 3".
 */
export const drop3: CourseArticle = {
  updated: "2026-11-29T15:10",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "Some chords sound like a bossa nova record from the first pluck. Many of them are drop 3 chords: four notes, a finger for each, and no barre." },
    { type: "p", text: "Each one is a 7th chord, a triad with one more note added. The root is on the low E string, the A string is silent, and the other three notes sit side by side on the next three strings." },

    { type: "h2", text: "Where the name comes from" },
    { type: "p", text: "Stack the four notes of a 7th chord as close together as they go. Count down from the highest note to the third one, and drop that note an octave." },
    { type: "p", text: "That note ends up alone in the bass, with a gap above it. On the guitar, the gap is the silent A string." },

    { type: "h2", text: "Keeping the A string quiet" },
    { type: "p", text: "Let the finger on the low E string lean over until its underside touches the A string. If you play with your fingers, your thumb takes the root and three fingers pluck the rest, so the A string is never struck at all." },
    { type: "care", text: "_Four separate fingers is new work for your hand: rest it as soon as it aches._" },

    { type: "exercise", title: "1. One shape, open and at fret 5", lines: [
      "The chord boxes below show Em7 and Am7 as drop 3 chords. Press the Intervals button under a chord box to see its notes: R on the low E string, then ♭7, ♭3 and 5.",
      "Press a chord box below to hear it, and play it on your guitar. Em7 is four open strings: pluck the low E string, leave out the A string, and pluck the next three.",
      "Am7 is the same shape with every note fretted. Finger 1 takes the root, and fingers 2, 3 and 4 line up beside each other.",
    ], tool: { type: "chord-shapes", chords: ["Em7", "Am7"], frets: ["0 x 0 0 0 x", "5 x 5 5 5 x | 1 x 2 3 4 x"] }, after: [
      "The high e string is silent in both chords, like the A string.",
      "Am7 has no open strings, so it's a movable shape: the note under finger 1 names the chord.",
    ] },

    { type: "exercise", title: "2. Up the low E string", lines: [
      "Between the open strings and fret 5 the key of G major has two more drop 3 chords. The chord boxes below show them: F♯m7♭5 with its root at fret 2, and Gmaj7 with its root at fret 3.",
      "Press a chord box below to hear it, and play it. Press the Intervals button under a chord box to compare its notes with the shape from exercise 1.",
      "In F♯m7♭5 one note is different: the 5 on the B string is a fret lower, a ♭5. In Gmaj7 two are different: the notes on the D string and the G string are a fret higher, the 7 and the 3.",
    ], tool: { type: "chord-shapes", chords: ["F♯m7♭5", "Gmaj7"], frets: ["2 x 2 2 1 x | 2 x 3 4 1 x", "3 x 4 4 3 x | 1 x 3 4 2 x"] }, between: [
      "Now all four in a row, the root climbing the low E string: Em7, F♯m7♭5, Gmaj7 and Am7, two bars each.",
      "Press the Play button below to start the metronome. After a bar of count-in, the lit box shows the chord to play. Pluck it on beats 1 and 3, where the arrows are.",
    ], beside: { type: "strum-along", chords: ["Em7", "Em7", "F♯m7♭5", "F♯m7♭5", "Gmaj7", "Gmaj7", "Am7", "Am7"], bpm: 60, pattern: "D . D ." }, after: [
      "If a change comes late, leave out beat 3 of the bar before it and use that beat to move your hand.",
      "Practice until your fingers land on a new shape together, not one after another.",
    ] },

    { type: "exercise", title: "3. Drop 2: root on the A string", lines: [
      "The chord boxes below show Am7, Bm7 and Cmaj7 with the root on the A string. They belong to a second family: drop 2 chords.",
      "A drop 2 chord is built the same way, except that the second note down from the top is the one that drops. The bass note lands closer to the others, so the four notes take four strings in a row and no string in the middle is silent.",
      "Press a chord box below to hear it, and play it. In Bm7, finger 1 lies flat across fret 2 to hold two strings at once.",
    ], tool: { type: "chord-shapes", chords: ["Am7", "Bm7", "Cmaj7"], frets: ["x 0 2 0 1 x", "x 2 4 2 3 x", "x 3 5 4 5 x"] }, after: [
      "Press the Intervals button under a chord box. The order above the root is new: 5, then the 7th, then the 3rd on top.",
      "The low E string and the high e string are silent in all three, so start each pluck from the A string.",
    ] },

    { type: "exercise", title: "4. A slow bossa, both families", lines: [
      "Press the Play button below to start the backing track. The drums and bass play Gmaj7, Cmaj7, Bm7 and Em7, a bar each, and the chords are left to you.",
      "Gmaj7 and Em7 are the drop 3 chords from exercises 1 and 2. Cmaj7 and Bm7 are the drop 2 chords from exercise 3.",
      "Pluck each chord once on beat 1 and let it ring. When the changes feel easy, add a second pluck on beat 3.",
    ], tool: { type: "backing-track", chords: ["Gmaj7", "Cmaj7", "Bm7", "Em7"], key: "g", style: "bossa", bpm: 60, parts: { drums: "always", bass: "on" } }, after: [
      "From Gmaj7 to Cmaj7 the root goes straight across, from the low E string to the A string at the same fret. From Cmaj7 to Bm7 it moves one fret down.",
      "The goal of this practice is to make all four changes without looking at your fretting hand.",
    ] },

    { type: "h2", text: "Four notes, more places" },
    { type: "list", items: [
      "Play exercise 2 back down the neck: Am7, Gmaj7, F♯m7♭5, then Em7.",
      "Hold Gmaj7 and move the finger on the D string one fret lower. The 7 becomes a ♭7 and the chord is G7: check it against the [chords page](/theory/chords?q=G7).",
      "Slide the Am7 shape to another fret and name the new chord from the note under finger 1. The [notes page](/theory/notes?strings=E,A&naturals=0) has every note on the two lowest strings.",
      "Where a song asks for the Bm barre chord, play Bm7 from exercise 3 and hear whether the song still works.",
    ] },
    { type: "p", text: "Landing four fingers at the same moment is the skill these chords build, and the [Bm barre](/course/6/bm-barre) asks for the same thing from the three fingers behind the barre. What the 7th adds to a chord is the subject of the [maj7 & 7](/course/7/sevenths) section." },
  ],
};
