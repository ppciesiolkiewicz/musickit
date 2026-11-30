import type { ToolName } from "../plan/model/tools";
import { seenKey, type TourStep } from "./tour";

/**
 * The short tour of each exercise tool, walked from the tour button in the tool's frame on /plan and scoped to that
 * frame. Each step's `target` is a `data-tour` attribute inside the tool; a step whose target is hidden at the current
 * level, or not drawn for this exercise, is skipped. Seen state is kept per tool type (`toolTourSeenKey`).
 */

/** The singing player (`SingAlong`) the melody, run and string singers share. */
const singAlong = (what: string, notes: string): TourStep[] => [
  { target: "sing-play", title: "Play, pause and stop", text: `Play runs ${what} from the start. A bar moves along the notes as they play. Pause holds it where it is, Space does the same, and Stop ends it.` },
  { target: "sing-mic", title: "Sing with the mic", text: "Switch the mic on and sing along. A dot shows the note you sing, so you can see when you are on it." },
  { target: "sing-tune", title: "The notes", text: notes },
  { target: "sing-loop", title: "Loop a part", text: "Loop a hard part: drag the markers on the strip to pick it.", minLevel: "standard" },
];

/** The tab player the finger, picking and legato drills share. */
const drill = (watch: string): TourStep[] => [
  { target: "drill-play", title: "Play it", text: "Play starts the metronome and sounds the drill with it, one note per beat, lighting the note playing. Play along with it." },
  { target: "drill-follow", title: "Follow", text: "Follow lights the note playing. Switch it off to keep the tab still and find your own place.", minLevel: "standard" },
  { target: "drill-sounds", title: "Notes and Click", text: "Notes mutes the notes of the drill and Click mutes the metronome. The beat keeps going.", minLevel: "standard" },
  { target: "drill-tab", title: "The tab", text: `Each line is a string, high e on top, and the number is the fret. ${watch}` },
];

/** The practice band the backing-band tool shows. */
const band = (what: string): TourStep[] => [
  { target: "band-play", title: "Play", text: `Play starts ${what}. Press it again to stop.` },
  { target: "band-parts", title: "What plays", text: "Tap a part to switch it on or off, even while it plays. A part this exercise always plays stays on." },
  { target: "band-tempo", title: "Tempo", text: "Make it slower or faster with − and +." },
  { target: "band-more", title: "More", text: "More settings: the exact tempo, and each part's own sound.", minLevel: "standard" },
];

export const TOOL_TOURS: Record<ToolName, TourStep[]> = {
  "scale-neck": [
    { target: "scale-neck-boxes", title: "The positions", text: "Each picture is one position of the scale on the neck. Tap a dot to hear its note." },
    { target: "scale-neck-play", title: "Hear it", text: "Play runs the position up and back down. Play along with it." },
  ],
  "position-neck": [
    { target: "position-neck-neck", title: "The neck", text: "The framed notes are the position to play. Tap a dot to hear its note." },
    { target: "position-neck-play", title: "Hear it", text: "Play runs what is framed up and back down." },
    { target: "position-neck-picker", title: "Pick a position", text: "Tap a position here to frame it on the neck. You can frame more than one." },
    { target: "position-neck-cross", title: "Cross over", text: "The ⇄ buttons show the way from one position to the next. Pick the string to cross on.", minLevel: "standard" },
  ],
  "arpeggio-neck": [
    { target: "arpeggio-neck-box", title: "The arpeggio", text: "The chord's notes, one at a time, in one place on the neck. Tap a dot to hear it." },
    { target: "arpeggio-neck-play", title: "Hear it", text: "Play runs the notes up and back down. Play along with it." },
  ],
  "chord-shapes": [
    { target: "chord-shapes-chords", title: "The chords", text: "One chord box per chord, in the order you play them." },
    { target: "chord-shapes-box", title: "Hear a chord", text: "Tap a chord box to hear it strummed, then play it yourself." },
  ],
  staff: [
    { target: "staff-mic", title: "Sing with the mic", text: "Switch the mic on and sing. A dot shows the note you sing on the staff." },
    { target: "staff-backing", title: "Backing", text: "Play starts the sound this exercise sings over. Press it again to stop." },
    { target: "staff-notes", title: "The notes", text: "Tap a note to hear it, then sing it back." },
    { target: "staff-settings", title: "Settings", text: "How the notes are named and how close counts as on the note.", minLevel: "standard" },
  ],
  "backing-band": band("the backing track"),
  "note-finder": [
    { target: "note-finder-start", title: "Start", text: "Press Start and read what to find. Skip moves on to the next one." },
    { target: "note-finder-neck", title: "Answer", text: "Tap the note on the neck, or pick its name when the game lights a note for you to name." },
    { target: "note-finder-answer-by", title: "Tap or play", text: "Switch to the mic to answer by playing the note on your guitar instead." },
    { target: "note-finder-extras", title: "Sprint", text: "Try a 60-second sprint, or show where you miss most.", minLevel: "advanced" },
  ],
  "interval-ears": [
    { target: "interval-ears-play", title: "Listen", text: "Press Start and listen. Replay plays it again." },
    { target: "interval-ears-answers", title: "Answer", text: "Pick what you heard. A wrong answer shows the right one." },
  ],
  "melody-singer": singAlong("the tune", "Tap a note to hear it. The chords play under the tune unless the exercise turns them off."),
  "run-singer": singAlong("the run", "Tap a note to hear it. The run moves through several keys, and the title shows which one is playing."),
  "string-singer": singAlong("the open strings", "Tap a note to hear it. Sing each one and hold it."),
  breathwork: [
    { target: "breath-play", title: "Start", text: "Play starts the breathing. A soft tick marks each count and a chime each change, so you can close your eyes." },
    { target: "breath-circle", title: "Follow the circle", text: "Breathe in as it grows, hold while it stays, breathe out as it shrinks. The number counts down the phase." },
    { target: "breath-strip", title: "What comes", text: "Every phase of the exercise, in order. The bell at the top switches the sound off." },
  ],
  "voice-hill": [
    { target: "hill-start", title: "Start", text: "Start plays the note, then the mic listens. Restart starts the holds again from the first, and Skip moves on to the next hold." },
    { target: "hill-view", title: "The hill", text: "The ball shows your voice. Hold it on the green part of the ground until the ring round the ball fills." },
    { target: "hill-note", title: "Play note", text: "Plays the note at the edge of the green part, to find it again." },
    { target: "hill-mic", title: "Audio input", text: "This is the input the mic uses: amber until Start switches it on, green while it listens. Press it to pick another input or see its level." },
  ],
  "vowel-guide": [
    { target: "vowel-start", title: "Start", text: "Start plays the note, then the mic listens. Restart starts again from the first vowel, and Skip moves on to the next vowel." },
    { target: "vowel-view", title: "The mouth", text: "The mouth shows the vowel to sing. Copy its shape and hold the note until the ring round the mouth fills. The mic hears the note, not the vowel." },
    { target: "vowel-note", title: "Play note", text: "Plays the note to hold, to find it again." },
    { target: "vowel-mic", title: "Audio input", text: "This is the input the mic uses: amber until Start switches it on, green while it listens. Press it to pick another input or see its level." },
  ],
  "lip-roll": [
    { target: "lip-roll-start", title: "Start", text: "Start begins the rounds and the mic. Restart starts again from round 1, and Skip moves on to the next round." },
    { target: "lip-roll-start", title: "Tone and speed", text: "Press the sliders button at the end of this row to choose when the tone plays and how fast it slides. A change starts the round again with it." },
    { target: "lip-roll-mic", title: "Audio input", text: "This is the input the mic uses: amber until Start switches it on, green while it listens. Press it to pick another input or see its level." },
    { target: "lip-roll-view", title: "Your line", text: "The blue band is the tone's path over your voice's registers. The mic draws your line over it, green where it is close." },
  ],
  "interval-singer": [
    { target: "interval-singer-start", title: "Start", text: "Start plays Do. Then sing the interval named above from it." },
    { target: "interval-singer-mic", title: "The mic", text: "Keep the mic on and hold the note until it says Yes." },
    { target: "interval-singer-view", title: "Do and your note", text: "Do is drawn here, and your note shows once you find it. Tap a note to hear it." },
    { target: "interval-singer-options", title: "Options", text: "Choose what plays before you sing: only Do, or Do and then the note. Switch the view, pick the keys Do comes from, or hide your voice to make it harder.", minLevel: "standard" },
  ],
  "guitar-play-along": [
    { target: "play-along-play", title: "Play", text: "Play starts the backing track and the part to play along with. It loops until you stop it." },
    { target: "play-along-music", title: "What to play", text: "The note to play now is lit as the music moves." },
    { target: "play-along-tempo", title: "Tempo", text: "Make it slower with − until you can play along, then speed it up." },
    { target: "play-along-view", title: "View", text: "Show the part as tab, as notes or on the neck.", minLevel: "standard" },
  ],
  "backing-track": [
    { target: "backing-play", title: "Play and tempo", text: "Press Play to start the backing track. Change the tempo while it plays." },
    { target: "backing-chords", title: "The chords", text: "The chord playing now lights up." },
    { target: "backing-choose", title: "What the backing track plays", text: "Pick another progression, key or style. A change comes in on the next bar.", minLevel: "standard" },
    { target: "backing-band", title: "The backing track", text: "Turn a part down, or mute it to play that part yourself. A part this exercise always plays has no mute." },
  ],
  "song-chart": [
    { target: "song-chart-play", title: "Play", text: "Press Play. A bar of clicks counts you in, then the backing track plays the chart from the top." },
    { target: "song-chart-chart", title: "The chart", text: "Each box is one bar, and a chord changes where a new box begins. The lit box is the bar playing now, under the name of its section." },
    { target: "song-chart-tempo", title: "Tempo", text: "Make it slower with − until every change lands on beat 1." },
    { target: "backing-band", title: "The backing track", text: "Turn a part down, or mute it to play that part yourself. A part this exercise always plays has no mute." },
  ],
  "strum-along": [
    { target: "strum-along-play", title: "Play", text: "Play starts the metronome with a short count-in. Strum along with it." },
    { target: "strum-along-bars", title: "The strums", text: "Arrows show the strums: down or up. The one to play now is lit." },
    { target: "strum-along-tempo", title: "Tempo", text: "Make it slower with − until the changes feel easy." },
  ],
  "clap-along": [
    { target: "rhythm-start", title: "Start", text: "Press Start. A bar of clicks counts you in, then the notes begin." },
    { target: "rhythm-lane", title: "The lane", text: "Notes move towards the line. Hit each one as it reaches the line. The colour of a note shows how close you were." },
    { target: "rhythm-input", title: "Play with", text: "Press Space or tap the lane. Or pick the mic, and clap or strum muted strings." },
    { target: "rhythm-tempo", title: "Tempo", text: "Make it slower with − until you hit every note, then speed it up." },
  ],
  "staff-reading": [
    { target: "staff-reading-start", title: "Start", text: "Press Start. The game draws one note on the staff, with a ? under it." },
    { target: "staff-reading-staff", title: "The staff", text: "Read where the note sits: on a line or in a space. Lines and spaces are counted from the bottom. A note you have named keeps its place with its name under it. Tap it to hear it again." },
    { target: "staff-reading-answers", title: "The note's name", text: "Press the note's letter. The game says the note and where it sits, then asks the next one." },
    { target: "staff-reading-mic", title: "Also answer by", text: "Switch on the mic to sing the note or play it on your instrument. Any octave counts.", minLevel: "standard" },
  ],
  "finger-pattern": drill("Under it, the finger to use for each note."),
  "picking-drill": drill("Under it, the pick stroke for each note: ↓ down, ↑ up."),
  "legato-trill": drill("Pick only the first note. Hammer on and pull off the rest."),
  video: [
    { target: "video-player", title: "The video", text: "Press the play button on the video to start it, then play or sing along. Drag along the bar under the picture to go back to a part." },
  ],
  "relative-modes": [
    { target: "relative-modes-panel", title: "The modes", text: "Each row is a mode made of the key's notes. Tap one to see the notes from its own root." },
  ],
  "mode-intervals": [
    { target: "mode-intervals-panel", title: "The notes", text: "The key's notes, numbered from the root. The colours match the dots on the neck." },
  ],
  "key-chords": [
    { target: "key-chords-panel", title: "The chords", text: "One chord on each note of the scale. Tap a chord to hear it." },
  ],
  "triads": [
    { target: "triads-panel", title: "The triads", text: "One chord in three shapes on three strings. Pick the chord and the strings to see its shapes there." },
  ],
  "progressions": [
    { target: "progressions-panel", title: "Progressions", text: "Chord progressions heard in this key. Tap one to hear it." },
  ],
  "circle-of-fifths": [
    { target: "circle-of-fifths-panel", title: "The circle", text: "The key's neighbours sit next to it. Tap a key on the circle to move there." },
  ],
  "piano-keys": [
    { target: "piano-keys-panel", title: "The piano", text: "The key's notes are marked. Tap a key to hear it." },
  ],
  "improvisation": [
    { target: "improvisation-panel", title: "Ideas", text: "A rhythm and a short tune in the key's notes, to make up your own lines from." },
  ],
  "tunings": [
    { target: "tunings-panel", title: "The tuning", text: "Each string's note. The open strings that are in the key are lit." },
  ],
  "chord-circle": [
    { target: "chord-circle-panel", title: "The chord", text: "The key's chord in the middle, the chords it can turn into around it. Tap one to hear it." },
  ],
  "caged-neck": [
    { target: "caged-neck-panel", title: "The shapes", text: "The CAGED shapes of the chord, joined up the neck. Tap a dot to hear its note." },
  ],
  "double-stops-neck": [
    { target: "double-stops-neck-neck", title: "The double stops", text: "Each joined pair is two notes to play together. The chord they belong to is named above, and its root is ringed. Tap a pair to hear it." },
    { target: "double-stops-neck-play", title: "Play", text: "Press Play to hear the double stops up the neck and back down, one after another." },
  ],
};

/** The page id a tool type's tour seen flag is stored under (`useTourSeen`). */
export function toolTourId(type: string): string {
  return `tool.${type}`;
}

/** `musickit.tour.tool.<type>`: set once the tool's tour button has been clicked. */
export function toolTourSeenKey(type: string): string {
  return seenKey(toolTourId(type));
}
