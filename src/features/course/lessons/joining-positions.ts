import type { CourseArticle } from "../model";

/** The way from position 1 to position 2 of a scale in E, on the whole neck: position 1 on the low strings, both on the G string, position 2 on the high strings. */
const crossing = (scale: string, highlight: string[]) => ({ type: "position-neck", scale, key: "e", cross: { from: 1, to: 2 }, highlight });

/**
 * Course section `joining` (Joining positions 1 and 2), written in the /learn articles' style: position 2 of the E minor
 * pentatonic scale on frets 2 to 5, the crossing from position 1 on the G string, phrases that use it over a backing track,
 * then the same crossing with all seven notes, as E minor and as G major.
 */
export const joiningPositions: CourseArticle = {
  updated: "2026-11-29T15:05",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "One position is four frets wide. Stay inside it and every line has to turn back when it runs out of strings." },
    { type: "p", text: "The next position along is the way out. In E minor, position 1 of the pentatonic scale sits next to the open strings, on frets 0 to 3, and position 2 sits on frets 2 to 5. The two share every note on frets 2 and 3, so one slide on one string carries your hand from the first into the second." },
    { type: "list", items: [
      "Tune your guitar first — [tuner](/tuner).",
      "The slide is the one the [Bends & slides](/course/5/bends-and-slides) section plays: along the G string, without picking again.",
    ] },
    { type: "care", text: "_Slide with a light touch, and rest your hand when your fingertips get sore._" },

    { type: "exercise", title: "1. Position 2 on its own", lines: [
      "The fret diagram below shows position 2 of the E minor pentatonic scale, on frets 2 to 5. Each dot is a note to play, and the ringed dots are {{1}}.",
      "Press the Play button over the fret diagram below to hear the scale go up and back down.",
      "Now play it yourself. Start on fret 3 of the low E string and play both dots on each string up to the high e string, and come back down the same way. Play frets 2, 3, 4 and 5 with fingers 1, 2, 3 and 4.",
    ], tool: { type: "scale-neck", scale: "minor-pentatonic", key: "e", boxes: [2], highlight: ["1"] }, after: [
      "No dot is an open string here, so every note needs a finger.",
      "Practice until your fingers find both ringed dots without you looking.",
    ] },

    { type: "exercise", title: "2. The crossing", lines: [
      "The fret diagram below shows the whole neck, with only the way from position 1 to position 2 in play: position 1 on the low E, A and D strings, position 2 on the B string and the high e string, and both on the G string. Every other note is faded.",
      "Climb from the open low E string, two dots on each string. On the G string, play the open string and the ringed {{4}} on fret 2, with finger 3 on the fret. Now slide that finger up two frets to the ringed {{5}}, without picking again.",
      "Your hand is in position 2 now, with finger 1 over fret 2. Finish the climb on the B string and the high e string.",
    ], tool: crossing("minor-pentatonic", ["4", "5"]), after: [
      "That slide is the crossing: the one move that takes your hand out of one position and into the next.",
      "Come back down the same way, with the slide from {{5}} down to {{4}} on the G string.",
      "If the slide stops short, tap the ringed {{5}} on fret 4 of the G string to hear the note to aim at.",
      "Once the crossing lands without you looking, press another string's button beside Cross on under the fret diagram and cross there: the same two positions, joined by a new slide.",
    ] },

    { type: "exercise", title: "3. Phrases that travel", lines: [
      "Press the Play button below to start the backing track: the Em, C, G and D chords, one bar each, round and round.",
    ], tool: { type: "backing-track", key: "e", chords: ["Em", "C", "G", "D"], style: "pop", bpm: 60 }, between: [
      "The fret diagram below frames positions 1 and 2 of the E minor pentatonic scale together, with {{1}} ringed.",
      "Make up a short phrase in position 1, next to the open strings. Start the next phrase there too, take the crossing on the G string, and end it in position 2 on a ringed {{1}}.",
    ], beside: { type: "position-neck", scale: "minor-pentatonic", key: "e", positions: [1, 2], highlight: ["1"] }, after: [
      "If you lose your place, stop on the open low E string and wait for the Em chord box to light up.",
      "Next, start a phrase up in position 2 and bring it back down through the crossing.",
    ] },

    { type: "exercise", title: "4. Seven notes, the same crossing", lines: [
      "The pentatonic scale is five notes of the seven-note E minor scale. The fret diagram below shows the crossing again with all seven: the two notes that come back are {{2}} and {{b6}}.",
      "Play it from the open low E string up to fret 5 of the high e string and back. The crossing hasn't moved: on the G string, slide finger 3 from the ringed {{4}} up to the ringed {{5}}.",
    ], tool: crossing("natural-minor-aeolian", ["4", "5"]), between: [
      "These seven notes are the G major scale too. E minor and G major are relative keys: the same notes, a different home note.",
      "In the second fret diagram the rings have moved to {{b3}}: G, the home note of G major. Start on the ringed dot on fret 3 of the low E string and play up through the crossing to the ringed dot on fret 3 of the high e string. Come back down and stop where you started.",
    ], beside: crossing("natural-minor-aeolian", ["b3"]), after: [
      "That was two octaves of the G major scale, from one position into the next. The dots are the ones you played a moment ago: listen for the line coming to rest on a different note.",
      "The app counts each scale's positions from its own home note, so a G major scale page labels frets 2 to 5 Position 1. In this course position 1 is the one next to the open strings, and position 2 is frets 2 to 5.",
    ] },

    { type: "h2", text: "Keep travelling" },
    { type: "list", items: [
      "Only cross on the way down: start each phrase in position 2 and end it on the open low E string.",
      "Take the crossing to G minor, three frets higher: position 1 starts on fret 3, position 2 on fret 5, and the slide on the G string runs from fret 5 to fret 7. The [Move it: G minor](/course/5/move-it) section moves position 1 the same way.",
      "Play the crossing with your eyes shut, and name the fret your first finger is over when you land.",
      "See all five positions in a row on the [E minor pentatonic scale page](/theory/scales/minor-pentatonic/e).",
    ] },
    { type: "p", text: "Every crossing you play makes the join harder to feel, until two positions are one long one under your hand. The [Pentatonic positions](/course/8/pentatonic-boxes) section hooks on the other three in the same way." },
  ],
};
