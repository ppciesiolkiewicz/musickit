/**
 * The founder's own content ideas, for /admin/content/social/ideas. The main idea is theirs (2026-12-25): "Did you know,
 * now you can see the music theory behind the songs you learn on Ultimate Guitar, so you get a better understanding of
 * the songs you play." Hooks, shots and captions written with `.claude/skills/` here (hook-writer, reels-script,
 * caption-writer). Theory facts from `npm run theory` (scale A minor, scale G major).
 */

export const MAIN_IDEA =
  "Did you know you can now see the music theory behind the songs you learn on Ultimate Guitar, so you understand the songs you play?";

export const MAIN_HOOKS: { kind: string; onScreen: string }[] = [
  { kind: "Your line, short enough for the first 3 seconds", onScreen: "See the theory behind the songs you learn on Ultimate Guitar" },
  { kind: "Question", onScreen: "You can play the song. Do you know why it works?" },
  { kind: "Curiosity", onScreen: "The tab shows the chords. It doesn't show this." },
];

export const MAIN_SHOTS: { time: string; shot: string; onScreen: string }[] = [
  { time: "0–3 s", shot: "An Ultimate Guitar chords page, close on the chords", onScreen: "See the theory behind the songs you learn on Ultimate Guitar" },
  { time: "3–7 s", shot: "Press Theory: the key and the numbers appear", onScreen: "The key, and each chord's number in it" },
  { time: "7–12 s", shot: "Point at a chord with a note outside the key", onScreen: "Which notes are outside the key" },
  { time: "12–15 s", shot: "The scales in the side panel", onScreen: "Which scales to solo with" },
  { time: "15–18 s", shot: "Back to the chords, numbers showing", onScreen: "attunr: a free guitar extension" },
];

export const MAIN_CAPTION =
  "Did you know you can see the music theory behind the songs you learn on Ultimate Guitar?\n\nattunr, a free Chrome extension for guitar, shows the song's key, each chord's number in it and the scales that fit, right on the chords page. So you understand what you're playing.\n\nComment THEORY and I'll send you the link.\n\n#guitartheory #learnguitar #guitarchords #musictheory";

/** The same message on one song at a time. Public-domain songs, so the lyrics can be on screen. */
export const SONG_IDEAS: { song: string; hook: string; show: string; when: string }[] = [
  {
    song: "House of the Rising Sun",
    hook: "Why does this song sound so dramatic?",
    show: "In A minor, D and E each use a note outside the key (F♯ and G♯).",
    when: "First",
  },
  {
    song: "Jingle Bells",
    hook: "There's a chord in Jingle Bells that isn't in the key",
    show: "A version in G with an A7: its C♯ is outside G major.",
    when: "This week, while it's in season",
  },
  { song: "Scarborough Fair", hook: "Why does this old song sound like that?", show: "The scales that fit it.", when: "Later" },
  { song: "Greensleeves", hook: "A love song with a chord that doesn't belong", show: "The chord the panel marks outside the key.", when: "Later" },
];

export const BEFORE_POSTING: string[] = [
  "Check on the page that the extension shows what the shots say: chords differ between tab versions.",
  "Pick a tab with the traditional lyrics, and don't use a famous recording as the sound.",
  "On TikTok, start by posting at 08:30–09:00 Thailand time (US evening), then go by your own numbers.",
];
