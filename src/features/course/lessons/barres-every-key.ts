import type { CourseArticle } from "../model";

/** The fingers of the four barre shapes, written after the bar in a chord box's `frets`. */
const E_SHAPE = "1 3 4 2 1 1", EM_SHAPE = "1 3 4 1 1 1", A_SHAPE = "x 1 2 3 4 1", AM_SHAPE = "x 1 3 4 2 1";

/**
 * Course section `barres-every-key` of stage 6 (Position 2), written in the /learn articles' style: the open E, Em, A and Am
 * shapes as barres with the root on the low E string or the A string, naming the root first, and three barres in one spot.
 */
export const barresEveryKey: CourseArticle = {
  updated: "2026-11-29T15:06",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "There are twelve notes, and each one has a major chord and a minor chord. That's twenty-four chords, and you can play every one of them with four shapes you already know: the open E, Em, A and Am chords." },
    { type: "p", text: "The barre is what makes it work. Finger 1 lies across a fret and does the nut's job, the other fingers make the open shape above it, and the whole hand moves along the neck. The [Bm barre](/course/6/bm-barre) section builds the first one. Here it goes to every fret." },

    { type: "h2", text: "Look after your hand" },
    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "Keep finger 1 straight and close to the fret, rolled a little onto its bony side.",
      "A barre is easier a few frets up the neck. If fret 1 won't ring, play the same shape at fret 5 first.",
    ] },
    { type: "care", text: "_Barres tire the hand fast: stop and shake it out when it aches._" },

    { type: "exercise", title: "1. Root on the low E string", lines: [
      "The chord boxes below show the E chord and three barre chords made from it: F, G and A. Press a chord box below to hear it, and play it on your guitar.",
      "Fret the E chord with fingers 2, 3 and 4, as its chord box shows, so finger 1 is free. Move the shape up one fret, lay finger 1 across fret 1, and it's the F chord.",
      "The note under finger 1 on the low E string is the root, and it names the chord: fret 1 is the F chord, fret 3 the G chord and fret 5 the A chord.",
    ], tool: { type: "chord-shapes", chords: ["E", "F", "G", "A"], frets: ["0 2 2 1 0 0 | 0 3 4 2 0 0", `1 3 3 2 1 1 | ${E_SHAPE}`, `3 5 5 4 3 3 | ${E_SHAPE}`, `5 7 7 6 5 5 | ${E_SHAPE}`] }, between: [
      "Now the minor chords on the same frets: the chord boxes below show Em, Fm, Gm and Am.",
      "One note separates each from its major chord. Lift finger 2, and that string sounds a fret lower, at the barre. Press the Intervals button under a chord box to see it: the 3 has become a ♭3.",
    ], beside: { type: "chord-shapes", chords: ["Em", "Fm", "Gm", "Am"], frets: ["0 2 2 0 0 0 | 0 3 4 0 0 0", `1 3 3 1 1 1 | ${EM_SHAPE}`, `3 5 5 3 3 3 | ${EM_SHAPE}`, `5 7 7 5 5 5 | ${EM_SHAPE}`] }, after: [
      "Pick the strings of each barre one at a time, and fix only the one that buzzes.",
      "The A and Am chords at fret 5 are the open chords you know, in a second place on the neck.",
    ] },

    { type: "exercise", title: "2. Root on the A string", lines: [
      "One string over, the open A chord does the same job. The chord boxes below show it with three barres made from it: B at fret 2, C at fret 3 and D at fret 5.",
      "Now the root is under finger 1 on the A string. The low E string stays out of the strum: touch it with the tip of finger 1 to keep it quiet.",
      "The chord boxes give fingers 2, 3 and 4 a string each. If they won't fit in one fret, flatten finger 3 across those three strings. The high e string is the hard one to get ringing, and it's fine to leave it quiet for now.",
    ], tool: { type: "chord-shapes", chords: ["A", "B", "C", "D"], frets: ["x 0 2 2 2 0 | x 0 2 3 4 0", `x 2 4 4 4 2 | ${A_SHAPE}`, `x 3 5 5 5 3 | ${A_SHAPE}`, `x 5 7 7 7 5 | ${A_SHAPE}`] }, between: [
      "The minor barres on this string come from the Am chord. The chord boxes below show Am, Bm, Cm and Dm.",
      "You know one of them: Bm is the barre from the [Bm barre](/course/6/bm-barre) section. Move it up a fret for Cm, and two more for Dm.",
    ], beside: { type: "chord-shapes", chords: ["Am", "Bm", "Cm", "Dm"], frets: ["x 0 2 2 1 0 | x 0 3 4 2 0", `x 2 4 4 3 2 | ${AM_SHAPE}`, `x 3 5 5 4 3 | ${AM_SHAPE}`, `x 5 7 7 6 5 | ${AM_SHAPE}`] }, after: [
      "Major and minor are one note apart here too: the note on the B string is a fret lower in the minor chord.",
    ] },

    { type: "exercise", title: "3. Name the root, play the chord", lines: [
      "Every barre starts from its root, so the note names on the two lowest strings tell you where each chord is. The [Notes on E and A](/course/1/notes-on-e-and-a) section has them all.",
      "Press the Start button in the game below to get the first note. The game lights a note on the low E string or the A string: say its name out loud, then press that name under the neck to check.",
      "Now put finger 1 on that fret of your guitar and play the major barre from it, then the minor one. An open string gives you the plain open chord.",
    ], tool: { type: "note-finder", level: "beginner", mode: "name" }, after: [
      "The frets between the named notes work the same way: a barre one fret above the F chord is the F♯ chord, and one fret below the B chord is the B♭ chord. That makes all twelve.",
      "Above fret 8 or so the frets get narrow: play the barres that fit your hand and leave the rest.",
      "The goal of this practice is to hear a chord's name and see its root on one of the two strings before your hand moves.",
    ] },

    { type: "exercise", title: "4. Three barres in one spot", lines: [
      "With both root strings in play, three chords sit within three frets. The chord boxes below show the G chord with its root on the low E string, and the C and D chords with their roots on the A string.",
      "They're the G5, C5 and D5 chords from the [Power chords](/course/5/power-chords) section grown to full size: each root is on the same string and fret as before.",
    ], tool: { type: "chord-shapes", chords: ["G", "C", "D"], frets: [`3 5 5 4 3 3 | ${E_SHAPE}`, `x 3 5 5 5 3 | ${A_SHAPE}`, `x 5 7 7 7 5 | ${A_SHAPE}`] }, between: [
      "Press the Play button below to start the metronome at 60 bpm. After a bar of count-in, the lit box shows the chord to play: G, C, D and back to G.",
      "Strum down once on beat 1, then use the rest of the bar to loosen your grip and move to the next chord.",
    ], beside: { type: "strum-along", chords: ["G", "C", "D", "G"], bpm: 60, pattern: "D . . ." }, after: [
      "If a chord comes late, keep your strumming hand going and catch the next beat 1.",
      "Practice until all three chords ring on beat 1, with no gap before them.",
    ] },

    { type: "h2", text: "Four shapes, twenty-four chords" },
    { type: "list", items: [
      "Move the loop of exercise 4 up two frets. It's the A, D and E chords now, with the same three shapes.",
      "Play the loop in minor on the same frets: Gm, Cm and Dm.",
      "Play one chord in two places: the C chord with its root on the A string at fret 3, then with its root on the low E string at fret 8.",
      "Find the roots with sharps and flats on the [notes](/theory/notes?strings=E,A&naturals=0) page, and see a chord's barre beside its other shapes on the [chords](/theory/chords?q=F) page.",
    ] },
    { type: "p", text: "What changes with practice is where you look: at the root, and no longer at your fingers. The [next section](/course/6/barre-songs) puts barres into songs." },
  ],
};
