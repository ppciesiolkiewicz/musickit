import type { Area } from "../model/concepts";

/** Which of a topic's four lines the student picked: 0 is "Not yet", 3 the most able. */
export type Rung = 0 | 1 | 2 | 3;

/** One broad thing the first questionnaire asks about: four lines, easiest first, and the student picks the one that fits. */
export interface Topic {
  id: string;
  area: Area;
  label: string;
  /** one short line on what it covers */
  desc: string;
  /** why it is worth practicing, for the (i) beside its name */
  why: string;
  lines: readonly [string, string, string, string];
  /**
   * The levels (1 beginner to 3 advanced) at which the questionnaire asks about it, first and last. A player under the
   * first is taken as "Not yet"; one over the last is taken at their level's line. Both stay theirs to change.
   */
  ask: readonly [AskLevel, AskLevel];
}

/** A level that has questions of its own: 1 beginner, 2 intermediate, 3 advanced (0, new, asks nothing). */
export type AskLevel = 1 | 2 | 3;

const NOT_YET = "Not yet";
/** Why a topic is worth practicing, shown by the (i) beside its name: what it lets the player do, in a sentence or two. */
const WHY: Record<string, string> = {
  "guitar-scales": "Every solo and melody uses the notes of a scale. Knowing where they sit on the neck lets you find notes that fit a song without hunting for them.",
  "guitar-basic-chords": "Most songs need only a handful of open chords, like Em, C and G. Once the changes come in time, you can play along with whole songs.",
  "guitar-barre-chords": "Barre chords are hard to play at first, but the same finger shape moves up and down the neck. One shape gives you F, G, A and every other major chord.",
  "guitar-extended-chords": "7th, sus and add9 chords give a song more colour than plain major and minor chords. Blues, soul, pop and jazz use them all the time.",
  "guitar-caged": "CAGED takes the open chord shapes C, A, G, E and D and moves them up the neck, so you can play any chord anywhere. The five shapes join up and cover every fret.",
  "guitar-techniques": "Hammer-ons, pull-offs, slides and bends join notes without picking each one. Your lines get smoother and quicker, and a bend lets one note rise in pitch.",
  "voice-pitch": "Every song needs you to sing in tune. Practice trains your ear to hear when your note is right on, and when it is a little off.",
  "voice-intervals": "Tunes move in steps and jumps. Knowing how each jump feels lets you land the next note in tune, instead of sliding around to find it.",
  "voice-melodies": "Learning tunes by ear, and later from the staff, is how you pick up new songs quickly and sing them in tune.",
  "voice-breath-range": "Steady breath lets you hold a note to its end without a wobble. Singing gently near the edges of your range makes more songs fit your voice.",
  "voice-runs": "Pop and soul songs are full of quick runs. Practicing them slowly first trains your voice to move fast and still hit each note.",
  "voice-harmony": "Holding your own line while other notes sound lets you sing with other people. Making up a tune over chords is how you start to improvise.",
  "theory-basics": "A steady beat keeps you in time with a backing track or other players, and the note names let you follow any chart or lesson.",
  "theory-ear": "Hearing major and minor, the home note and the chord changes lets you work out songs by ear and play along without a chart.",
  "theory-scales-keys": "Knowing the notes of a key tells you which notes and chords fit a song, and how to move it to a key that suits you.",
  "theory-building-chords": "Knowing what a chord is made of lets you find it anywhere on the neck, and use its notes in a melody or a solo.",
  "theory-progressions": "Most songs reuse a few chord orders. Knowing the usual ones of each style helps you guess the next chord, learn songs faster and write your own.",
  "theory-modes": "Modes change a song's mood while keeping most of its notes. Knowing them lets you pick the sound you want for a solo or a song.",
};

/**
 * When each topic is asked (`Topic.ask`). Levels share topics: Scales is asked at every level, Basic chords only of a
 * beginner. Each level asks four or five of an area's six.
 */
const ASK: Record<string, readonly [AskLevel, AskLevel]> = {
  "guitar-scales": [1, 3],
  "guitar-basic-chords": [1, 1],
  "guitar-barre-chords": [1, 2],
  "guitar-extended-chords": [2, 3],
  "guitar-caged": [2, 3],
  "guitar-techniques": [1, 3],
  "voice-pitch": [1, 1],
  "voice-intervals": [1, 2],
  "voice-melodies": [1, 3],
  "voice-breath-range": [1, 3],
  "voice-runs": [2, 3],
  "voice-harmony": [2, 3],
  "theory-basics": [1, 1],
  "theory-ear": [1, 3],
  "theory-scales-keys": [1, 2],
  "theory-building-chords": [1, 3],
  "theory-progressions": [2, 3],
  "theory-modes": [2, 3],
};

const topic = (area: Area, id: string, label: string, desc: string, a: string, b: string, c: string): Topic => ({ id, area, label, desc, why: WHY[id] ?? "", lines: [NOT_YET, a, b, c], ask: ASK[id] ?? [1, 3] });

/** Every topic, six per area, in the order the questionnaire shows them. */
export const TOPICS: Topic[] = [
  topic("guitar", "guitar-scales", "Scales", "Pentatonic positions, modes, knowing the neck",
    "I play one pentatonic position", "I play a few positions and the major scale", "I move between positions all over the neck and play modes"),
  topic("guitar", "guitar-basic-chords", "Basic chords", "Open chords, changing between them, strumming",
    "I know a few open chords, but changes are slow", "I change between open chords in time", "I play whole songs with open chords and a strumming pattern"),
  topic("guitar", "guitar-barre-chords", "Barre chords", "F, Bm and shapes that move",
    "I can hold an F or Bm, but it buzzes", "F and Bm ring clean and I change to them in time", "I move barre shapes anywhere on the neck"),
  topic("guitar", "guitar-extended-chords", "Extended chords", "7ths, sus and add9, 9ths and 13ths",
    "I play a few 7th chords", "I use 7th, sus and add9 chords in songs", "I play 9ths and 13ths and keep a rhythm part going with them"),
  topic("guitar", "guitar-caged", "CAGED", "The five chord shapes and how they join up",
    "I know one or two of the shapes", "I play one chord in all five shapes", "I find chords, triads and arpeggios anywhere with the shapes"),
  topic("guitar", "guitar-techniques", "Techniques", "Hammer-ons, pull-offs, bends, slides, string skipping",
    "I've tried hammer-ons and pull-offs", "My hammer-ons, pull-offs and slides sound clean", "I use them with bends in my own lines"),

  topic("voice", "voice-pitch", "Pitch", "Matching a note, staying in tune over a drone",
    "I match a note some of the time", "I match a note most of the time", "I stay in tune through a whole song"),
  topic("voice", "voice-intervals", "Intervals & leaps", "Steps, skips, intervals, then 4ths, 5ths and octaves",
    "I sing up and down by step, like Do Re Mi", "I sing skips, like Do Mi Sol", "I sing 4ths, 5ths and octaves in tune"),
  topic("voice", "voice-melodies", "Melodies", "Easy tunes up to sight-singing",
    "I sing easy tunes I know well", "I pick up a new tune after hearing it a few times", "I sing a tune from the staff"),
  topic("voice", "voice-breath-range", "Breath & range", "Holding a note, stretching your range",
    "I run out of breath on long notes", "I hold a long note steady", "I sing with ease at the top and bottom of my range"),
  topic("voice", "voice-runs", "Runs", "Slow runs up to fast ones",
    "I sing a short run slowly", "My slow runs are clean and in tune", "I sing fast runs cleanly"),
  topic("voice", "voice-harmony", "Harmony & improvising", "A harmony line over chords, making up a melody",
    "I hold my note while another one sounds", "I sing a harmony line over chords", "I make up my own melody over chords"),

  topic("theory", "theory-basics", "Basics", "Steady beat, note names",
    "I clap along to a steady beat", "I know the note names", "I keep time with the metronome and name notes quickly"),
  topic("theory", "theory-ear", "Ear", "Home note, major vs minor, intervals, chord changes",
    "I can tell major from minor", "I hear the home note and some intervals", "I hear the chord changes in a song"),
  topic("theory", "theory-scales-keys", "Scales & keys", "Pentatonic, major, natural minor, relative keys, circle of fifths, changing key",
    "I know the pentatonic or the major scale", "I know major and natural minor and how they relate", "I use the circle of fifths and can change key"),
  topic("theory", "theory-building-chords", "Building chords", "7ths, sus and add9, diminished, augmented, 9ths and 13ths",
    "I know what a major and a minor chord are made of", "I can build 7th and sus chords", "I can build diminished, augmented, 9th and 13th chords"),
  topic("theory", "theory-progressions", "Progressions & styles", "1-4-5, pop and rock, folk, blues, ii–V–I, guide tones, jazz",
    "I know the 1, 4 and 5 chords of a key", "I know the usual chords of pop, folk or blues songs", "I follow ii–V–I and jazz changes"),
  topic("theory", "theory-modes", "Modes & minor colours", "The modes, Lydian & Locrian, harmonic and melodic minor",
    "I've heard of modes", "I know Dorian, Mixolydian or harmonic minor", "I use modes and melodic minor on purpose"),
];

export const topicById = (id: string): Topic | undefined => TOPICS.find((t) => t.id === id);

/** One area's topics, in screen order. */
export const topicsFor = (area: Area): Topic[] => TOPICS.filter((t) => t.area === area);


/** The area's topics a player of this level is asked about, in screen order. A new player (0) is asked none. */
export const topicsAsked = (area: Area, level: Rung): Topic[] => topicsFor(area).filter((t) => level >= t.ask[0] && level <= t.ask[1]);

/** The lines a player of this level is offered: a beginner's stop under the most able one, which is not a beginner's. */
export const rungsAt = (level: Rung | undefined): Rung[] => (level === 1 ? [0, 1, 2] : [0, 1, 2, 3]);
