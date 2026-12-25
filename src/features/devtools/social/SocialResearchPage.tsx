import Link from "next/link";
import {
  CAVEATS,
  COMPETITORS,
  COMPETITORS_READ,
  CONTENT_IDEAS,
  FORMAT_CAVEATS,
  FORMAT_PICKS,
  FORMATS_CHECKED,
  FORMATS_INTRO,
  GAPS,
  IG_ACCOUNTS,
  IG_CAVEATS,
  IG_CHECKED,
  IG_NOT_FOUND,
  IG_PATTERNS,
  IG_READ,
  IG_SEARCHES,
  OPPORTUNITY,
  OWN_CHANNELS,
  PATTERNS,
  PATTERNS_NOTE,
  QUICK_WINS,
  SOCIAL_CHECKED,
  SOCIAL_STATS,
  THREAT,
  THREATS,
  VIDEO_FORMATS,
  VIRAL_GROUPS,
  WEBSITE_NOTES,
  type VideoFormat,
  type ViralGroup,
} from "./socialResearch";
import VideoLink from "./VideoLink";

const h3 = "text-sm font-semibold uppercase tracking-wider text-emerald-200";
const tableBox = "overflow-x-auto rounded-lg border border-slate-800";
const th = "px-3 py-2 font-medium";
const td = "px-3 py-2";
const num = "px-3 py-2 text-right font-mono tabular-nums text-slate-100";
const fmt = (n?: number) => (n === undefined ? "—" : n.toLocaleString("en-US"));

/** /admin/content/social: what goes viral in guitar and voice practice on TikTok, Instagram and YouTube, and where attunr fits. */
export default function SocialResearchPage() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h2 className="text-lg font-semibold text-slate-100">Social research</h2>
        <p className="max-w-3xl text-sm text-slate-400">
          What goes viral in guitar and voice practice on TikTok, Instagram and YouTube, how the learning apps fare there, and what attunr could post.
          Read on {SOCIAL_CHECKED} from ScrapeCreators (TikTok search and profiles, Instagram reels, YouTube search). Public counts only. Change it in
          social/socialResearch.ts.
        </p>
        <p className="mt-2 text-sm">
          <Link href="/admin/content/social/ideas" className="text-sky-300 hover:underline">My content ideas →</Link>
        </p>
      </div>

      <section aria-label="Summary" className="flex flex-col gap-3">
        <h3 className={h3}>Summary</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {SOCIAL_STATS.map((s) => (
            <div key={s.label} className="rounded-lg border border-slate-800 bg-slate-950/40 p-4">
              <p className="text-2xl font-semibold text-emerald-200">{s.value}</p>
              <p className="mt-1 text-sm text-slate-400">{s.label}</p>
            </div>
          ))}
        </div>
        <div className="max-w-3xl space-y-2 border-l-2 border-emerald-500/50 pl-4 text-sm text-slate-300">
          <p><span className="font-medium text-slate-100">Biggest opportunity.</span> {OPPORTUNITY}</p>
          <p><span className="font-medium text-slate-100">Biggest threat.</span> {THREAT}</p>
        </div>
      </section>

      <section aria-label="attunr's channels" className="flex flex-col gap-2">
        <h3 className={h3}>attunr&apos;s channels</h3>
        <div className={tableBox}>
          <table className="w-full min-w-160 text-left text-sm">
            <thead className="bg-slate-900/80 text-xs text-slate-400">
              <tr><th className={th}>Platform</th><th className={th}>Found</th><th className={th}>Note</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {OWN_CHANNELS.map((c) => (
                <tr key={c.platform} className="align-top">
                  <td className={`${td} font-medium text-slate-100`}>{c.platform}</td>
                  <td className={`${td} text-slate-300`}>{c.found}</td>
                  <td className={`${td} text-slate-400`}>{c.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {VIRAL_GROUPS.map((g) => <ViralTable key={g.title} group={g} />)}

      <section aria-label="Patterns" className="flex flex-col gap-2">
        <h3 className={h3}>What the breakouts share</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {PATTERNS.map((p, i) => (
            <div key={p.title} className="rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-sm">
              <p className="mb-1 font-medium text-slate-100">{i + 1}. {p.title}</p>
              <p className="text-slate-300">{p.body}</p>
            </div>
          ))}
        </div>
        <p className="max-w-3xl text-sm text-slate-400">{PATTERNS_NOTE}</p>
      </section>

      <section aria-label="Competitors" className="flex flex-col gap-2">
        <h3 className={h3}>Learning apps and creator-teachers</h3>
        <div className={tableBox}>
          <table className="w-full min-w-4xl text-left text-sm">
            <thead className="bg-slate-900/80 text-xs text-slate-400">
              <tr>
                <th className={th}>Who</th><th className={th}>Kind</th><th className={`${th} text-right`}>TikTok followers</th>
                <th className={`${th} text-right`}>Median plays</th><th className={th}>What they post</th><th className={`${th} text-right`}>Best recent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {COMPETITORS.map((c) => (
                <tr key={c.name} className={`align-top ${c.name === "attunr" ? "bg-emerald-500/5" : ""}`}>
                  <td className={`${td} font-medium text-slate-100`}>{c.name}</td>
                  <td className={`${td} text-slate-400`}>{c.kind}</td>
                  <td className={num}>{c.tiktokFollowers}</td>
                  <td className={num}>{c.median}</td>
                  <td className={`${td} text-slate-300`}>{c.engine}</td>
                  <td className={num}>{c.best}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500">Median plays: each account&apos;s last 10 TikTok videos; IG is the last 12 Instagram reels.</p>
        <p className="max-w-3xl text-sm text-slate-300">{COMPETITORS_READ}</p>
      </section>

      <section aria-label="Instagram" className="flex flex-col gap-4 rounded-xl border border-pink-500/20 bg-pink-500/[0.03] p-4">
        <div>
          <h3 className={h3}>Instagram: competitors and reels</h3>
          <p className="max-w-3xl text-sm text-slate-400">Read on {IG_CHECKED} from ScrapeCreators (each account&apos;s last 12 reels, Instagram reel search). Aimed at the Ultimate Guitar extension: keys, capo, chord numbers, tabs.</p>
        </div>
        <div className={tableBox}>
          <table className="w-full min-w-4xl text-left text-sm">
            <thead className="bg-slate-900/80 text-xs text-slate-400">
              <tr>
                <th className={th}>Account</th><th className={th}>Kind</th><th className={`${th} text-right`}>Median plays</th>
                <th className={th}>Best of the last 12</th><th className={`${th} text-right`}>Plays</th><th className={th}>What they post</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {IG_ACCOUNTS.map((a) => (
                <tr key={a.handle} className="align-top">
                  <td className={td}><a href={`https://www.instagram.com/${a.handle}/`} target="_blank" rel="noreferrer" className="text-sky-300 hover:underline">@{a.handle} ↗</a></td>
                  <td className={`${td} text-slate-400`}>{a.kind}</td>
                  <td className={num}>{fmt(a.median)}</td>
                  <td className={td}><VideoLink href={a.best.url} className="text-slate-300 hover:underline">{a.best.what} ↗</VideoLink></td>
                  <td className={num}>{fmt(a.best.plays)}</td>
                  <td className={`${td} text-slate-300`}>{a.engine}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500">{IG_NOT_FOUND}</p>
        {IG_SEARCHES.map((g) => <ViralTable key={g.title} group={g} />)}
        <div className="grid gap-3 sm:grid-cols-2">
          {IG_PATTERNS.map((p, i) => (
            <div key={p.title} className="rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-sm">
              <p className="mb-1 font-medium text-slate-100">{i + 1}. {p.title}</p>
              <p className="text-slate-300">{p.body}</p>
            </div>
          ))}
        </div>
        <p className="max-w-3xl border-l-2 border-pink-400/50 pl-4 text-sm text-slate-300">{IG_READ}</p>
        <ul className="max-w-3xl list-disc pl-5 text-xs text-slate-500">{IG_CAVEATS.map((c) => <li key={c}>{c}</li>)}</ul>
      </section>

      <section aria-label="Video formats to borrow" className="flex flex-col gap-4 rounded-xl border border-sky-500/20 bg-sky-500/[0.03] p-4">
        <div>
          <h3 className={h3}>Video formats to borrow</h3>
          <p className="max-w-3xl text-sm text-slate-400">YouTube views read with yt-dlp on {FORMATS_CHECKED}. {FORMATS_INTRO}</p>
        </div>
        {VIDEO_FORMATS.map((f) => <FormatCard key={f.name} format={f} />)}
        <p className="max-w-3xl border-l-2 border-sky-400/50 pl-4 text-sm text-slate-300">{FORMAT_PICKS}</p>
        <ul className="max-w-3xl list-disc pl-5 text-xs text-slate-500">{FORMAT_CAVEATS.map((c) => <li key={c}>{c}</li>)}</ul>
      </section>

      <section aria-label="Gaps" className="flex flex-col gap-2">
        <h3 className={h3}>Gaps</h3>
        <div className={tableBox}>
          <table className="w-full min-w-4xl text-left text-sm">
            <thead className="bg-slate-900/80 text-xs text-slate-400">
              <tr><th className={th}>Format</th><th className={th}>Who has it</th><th className={th}>attunr</th><th className={th}>Gap</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {GAPS.map((g) => (
                <tr key={g.theme} className="align-top">
                  <td className={`${td} font-medium text-slate-100`}>{g.theme}</td>
                  <td className={`${td} text-slate-400`}>{g.others}</td>
                  <td className={`${td} text-slate-300`}>{g.attunr}</td>
                  <td className={`${td} text-emerald-200`}>{g.verdict}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-slate-400">Threats:</p>
        <ul className="max-w-3xl list-disc pl-5 text-sm text-slate-400">{THREATS.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>

      <section aria-label="Ideas" className="flex flex-col gap-2">
        <h3 className={h3}>Video ideas</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {CONTENT_IDEAS.map((idea) => (
            <div key={idea.title} className="rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-sm">
              <p className="mb-1 font-medium text-slate-100">{idea.title}</p>
              <p className="text-slate-300">{idea.what}</p>
              <p className="mt-2 text-xs text-slate-500">Builds on: {idea.buildsOn}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-sm text-slate-400">This week:</p>
        <ul className="max-w-3xl list-disc pl-5 text-sm text-slate-300">{QUICK_WINS.map((q) => <li key={q}>{q}</li>)}</ul>
      </section>

      <section aria-label="For the website" className="flex flex-col gap-2">
        <h3 className={h3}>For the website</h3>
        <ul className="max-w-3xl list-disc pl-5 text-sm text-slate-300">{WEBSITE_NOTES.map((w) => <li key={w}>{w}</li>)}</ul>
      </section>

      <section aria-label="Caveats" className="flex flex-col gap-2">
        <h3 className={h3}>Caveats</h3>
        <ul className="max-w-3xl list-disc pl-5 text-sm text-slate-400">{CAVEATS.map((c) => <li key={c}>{c}</li>)}</ul>
      </section>
    </div>
  );
}

/** One viral table: the top videos of a set of searches, with their views drawn as bars. */
function ViralTable({ group: g }: { group: ViralGroup }) {
  const max = Math.max(...g.videos.map((v) => v.views));
  const youtube = g.videos.some((v) => v.length);
  return (
    <section aria-label={g.title} className="flex flex-col gap-2">
      <h3 className={h3}>{g.title}</h3>
      <p className="text-xs text-slate-500">{g.source}</p>
      <div className={tableBox}>
        <table className="w-full min-w-4xl text-left text-sm">
          <thead className="bg-slate-900/80 text-xs text-slate-400">
            <tr>
              <th className={th}>{youtube ? "Channel" : "Account"}</th>
              <th className={th}>Hook</th>
              <th className={`${th} text-right`}>Views</th>
              <th className={`${th} w-1/6`} aria-label="Views, drawn" />
              {youtube ? <th className={th}>Length</th> : <><th className={`${th} text-right`}>Likes</th><th className={`${th} text-right`}>Saves</th></>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {g.videos.map((v) => (
              <tr key={v.url} className="align-top">
                <td className={td}><VideoLink href={v.url} className="text-sky-300 hover:underline">{v.who} ↗</VideoLink></td>
                <td className={`${td} text-slate-300`}>{v.hook}</td>
                <td className={num}>{fmt(v.views)}</td>
                <td className={`${td} pt-3.5`}><div className="h-2 rounded bg-emerald-400/70" style={{ width: `${Math.max(2, (v.views / max) * 100)}%` }} /></td>
                {youtube ? <td className={`${td} text-slate-400`}>{v.length}</td> : <><td className={num}>{fmt(v.likes)}</td><td className={num}>{fmt(v.saves)}</td></>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {g.note && <p className="text-xs text-slate-500">{g.note}</p>}
    </section>
  );
}

const fitColour: Record<VideoFormat["fit"], string> = {
  "Best pick": "bg-emerald-500/15 text-emerald-200",
  Good: "bg-sky-500/15 text-sky-200",
  Low: "bg-slate-700/40 text-slate-400",
};

/** One video format: its biggest examples, with views drawn as bars, and the attunr version with its hook. */
function FormatCard({ format: f }: { format: VideoFormat }) {
  const max = Math.max(...f.examples.map((e) => e.views));
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium text-slate-100">{f.name}</p>
        <span className={`rounded px-2 py-0.5 text-xs ${fitColour[f.fit]}`}>{f.fit}</span>
      </div>
      <p className="max-w-3xl text-slate-400">{f.how}</p>
      <div className={tableBox}>
        <table className="w-full min-w-160 text-left text-sm">
          <thead className="bg-slate-900/80 text-xs text-slate-400">
            <tr><th className={th}>Video</th><th className={`${th} text-right`}>Views</th><th className={`${th} w-1/6`} aria-label="Views, drawn" /><th className={th}>Length</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {f.examples.map((e) => (
              <tr key={e.url} className="align-top">
                <td className={td}><VideoLink href={e.url} className="text-sky-300 hover:underline">{e.what} ↗</VideoLink></td>
                <td className={num}>{fmt(e.views)}</td>
                <td className={`${td} pt-3.5`}><div className="h-2 rounded bg-sky-400/70" style={{ width: `${Math.max(2, (e.views / max) * 100)}%` }} /></td>
                <td className={`${td} text-slate-400`}>{e.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="grid max-w-4xl gap-x-4 gap-y-1 sm:grid-cols-[8rem_1fr]">
        <dt className="text-slate-500">attunr version</dt><dd className="text-slate-300">{f.attunr}</dd>
        <dt className="text-slate-500">Hook (first frame)</dt><dd className="font-mono text-slate-100">{f.hook}</dd>
        <dt className="text-slate-500">Sends</dt><dd className="text-slate-300">{f.sends}</dd>
        <dt className="text-slate-500">Job</dt><dd className="text-slate-300">{f.job}</dd>
      </dl>
    </div>
  );
}
