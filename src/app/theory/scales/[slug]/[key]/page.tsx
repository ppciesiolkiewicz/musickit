import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import PageShell from "@/components/PageShell";
import { SignUpCorner, SignUpEnd } from "@/features/explore";
import ScalePage from "@/components/chordKit/ScalePage";
import PentatonicPage from "@/components/chordKit/PentatonicPage";
import ScaleHeading from "@/components/chordKit/ScaleHeading";
import GuideLink from "@/features/articles/ui/GuideLink";
import { MODE_PAGES, findModePage } from "@/features/theory/scales";
import { FAMILIES, makeKeyContext } from "@/features/theory/theory";
import { PENTATONICS, findPentatonic, pentatonicContext, scaleTabTitle, scaleTitle } from "@/features/theory/pentatonics";
import { keySlug, parseKeySlug, scaleHref } from "@/features/theory/keySlug";

type Params = { slug: string; key: string };

/** The public article on a scale, linked over its page in every key (`GuideLink`). */
const GUIDES: Record<string, string> = {
  "major-ionian": "major-and-minor-scales-guitar",
  "natural-minor-aeolian": "major-and-minor-scales-guitar",
  "major-pentatonic": "major-and-minor-scales-guitar",
  "minor-pentatonic": "major-and-minor-scales-guitar",
};

/** Every mode and pentatonic in every key is its own page, so each one can be found by search: /theory/scales/dorian/f-sharp */
export function generateStaticParams(): Params[] {
  return [...MODE_PAGES, ...PENTATONICS].flatMap((m) => Array.from({ length: 12 }, (_, pc) => ({ slug: m.slug, key: keySlug(pc) })));
}

/** A search result shows about 160 characters: when the mood line is long, the closing sentence goes rather than being cut mid-word. */
const fit = (lead: string, close: string) => (`${lead} ${close}`.length <= 160 ? `${lead} ${close}` : lead);

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, key } = await params;
  const page = findModePage(slug);
  const pc = parseKeySlug(key);
  const pent = findPentatonic(slug);
  const name = pc === null ? null : scaleTitle(slug, pc);
  if (pc === null || !name) return {};
  let description: string;
  if (pent) {
    const p = pentatonicContext(pc, pent);
    description = fit(`Start here with the ${name} scale: ${p.names.join(" ")} (${p.formula.join(" ")}). ${pent.mood}`, "Then open its five positions on the neck.");
  } else {
    const ctx = makeKeyContext(pc, page!.familyIndex, page!.modeIndex);
    description = fit(`Start here with the ${name} scale: ${ctx.names.join(" ")}. ${FAMILIES[page!.familyIndex].info[page!.modeIndex].mood}`, "Then open its chords and the scale on the neck.");
  }
  return {
    title: scaleTabTitle(name),
    description,
    alternates: { canonical: scaleHref(slug, pc) },
  };
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { slug, key } = await params;
  const page = findModePage(slug);
  const pent = findPentatonic(slug);
  const pc = parseKeySlug(key);
  if ((!page && !pent) || pc === null) notFound();
  // other spellings (C-sharp, c#, 1) land on the one canonical address
  if (key !== keySlug(pc)) permanentRedirect(scaleHref(slug, pc));
  return (
    <PageShell action={<SignUpCorner />} end={<SignUpEnd />} active="/theory/scales" title={<ScaleHeading slug={slug} initialKey={pc} />} full devices>
      {GUIDES[slug] && <p className="mb-3 text-sm"><GuideLink slug={GUIDES[slug]} className="text-sky-300 hover:underline" /></p>}
      {page ? <ScalePage familyIndex={page.familyIndex} modeIndex={page.modeIndex} initialKey={pc} /> : <PentatonicPage slug={slug} initialKey={pc} />}
    </PageShell>
  );
}
