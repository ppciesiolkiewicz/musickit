import Link from "next/link";
import PhoneFold from "@/components/theory/PhoneFold";

const link = "text-sky-300 hover:underline";

/**
 * "Before you start" on the triads page, in the articles' voice: the three course sections the page leans on,
 * each with the one idea it brings.
 */
export default function TriadsBefore() {
  return (
    <section data-tour="triads-before" className="mb-4 metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-4 max-sm:px-3 max-sm:py-3">
      <PhoneFold title="Before you start">
      <h2 className="mb-2 text-base font-medium text-slate-100 max-sm:hidden">Before you start</h2>
      <div className="max-w-3xl space-y-2 text-sm text-slate-300">
        <p>This page shows one chord in many small shapes, all over the neck. It reads much more easily once three ideas are in your hands, and each one has its own section in the course.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><Link href="/course/2/what-is-a-chord" className={link}>What a chord is</Link>: a root with a 3rd and a 5th stacked on it. A triad is just those three notes, one on each of three strings.</li>
          <li><Link href="/course/5/triads" className={link}>Triads</Link>: the C, D, G, Em and Am chords as small shapes on the top three strings, and changes where only one finger moves.</li>
          <li><Link href="/course/5/one-four-five" className={link}>1 → 4 → 5 → 1</Link>: the 1st, 4th and 5th chords of a key, the three most songs use.</li>
        </ul>
        <p>Here, every shape is still those three notes. Only which note sits lowest changes, and which three strings you play it on.</p>
      </div>
      </PhoneFold>
    </section>
  );
}
