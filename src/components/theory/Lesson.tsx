import Link from "next/link";
import { findSection, sectionHref } from "@/features/course/course";
import GuideLink from "@/features/articles/ui/GuideLink";
import PhoneFold from "./PhoneFold";

/**
 * A small "why this matters / try this" card (`tryThis` may be left out) at the top of an explorer, linked to the course section that uses it ("stage/section")
 * and, with `guide`, to the public article on the same thing (`/learn/<guide>`), which a visitor can read without logging in.
 * A phone folds it under "Why it matters" (`PhoneFold`), so the tool comes sooner.
 */
export default function Lesson({ why, tryThis, course, guide }: { why: string; tryThis?: string; course: string; guide?: string }) {
  const [stage, section] = course.split("/");
  const r = findSection(stage, section);
  return (
    <aside data-tour="lesson" className={`mb-4 grid gap-3 metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-3 text-sm ${tryThis ? "sm:grid-cols-[1fr_1fr_auto]" : "sm:grid-cols-[1fr_auto]"}`}>
      <PhoneFold title="Why it matters">
      <div>
        <div className="text-xs uppercase tracking-wider text-slate-500 max-sm:hidden">Why it matters</div>
        <p className="text-slate-300">{why}</p>
      </div>
      {tryThis && (
        <div>
          <div className="text-xs uppercase tracking-wider text-slate-500">Try this</div>
          <p className="text-slate-300">{tryThis}</p>
        </div>
      )}
      {(r || guide) && (
        <div className="flex flex-col gap-1 self-start text-xs pointer-coarse:gap-3 pointer-coarse:py-1.5 pointer-coarse:text-sm">
          {r && <Link href={sectionHref(stage, section)} className="whitespace-nowrap text-sky-300 hover:underline">In the course: {r.section.title} →</Link>}
          {guide && <GuideLink slug={guide} className="text-sky-300 hover:underline" />}
        </div>
      )}
      </PhoneFold>
    </aside>
  );
}
