import { section, type CourseStage } from "../model";
import { matchingAPitch } from "../lessons/singing/matching-a-pitch";
import { breathAndHoldingANote } from "../lessons/singing/breath-and-holding-a-note";
import { homeNote } from "../lessons/singing/home-note";
import { stepMelodies } from "../lessons/singing/step-melodies";
import { doMiSol } from "../lessons/singing/do-mi-sol";
import { laMinorHome } from "../lessons/singing/la-minor-home";
import { majorAndMinorScales } from "../lessons/singing/major-and-minor-scales";
import { singThenFind } from "../lessons/singing/sing-then-find";
import { tiDo } from "../lessons/singing/ti-do";
import { singingLeaps } from "../lessons/singing/singing-leaps";
import { sightSinging } from "../lessons/singing/sight-singing";
import { harmonyLine } from "../lessons/singing/harmony-line";
import { vocalRuns } from "../lessons/singing/vocal-runs";
import { fastRuns } from "../lessons/singing/fast-runs";
import { stretchingYourRange } from "../lessons/singing/stretching-your-range";
import { improvisingAMelody } from "../lessons/singing/improvising-a-melody";

/**
 * The singing course: every section that is sung, taken out of the guitar course on 2026-11-29. It is one stage at
 * `/course/singing`, public and marked in progress: only its sections rewritten to teaching 21 or later, after it became
 * its own course, are indexed (`indexFrom`, `isIndexed` in course.ts). Seven of its sections share a slug with the guitar section that took their place in stages 3, 4
 * and 7. The section slugs are its addresses: rename one only with a redirect.
 */
export const STAGE_SINGING: CourseStage = {
  slug: "singing", label: "S", title: "Singing", instrument: "voice", inProgress: true, indexFrom: 21,
  intro: "The singing course: your voice on pitch, the notes of the key sung from Do, then leaps, harmony lines, runs and range.",
  sections: [
    section("matching-a-pitch", "Matching a pitch", "three-views", "Hearing a note and singing it back on pitch, with the tuner or a guitar string to check against.", matchingAPitch),
    section("breath-and-holding-a-note", "Breath & holding a note", "three-views", "Breathing low and steady, and holding one note without wobble or running out of air.", breathAndHoldingANote),
    section("home-note", "Do: the home note", "three-views", "Hearing Do, the home note of a key, over a drone, singing it, and feeling every other note lean back to it.", homeNote),
    section("step-melodies", ["Step melodies: Do–Re–Mi", "Step melodies"], "melody", "Short tunes that move one note at a time, from Do up to Sol and home, sung first and then played.", stepMelodies),
    section("do-mi-sol", "Do–Mi–Sol", "melody", "The three notes of the major chord as a tune: leaping between Do, Mi and Sol by ear and with your voice.", doMiSol),
    section("la-minor-home", "The relative minor", "three-views", "The same seven notes with a different home note: G major and E minor are relative keys, and the new home note changes the mood.", laMinorHome),
    section("major-and-minor-scales", "Major and minor scales from one root", "three-views", "The major and minor scales from the same home note, sung and played: minor lowers the 3rd, 6th and 7th by a half step, and that turns bright into dark.", majorAndMinorScales),
    section("sing-then-find", "Sing it, then find it", "melody", "Sing a short phrase, then find it on the neck starting from Do, so your ear leads your fingers.", singThenFind),
    section("ti-do", ["Ti–Do: the pull of the 7th", "Ti–Do"], "three-views", "Ti, the note a half step under Do: singing it home, and finding it in the D and D7 chords that lead home to G.", tiDo),
    section("singing-leaps", "Singing leaps", "three-views", "Singing leaps of a 4th, 5th and octave cleanly, hearing the target note before you sing it.", singingLeaps),
    section("sight-singing", "Sight-singing melodies", "melody", "Reading a short melody as do-re-mi and singing it first time.", sightSinging),
    section("harmony-line", ["A harmony line over chords", "A harmony line"], "three-views", "Singing a second line with a tune: a held note under it, a 3rd above it, then a line over the chords of a song.", harmonyLine),
    section("vocal-runs", "Runs", "technique", "Singing a quick run of scale notes clearly, slow first and then faster.", vocalRuns),
    section("fast-runs", "Fast runs", "technique", "Faster sung runs: over the pentatonic notes, past the high Do and through the whole scale, slow first and then faster.", fastRuns),
    section("stretching-your-range", "Stretching your range", "technique", "Lip rolls and slides through the break in your voice, then a few notes lower and higher, without strain.", stretchingYourRange),
    section("improvising-a-melody", ["Improvising a melody over chords", "Melody over chords"], "melody", "Making up a sung tune over chords: chord tones over one chord, then over changing chords, then phrases that ask and answer.", improvisingAMelody),
  ],
};
