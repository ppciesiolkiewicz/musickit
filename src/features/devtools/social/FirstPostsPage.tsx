import { FIRST_POSTS, POSTS_NOTE, POSTS_RULES } from "./firstPosts";
import VideoLink from "./VideoLink";

const h3 = "text-sm font-semibold uppercase tracking-wider text-emerald-200";
const label = "text-xs font-medium uppercase tracking-wider text-slate-500";

/** /admin/content/posts: the first Instagram Reels, about the Ultimate Guitar extension, as starting points for the captions. */
export default function FirstPostsPage() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="text-lg font-semibold text-slate-100">First posts: the Ultimate Guitar extension</h2>
        <p className="max-w-3xl text-sm text-slate-400">{POSTS_NOTE} The reels they build on are in Social research → Instagram. Change them in social/firstPosts.ts.</p>
      </div>

      <section aria-label="Rules for every post" className="flex flex-col gap-2">
        <h3 className={h3}>Every post</h3>
        <ul className="max-w-3xl list-disc pl-5 text-sm text-slate-300">{POSTS_RULES.map((r) => <li key={r}>{r}</li>)}</ul>
      </section>

      {FIRST_POSTS.map((p) => (
        <section key={p.n} aria-label={`Post ${p.n}`} className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-950/40 p-4">
          <div>
            <p className="text-xs text-slate-500">Post {p.n} · Reel · {p.length} · Goal: {p.goal}</p>
            <h3 className="text-base font-semibold text-slate-100">{p.title}</h3>
            <p className="text-sm text-slate-400">Shows: {p.feature}. Keyword: <span className="font-mono text-slate-300">{p.keyword}</span></p>
          </div>

          <div className="flex flex-col gap-2">
            <p className={label}>Hooks</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {p.hooks.map((h, i) => (
                <div key={h.onScreen} className={`rounded-lg border p-3 text-sm ${i === p.pick ? "border-emerald-500/60 bg-emerald-500/5" : "border-slate-800"}`}>
                  <p className="mb-1 text-xs text-slate-500">{h.kind}{i === p.pick ? " · start with this" : ""}</p>
                  <p className="whitespace-pre-line font-medium text-slate-100">{h.onScreen}</p>
                  {h.spoken && <p className="mt-1 text-slate-400">Said: “{h.spoken}”</p>}
                </div>
              ))}
            </div>
            <p className="max-w-3xl text-sm text-slate-400">{p.why}</p>
          </div>

          <div className="flex flex-col gap-2">
            <p className={label}>Shots (works with the sound off)</p>
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full min-w-160 text-left text-sm">
                <thead className="bg-slate-900/80 text-xs text-slate-400">
                  <tr><th className="px-3 py-2 font-medium">Time</th><th className="px-3 py-2 font-medium">Shot</th><th className="px-3 py-2 font-medium">On screen</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {p.beats.map((b) => (
                    <tr key={b.time} className="align-top">
                      <td className="px-3 py-2 font-mono text-slate-400">{b.time}</td>
                      <td className="px-3 py-2 text-slate-300">{b.shot}</td>
                      <td className="px-3 py-2 text-slate-100">{b.onScreen}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-slate-400"><span className="text-slate-300">Sends:</span> {p.sends}</p>
            <p className="text-sm text-slate-400"><span className="text-slate-300">Cover:</span> {p.cover}</p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-2">
              <p className={label}>Caption draft</p>
              <pre className="whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-900/60 p-3 font-sans text-sm text-slate-200">{p.caption}</pre>
            </div>
            <div className="flex flex-col gap-2">
              <p className={label}>Still to decide</p>
              <ul className="list-disc pl-5 text-sm text-slate-300">{p.captionAngles.map((a) => <li key={a}>{a}</li>)}</ul>
              <p className={`${label} mt-2`}>Builds on</p>
              <ul className="text-sm">
                {p.buildsOn.map((b) => <li key={b.url}><VideoLink href={b.url} className="text-sky-300 hover:underline">{b.label} ↗</VideoLink></li>)}
              </ul>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
