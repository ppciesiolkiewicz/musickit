import type { CourseArticle } from "../model";

/** One bar of the play-along: the chord's root, its 3rd, its 5th and its 3rd again, one note a beat, each where it sits in the open chord shape. */
const bar = (chord: string, third: "3" | "b3") => ({ chord, steps: ["1", third, "5", third] });

/**
 * Course section `arpeggios` of stage 5 (stage 6 has its own `arpeggios`), written in the /learn articles' style: the Em, Am and
 * G arpeggios next to the open strings, each labelled from its chord's own root (R, ♭3 or 3, 5; no solfège, which counts from
 * the key's Do), then the three picked in time inside their chord shapes.
 */
export const position1Arpeggios: CourseArticle = {
  updated: "2026-11-29T14:45",
  versions: { agents: 3, teaching: 22, voice: 8 },
  model: "claude-fable-5-2",
  blocks: [
    { type: "p", text: "Strum a chord and its notes arrive all at once. Pick the same notes one at a time and you have an arpeggio: the chord, spread out into a line." },
    { type: "p", text: "It's how a chord gets into a melody, a fill or a solo. The notes that always fit over a chord are the chord's own, and next to the open strings they sit under shapes your hand already knows." },
    { type: "p", text: "Tune your guitar first — [tuner](/tuner)." },
    { type: "care", text: "_Pick lightly, and rest your hands as soon as they ache._" },

    { type: "exercise", title: "1. The Em chord, note by note", key: "e", lines: [
      "The fret diagram below shows the Em arpeggio next to the open strings. It has only three different notes: {{1}}, {{b3}} and {{5}}. The ringed dots are {{1}}.",
      "Press the Play button over the fret diagram to hear the arpeggio go up and back down.",
      "Now play it yourself. Start on the open low E string and play every dot up to fret 3 on the high e string, and come back down the same way. Play fret 2 with finger 2 and fret 3 with finger 3.",
    ], tool: { type: "arpeggio-neck", chord: "Em", placement: { by: "open" }, highlight: ["1"] }, after: [
      "The labels say what each note does in the chord, counted from the chord's root: {{1}} is E, the root, {{b3}} is G, the 3rd of a minor chord, and {{5}} is B, the 5th. The [What a chord is](/course/2/what-is-a-chord) section stacks a chord from the same three.",
      "Next, hold the Em chord and pick its six strings from low to high, letting every string ring. It's the same three notes, and this time they pile up into the chord.",
    ] },

    { type: "exercise", title: "2. The Am chord, counted from A", key: "a", lines: [
      "Every chord has an arpeggio of its own. The fret diagram below shows the one for the Am chord: {{1}}, {{b3}} and {{5}} again, on new frets.",
      "Start on the open A string and play every dot up to the open high e string and back.",
    ], tool: { type: "arpeggio-neck", chord: "Am", placement: { by: "open" }, highlight: ["1"] }, after: [
      "The labels count from the chord's own root, so the ringed {{1}} is now A, the root of the Am chord. {{b3}} is C, the 3rd, and {{5}} is E, the 5th.",
      "From {{1}} up to {{b3}} is three frets in both arpeggios: along the low E string in Em, along the A string in Am. That distance is what makes both chords minor.",
    ] },

    { type: "exercise", title: "3. The G chord: a major arpeggio", key: "g", lines: [
      "The G chord is major, so its arpeggio is {{1}}, {{3}} and {{5}}. The {{3}} is a major 3rd: one fret further from the root than the minor 3rd of the Em and Am chords.",
      "The fret diagram below shows the G arpeggio on the top three strings. Start on the open G string, the lower ringed {{1}}, and play every dot up to fret 3 on the high e string and back.",
    ], tool: { type: "arpeggio-neck", chord: "G", placement: { by: "open" }, highlight: ["1"] }, after: [
      "Here {{1}} is G, the root, {{3}} is B, the 3rd, and {{5}} is D, the 5th.",
      "That one fret is all that separates a major chord from a minor one. The [Major or minor?](/course/3/major-or-minor) section trains your ear on it.",
      "The lower strings hold the same three notes. Hold the G chord and pick it from the low E string up, one string at a time.",
    ] },

    { type: "exercise", title: "4. Three arpeggios in time", lines: [
      "Time to join the three: the Em, Am and G chords and back to Em, a bar each. Hold each chord shape as its bar arrives.",
      "Press the Play button below to start the backing track, and follow the tab, one note per beat: the chord's root, its 3rd, its 5th and its 3rd again.",
      "If a change comes late, leave out beat 4 and use it to move your hand.",
    ], tool: { type: "guitar-play-along", shape: { shape: "chord-steps", chords: [bar("Em", "b3"), bar("Am", "b3"), bar("G", "3"), bar("Em", "b3")] }, bpm: 60, view: "tab" }, after: [
      "Every note in the tab is inside the chord shape you're holding, so your fretting hand only moves when the chord changes.",
      "Practice until your picking hand finds each string without you looking at it.",
    ] },

    { type: "h2", text: "New orders, new chords" },
    { type: "list", items: [
      "Turn an arpeggio around: start on its highest dot and come down first.",
      "Over the backing track in exercise 4, pick the three notes of each chord in an order of your own.",
      "Hold the C chord, then the D chord, and pick each one string by string. Find their arpeggios on the [arpeggios page](/theory/arpeggios) and say root, 3rd or 5th for each note.",
    ] },
    { type: "p", text: "The more arpeggios you play, the more a chord's notes stand out on the neck as places a line can come to rest. The [soloing section](/course/5/soloing) ends its phrases on them." },
  ],
};
