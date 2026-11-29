import { section, type CourseStage } from "../model";
import { chordsFromScale } from "../lessons/chords-from-scale";
import { oneFourFive } from "../lessons/one-four-five";
import { hearingChanges } from "../lessons/hearing-changes";
import { position1Chords } from "../lessons/position-1-chords";
import { position1Triads } from "../lessons/position-1-triads";
import { fifths } from "../lessons/fifths";
import { powerChords } from "../lessons/power-chords";
import { position1Arpeggios } from "../lessons/position-1-arpeggios";
import { eMinorPentatonic } from "../lessons/e-minor-pentatonic";
import { gMajorPentatonic } from "../lessons/g-major-pentatonic";
import { soloingEmAm } from "../lessons/soloing-em-am";
import { bendsAndSlides } from "../lessons/bends-and-slides";
import { moveItGMinor } from "../lessons/move-it-g-minor";

export const STAGE_1: CourseStage = {
  slug: "5", label: "5", title: "Position 1",
  intro: "Stay in the open position in E minor and G major and learn everything that lives there: chords, triads, 5ths, arpeggios, the scale, and the paths between them.",
  sections: [
    section("chords", "Chords", "caged", "The six open chords of E minor and G major in position 1, the open strings and the first four frets: Em, Am, C, D, G and B7, played as two loops and over a backing track.", position1Chords),
    section("triads", "Triads", "triads", "Triads, the three notes of a chord, on the top three strings: the C, D, G, Em and Am chords as small shapes, and the changes where only one finger moves.", position1Triads),
    section("fifths", "5ths & double stops", "fifths", "The 5th as a double stop: a root and its 5th on two strings, the smallest power chord, played as E5, A5, D5, G5 and C5 by the open strings.", fifths),
    section("power-chords", "Power chords", "fifths", "Power chords with the octave on top: one movable shape with its root on the low E or A string, moved along the neck and palm-muted in eighths.", powerChords),
    section("arpeggios", "Arpeggios", "arpeggios", "Arpeggios next to the open strings: the notes of the Em, Am and G chords played one at a time, labelled from each chord's own root, then picked in time inside the chord shapes.", position1Arpeggios),
    section("chords-from-scale", "Chords from the scale", "paths", "Stacking every other note of G major makes its seven chords: Do–Mi–Sol is the G chord, Fa–La–Do the C chord and Sol–Ti–Re the D chord.", chordsFromScale),
    section("one-four-five", ["1 → 4 → 5 → 1 & the circle of fifths", "1 → 4 → 5 → 1"], "paths", "The 1st, 4th and 5th chords of a key, the three most songs use, in G major and E minor, and how the circle of fifths shows them.", oneFourFive),
    section("hearing-changes", "Hearing chord changes", "three-views", "Hearing when the chord changes over a backing track, then whether it moved to the 4th or the 5th chord of the key, so you can follow a song's chords by ear.", hearingChanges),
    section("pentatonic", "E minor pentatonic", "soloing", "The E minor pentatonic scale next to the open strings: the E minor scale with two notes left out, the Em chord inside it, and a first riff over a backing track.", eMinorPentatonic),
    section("major-pentatonic", "G major pentatonic", "soloing", "G major pentatonic: the same five notes as E minor pentatonic with G as the home note, played over a drone and over the G, C and D chords.", gMajorPentatonic),
    section("soloing", "Soloing over Em ↔ Am", "soloing", "First solos over a backing track of Em and Am: short phrases from the E minor pentatonic scale, each ending on a note of the chord playing.", soloingEmAm),
    section("bends-and-slides", "Bends & slides", "soloing", "A slide, a half-step bend and a whole-step bend in E minor, each with a note to aim at, then one in every phrase over a backing track.", bendsAndSlides),
    section("move-it", "Move it: G minor", "caged", "Moving the open-position shapes up three frets to play in G minor: the pentatonic scale, the whole minor scale and a first barre chord, with the first finger doing the open strings' job.", moveItGMinor),
  ],
};
