import Link from "next/link";
import { BEFORE_POSTING, MAIN_CAPTION, MAIN_HOOKS, MAIN_IDEA, MAIN_SHOTS, SONG_IDEAS } from "./myIdeas";

const h3 = "text-sm font-semibold uppercase tracking-wider text-emerald-200";
const box = "overflow-x-auto rounded-lg border border-slate-800";
const head = "bg-slate-900/80 text-xs text-slate-400";
const cell = "px-3 py-2";

/** /admin/content/social/ideas: the founder's own content ideas, the main one and the same message song by song. */
export default function MyIdeasPage() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="text-lg font-semibold text-slate-100">My content ideas</h2>
        <p className="max-w-3xl text-sm text-slate-400">
          One message, about what the Ultimate Guitar extension does. Change it in social/myIdeas.ts. See also{" "}
          <Link href="/admin/content/social" className="text-sky-300 hover:underline">Social research</Link> and{" "}
          <Link href="/admin/content/posts" className="text-sky-300 hover:underline">First posts</Link>.
        </p>
      </div>

      <section aria-label="Main idea" className="flex flex-col gap-3">
        <h3 className={h3}>Main idea</h3>
        <p className="max-w-3xl border-l-2 border-emerald-500/50 pl-4 text-lg text-slate-100">{MAIN_IDEA}</p>
        <ul className="max-w-3xl space-y-2 text-sm">
          {MAIN_HOOKS.map((h) => (
            <li key={h.onScreen}>
              <span className="text-slate-500">{h.kind}: </span>
              <span className="text-slate-200">{h.onScreen}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Shots" className="flex flex-col gap-2">
        <h3 className={h3}>Shots, 15–18 s, works with the sound off</h3>
        <div className={box}>
          <table className="w-full min-w-160 text-left text-sm">
            <thead className={head}>
              <tr><th className={`${cell} font-medium`}>Time</th><th className={`${cell} font-medium`}>Shot</th><th className={`${cell} font-medium`}>On screen</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {MAIN_SHOTS.map((s) => (
                <tr key={s.time} className="align-top">
                  <td className={`${cell} font-mono text-slate-400`}>{s.time}</td>
                  <td className={`${cell} text-slate-300`}>{s.shot}</td>
                  <td className={`${cell} text-slate-100`}>{s.onScreen}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="Caption" className="flex flex-col gap-2">
        <h3 className={h3}>Caption</h3>
        <pre className="max-w-3xl whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-900/60 p-3 font-sans text-sm text-slate-200">{MAIN_CAPTION}</pre>
      </section>

      <section aria-label="Song by song" className="flex flex-col gap-2">
        <h3 className={h3}>Then song by song</h3>
        <div className={box}>
          <table className="w-full min-w-160 text-left text-sm">
            <thead className={head}>
              <tr><th className={`${cell} font-medium`}>Song</th><th className={`${cell} font-medium`}>Hook</th><th className={`${cell} font-medium`}>What to show</th><th className={`${cell} font-medium`}>When</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {SONG_IDEAS.map((s) => (
                <tr key={s.song} className="align-top">
                  <td className={`${cell} font-medium text-slate-100`}>{s.song}</td>
                  <td className={`${cell} text-slate-100`}>{s.hook}</td>
                  <td className={`${cell} text-slate-300`}>{s.show}</td>
                  <td className={`${cell} text-slate-400`}>{s.when}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="Before posting" className="flex flex-col gap-2">
        <h3 className={h3}>Before posting</h3>
        <ul className="max-w-3xl list-disc pl-5 text-sm text-slate-300">{BEFORE_POSTING.map((b) => <li key={b}>{b}</li>)}</ul>
      </section>
    </div>
  );
}
