import { TONICS, noteInKey } from "@/features/theory/theory";

const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii"];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];

const pcName = (pc: number) => TONICS[((pc % 12) + 12) % 12].name.replace("♭", "b").replace("♯", "#");

/**
 * A Roman numeral in a major key as a chord name: upper case major, lower case minor, `°` (or `o`) diminished,
 * a leading `b`/`#` shifts the root, a trailing 7 adds a seventh (`V7` -> G7 in C, `ii7` -> Dm7), and a trailing 9, maj9 or 6
 * the chord with that note (`V9` -> G9, `ii9` -> Dm9). Null when unreadable.
 */
export function numeralChord(numeral: string, keyPc: number): string | null {
  const m = /^([b#♭♯]?)(i{1,3}|iv|vi{0,2}|I{1,3}|IV|VI{0,2})(°|o|dim)?(maj7|maj9|7|9|6)?$/.exec(String(numeral).trim());
  if (!m) return null;
  const deg = ROMAN.indexOf(m[2].toLowerCase());
  if (deg < 0) return null;
  const shift = m[1] === "b" || m[1] === "♭" ? -1 : m[1] ? 1 : 0;
  // a note of the key by the key's letters (C♯m7 as ii7 of B, never D♭m7); a shifted one (♭VII) by the app's spelling
  const root = shift ? pcName(keyPc + MAJOR[deg] + shift) : noteInKey(keyPc + MAJOR[deg], keyPc).replace("♭", "b").replace("♯", "#");
  const minor = m[2] === m[2].toLowerCase();
  if (m[3]) return m[4] && m[4] !== "7" ? null : root + (m[4] === "7" ? "m7b5" : "dim");
  return root + (minor ? "m" : "") + (m[4] ?? "");
}

const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th"];
const SUFFIXES = ["", "7", "maj7", "9", "maj9", "6"];
const plain = (name: string) => name.replace(/♭/g, "b").replace(/♯/g, "#").trim();

/**
 * Which chord of a major key a chord name is, the inverse of `numeralChord`: "Em" in G is the 6th chord. Its ordinal
 * ("6th"), or null when the chord isn't one of the key's (a borrowed or altered chord).
 */
export function chordDegree(name: string, keyPc: number): string | null {
  const want = plain(name);
  for (let d = 0; d < 7; d++) {
    // the key's own chord on that note: major on 1, 4 and 5, minor on 2, 3 and 6, diminished on 7
    const numeral = d === 6 ? "vii°" : [0, 3, 4].includes(d) ? ROMAN[d].toUpperCase() : ROMAN[d];
    if (SUFFIXES.some((suf) => numeralChord(numeral + suf, keyPc) === want)) return ORDINAL[d];
  }
  return null;
}
