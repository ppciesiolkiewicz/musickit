import { section, type CourseStage } from "../model";
import { bmBarre } from "../lessons/bm-barre";
import { easierBm } from "../lessons/easier-bm";
import { barresEveryKey } from "../lessons/barres-every-key";
import { barreSongs } from "../lessons/barre-songs";
import { drop3 } from "../lessons/drop-3";
import { position2Arpeggios } from "../lessons/position-2-arpeggios";
import { joiningPositions } from "../lessons/joining-positions";
import { everyInterval } from "../lessons/every-interval";

export const STAGE_2: CourseStage = {
  slug: "6", label: "6", title: "Position 2",
  intro: "Frets 2 to 5. Bm is the hard chord of the key: here is the barre, the easier ways round it, and the drop 3 chords that build the hand for barres.",
  sections: [
    section("bm-barre", "The Bm barre", "barre-drop3", "The Bm barre chord: the Am chord moved up two frets, with finger 1 across the strings as a new nut.", bmBarre),
    section("easier-bm", "Easier Bm", "barre-drop3", "Three chords that do Bm's job while the barre is coming along: Bm7, B7 and the Bm chord on four strings.", easierBm),
    section("barres-every-key", "Barres in every key", "barre-drop3", "The E and A barre shapes, moved to play any major or minor chord.", barresEveryKey),
    section("barre-songs", "Songs with barres", "barre-drop3", "Songs that need a barre chord or two.", barreSongs),
    section("drop-3", "Drop 3 chords", "barre-drop3", "Drop 3 chords: four-note 7th chords with the root on the low E string and the A string muted, their drop 2 cousins on the A string, and a slow bossa with both.", drop3),
    section("arpeggios", "Arpeggios in position 2", "arpeggios", "The G and Bm arpeggios in frets 2 to 5, inside the shapes of the G and Bm barre chords, then picked in time with the Em arpeggio.", position2Arpeggios),
    section("joining", ["Joining positions 1 and 2", "Joining positions"], "caged", "Position 2 of the E minor pentatonic scale on frets 2 to 5, and the crossing that joins it to position 1: one slide on the G string, then the same crossing with all seven notes of E minor and G major.", joiningPositions),
    section("every-interval", "Every interval by ear", "three-views", "All twelve intervals inside the octave: played from one note on the guitar, then named by ear two or three at a time, each with a song to remember it by.", everyInterval),
  ],
};
