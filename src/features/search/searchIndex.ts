import type { IconName } from "@/components/Icon";
import { ALL_SECTIONS, sectionHref } from "@/features/course/course";
import { THEORY_SECTIONS } from "@/features/theory/sections";
import { musicEntries, readKey, type MusicEntry } from "./musicEntries";

/** One place the spotlight can open. `group` is the heading it shows under; `words` are extra terms it matches on. */
export interface SearchEntry {
  href: string;
  label: string;
  desc: string;
  icon: IconName;
  group: string;
  words?: string;
}

const PAGES: SearchEntry[] = [
  { href: "/", label: "Home", desc: "The attunr front page", icon: "layout-dashboard", group: "Pages" },
  ...THEORY_SECTIONS.map((s) => ({
    href: s.href,
    label: s.label,
    desc: s.desc,
    icon: s.icon,
    group: "Pages",
    ...(s.href === "/tuner" ? { words: "tune pitch" } : s.group === "singing" ? { words: "singing voice" } : {}),
  })),
  { href: "/teachers", label: "For teachers", desc: "attunr in your lessons", icon: "graduation-cap", group: "Pages", words: "teach lesson" },
  { href: "/creator", label: "Creator", desc: "Build your own exercises", icon: "pencil", group: "Pages" },
  { href: "/intro", label: "Quick tour", desc: "A short look around attunr, with sound", icon: "play", group: "Pages", words: "intro tutorial video help start shortcuts keys" },
  { href: "/faq", label: "FAQ", desc: "Answers to common questions", icon: "info", group: "Pages", words: "help questions microphone headphones refund" },
];

/** Every page, scale, arpeggio and course section, in that order: a tie goes to the earlier one. Built on first use: the course data is large. */
export function searchEntries(): SearchEntry[] {
  const course = ALL_SECTIONS.map(({ stage, section }) => ({
    href: sectionHref(stage.slug, section.slug),
    label: section.title,
    desc: `Course ${stage.label} · ${stage.title}`,
    icon: "book-open" as const,
    group: "Course",
  }));
  return [...PAGES, ...musicEntries(null), ...course];
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** A plural also finds the singular: "intervals" finds "Sing an interval". */
const singular = (w: string) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);

/** Whether each word is in `hay`. A single letter before the last word is a word of its own ("a minor"), not any "a". */
const hasAll = (hay: string, words: string[]) => words.every((w, i) => (w.length === 1 && i < words.length - 1 ? hay.split(/\W+/).includes(w) : hay.includes(w)));

const textOf = (e: SearchEntry) => norm(`${e.label} ${e.desc} ${e.words ?? ""}`);

/** Without the "scale" and the like around it, the query is exactly this entry's name. */
const KIND_WORDS = /\b(scale|mode|arpeggio|chord|triad|caged|shape|sing)s?\b/g;
const bare = (s: string) => s.replace(KIND_WORDS, "").replace(/\s+/g, " ").trim();

/** The scales, arpeggios, chords and shapes in the key the query names ("a minor", "Am7", "dorian in d"), with their scores. */
function keyedMatches(q: string): { e: SearchEntry; score: number }[] {
  const read = readKey(q);
  if (!read) return [];
  const words = read.rest.split(/\s+/).filter(Boolean).map(singular);
  const name = bare(read.rest);
  return musicEntries(read.pc).flatMap((e: MusicEntry) => {
    // a chord symbol offers that chord's own pages; a bare key, the major and minor ones
    if (read.chord ? e.chord !== read.chord : !name && e.chord !== "maj" && e.chord !== "min") return [];
    if (!hasAll(`${norm(e.name)} ${textOf(e)}`, words)) return [];
    if (read.chord || norm(e.name) === name) return [{ e, score: -1 }];
    if (!name) return [{ e, score: words.length ? 0 : 1 }];
    if (e.byName && !norm(e.name).includes(name)) return [];
    return [{ e, score: norm(e.name).startsWith(name) ? 0 : 1 }];
  });
}

/**
 * The entries matching `query`, best first: every word of the query must appear somewhere; a label that starts with the
 * query beats one with a word starting with it, which beats a match anywhere. A course section counts one step lower, so a
 * tool comes before a section that matches about as well. A query with a key in it also finds that key's scales, arpeggios,
 * chords and shapes. An empty query gives the pages.
 */
export function searchFor(entries: SearchEntry[], query: string, limit = 30): SearchEntry[] {
  const q = norm(query.trim()).replace(/\s+/g, " ");
  if (!q) return entries.filter((e) => e.group === "Pages");
  const words = q.split(" ").map(singular);
  const start = words.join(" ");
  const plain = entries.flatMap((e) => {
    if (!hasAll(textOf(e), words)) return [];
    const m = e as Partial<MusicEntry>;
    if (m.byName && !words.some((w) => norm(m.name!).includes(w))) return [];
    const label = norm(e.label);
    // a page's extra words count as its label does: "singing" finds every singing page
    const named = e.group === "Pages" ? `${label} ${norm(e.words ?? "")}` : label;
    const score = label.startsWith(start) ? 0 : named.split(/\W+/).some((w) => w.startsWith(words[0])) ? 1 : label.includes(words[0]) ? 2 : 3;
    return [{ e, score: score + (e.group === "Course" ? 1 : 0) }];
  });
  // the sort is stable, so a tie keeps the order of the lists
  return [...plain.filter((r) => r.e.group === "Pages"), ...keyedMatches(q), ...plain.filter((r) => r.e.group !== "Pages")]
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((r) => r.e);
}
