import type { MetadataRoute } from "next";
import { ARTICLES } from "@/features/articles";
import { articlePath } from "@/features/articles/model";
import { TOPIC_SLUGS, topicUpdated } from "@/features/articles/topics";
import { SITE_URL } from "@/lib/site";
import { OPEN_TOOLS } from "@/lib/publicPaths";
import { MODE_PAGES } from "@/features/theory/scales";
import { PENTATONICS } from "@/features/theory/pentatonics";
import { scaleHref } from "@/features/theory/keySlug";
import { ALL_SECTIONS, isIndexed, sectionHref } from "@/features/course/course";

/**
 * The day each page's words last changed, YYYY-MM-DD. Change it in the same commit as a real change to what the page says,
 * and not for anything else: a date that moves on every build tells search engines nothing, and they learn to ignore it.
 * An article's date is its own `updated`; /learn's is the newest of them, and a topic page's (/learn/guitar) the newest of its own.
 */
const CHANGED = {
  "/": "2026-11-26",
  "/schools": "2026-11-25",
  "/faq": "2026-11-26",
  "/terms": "2026-11-26",
  "/privacy": "2026-11-26",
  "/voice-care": "2026-11-26",
  "/about": "2026-11-26",
  "/kickstarter": "2026-11-27",
  "/online-looper": "2026-11-28",
  "/practice": "2026-12-16",
  "/theory/scales": "2026-11-27",
  "/theory/chords": "2026-11-27",
  "/theory/caged": "2026-11-27",
  "/tuner": "2026-11-27",
  "/theory/metronome-drone": "2026-11-27",
  /** the course's sections written as course blocks, which carry no date of their own (an article section has its `updated`) */
  course: "2026-11-28",
  /** every mode and pentatonic in every key, /theory/scales/<slug>/<key>: one date for them all, since they are drawn by the same code */
  scale: "2026-11-27",
} as const;

/** An open tool's date: its own in CHANGED, or the Practice page's for a tool added to OPEN_TOOLS without one. */
const toolDay = (t: string) => (CHANGED as Record<string, string>)[t] ?? CHANGED["/practice"];

const day = (d: string) => new Date(`${d}T00:00:00Z`);

/** The course's indexed sections with their day; a planned or not yet checked one isn't listed (and is noindex). */
const sections = ALL_SECTIONS.filter((r) => isIndexed(r.stage, r.section)).map((r) => ({ href: sectionHref(r.stage.slug, r.section.slug), day: r.section.article?.updated.slice(0, 10) ?? CHANGED.course }));

/** The pages a visitor can open without logging in: the site's pages, the articles, the open tools and every scale page. The rest of the app needs a login, so it isn't listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  const learn = ARTICLES.map((a) => a.updated).sort().at(-1) ?? CHANGED["/"];
  return [
    { url: `${SITE_URL}/`, lastModified: day(CHANGED["/"]), changeFrequency: "weekly", priority: 1.0 },
    { url: `${SITE_URL}/schools`, lastModified: day(CHANGED["/schools"]), changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/faq`, lastModified: day(CHANGED["/faq"]), changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/terms`, lastModified: day(CHANGED["/terms"]), changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/privacy`, lastModified: day(CHANGED["/privacy"]), changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/voice-care`, lastModified: day(CHANGED["/voice-care"]), changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/learn`, lastModified: day(learn), changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/about`, lastModified: day(CHANGED["/about"]), changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/kickstarter`, lastModified: day(CHANGED["/kickstarter"]), changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/online-looper`, lastModified: day(CHANGED["/online-looper"]), changeFrequency: "monthly", priority: 0.7 },
    ...TOPIC_SLUGS.map((t) => ({ url: `${SITE_URL}/learn/${t}`, lastModified: day(topicUpdated(t)), changeFrequency: "weekly" as const, priority: 0.7 })),
    ...ARTICLES.map((a) => ({ url: `${SITE_URL}${articlePath(a)}`, lastModified: day(a.updated), changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${SITE_URL}/course`, lastModified: day(sections.map((s) => s.day).sort().at(-1) ?? CHANGED.course), changeFrequency: "weekly", priority: 0.8 },
    ...sections.map((s) => ({ url: `${SITE_URL}${s.href}`, lastModified: day(s.day), changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: `${SITE_URL}/practice`, lastModified: day(CHANGED["/practice"]), changeFrequency: "monthly", priority: 0.7 },
    // /looper only redirects to the looper's own site now
    ...OPEN_TOOLS.filter((t) => t !== "/looper").map((t) => ({ url: `${SITE_URL}${t}`, lastModified: day(toolDay(t)), changeFrequency: "monthly" as const, priority: 0.8 })),
    ...[...MODE_PAGES, ...PENTATONICS].flatMap((m) =>
      Array.from({ length: 12 }, (_, pc) => ({ url: `${SITE_URL}${scaleHref(m.slug, pc)}`, lastModified: day(CHANGED.scale), changeFrequency: "yearly" as const, priority: 0.6 })),
    ),
  ];
}
