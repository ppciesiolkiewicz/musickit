"use client";

import Link from "next/link";
import { Fragment, useMemo } from "react";
import type { ArticleBlock } from "@/features/articles/model";
import { ArticleBody } from "@/features/articles/ui/ArticleView";
import { catalogue, type CatalogueEntry } from "@/features/plan/model/catalogue";
import { changeRuns } from "../model/changePreview";
import ExamplePreview from "../prompt/ExamplePreview";
import type { ChangeListing, DrawnPart, DrawnPreview } from "../server/changePreviews";

const EYEBROW = "font-mono text-[11px] font-medium uppercase tracking-wider";
const HOME = "/admin/content/changes";

/** A text part: a paragraph per line, with the words that go struck through and the new ones marked. */
function ChangeText({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-2 text-slate-200">
      {text.split("\n").filter((l) => l.trim()).map((line, i) => (
        <p key={i}>
          {changeRuns(line).map((r, j) =>
            r.mark === "gone" ? <del key={j} className="text-rose-300 decoration-rose-400/70">{r.text}</del>
            : r.mark === "new" ? <ins key={j} className="rounded-sm bg-emerald-500/15 px-0.5 text-emerald-200 no-underline">{r.text}</ins>
            : r.mark === "bold" ? <strong key={j} className="font-semibold text-slate-50">{r.text}</strong>
            : <Fragment key={j}>{r.text}</Fragment>,
          )}
        </p>
      ))}
    </div>
  );
}

function Part({ part, entries }: { part: DrawnPart; entries: CatalogueEntry[] }) {
  switch (part.kind) {
    case "text":
      return <ChangeText text={part.text} />;
    case "exercise":
      return <ExamplePreview json={part.json} entries={entries} />;
    case "article":
      return <ArticleBody article={{ blocks: part.blocks as ArticleBlock[] }} />;
    case "rows":
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr>{part.rows[0].map((h) => <th key={h} className={`${EYEBROW} border-b border-slate-700 px-2 py-1.5 text-slate-400`}>{h}</th>)}</tr></thead>
            <tbody>{part.rows.slice(1).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="border-b border-slate-800 px-2 py-1.5 align-top text-slate-200"><ChangeText text={c} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    case "problem":
      return <p role="alert" className="text-sm text-rose-300">{part.text}</p>;
  }
}

/** One side of a change: what the page says now, or what it will say. A side with a card also has its label down the left, which stays in view while the card scrolls. */
function Side({ label, tone, parts, entries, wide }: { label: string; tone: "now" | "after"; parts: DrawnPart[]; entries: CatalogueEntry[]; wide: boolean }) {
  if (!parts.length) return null;
  const pill = `rounded-md px-2 py-0.5 text-sm font-semibold uppercase tracking-wide ${tone === "now" ? "bg-rose-500/20 text-rose-200" : "bg-emerald-500/20 text-emerald-200"}`;
  return (
    <div className={`min-w-0 rounded-xl border p-3 ${tone === "now" ? "border-rose-500/30 bg-rose-500/5" : "border-emerald-500/30 bg-emerald-500/5"} ${wide ? "md:grid md:grid-cols-[5rem_minmax(0,1fr)] md:gap-3" : ""}`}>
      {wide && <div aria-hidden className="hidden md:block"><span className={`sticky top-20 inline-block ${pill}`}>{label}</span></div>}
      <div className="flex min-w-0 flex-col gap-3">
        <p className="flex flex-wrap items-baseline gap-2">
          <span className={`${pill} ${wide ? "md:hidden" : ""}`}>{label}</span>
          <span className="text-sm text-slate-400">{tone === "now" ? "What the page says today." : "What it will say once the change is made."}</span>
        </p>
        {parts.map((p, i) => <Part key={i} part={p} entries={entries} />)}
      </div>
    </div>
  );
}

/** A side that draws a tool needs the page's width; two text sides sit beside each other. */
const isWide = (parts: DrawnPart[]) => parts.some((p) => p.kind === "exercise" || p.kind === "article");

/** One set of changes: each as what the page says now and what it will say, then the rules, the other places and the open questions. */
export function ChangePreviewPage({ preview }: { preview: DrawnPreview }) {
  const entries = useMemo(() => catalogue(), []);
  const applied = preview.items.filter((it) => it.applied).length;
  return (
    <div className="flex flex-col gap-14 pb-24">
      <header className="flex flex-col gap-1.5">
        <p className={`${EYEBROW} text-amber-300`}>Preview · {applied === 0 ? "nothing is changed yet" : applied === preview.items.length ? "done: every change is applied" : `${applied} of ${preview.items.length} applied`} · {preview.date}</p>
        <h1 className="text-2xl font-semibold text-slate-100">{preview.title}</h1>
        {preview.summary && <p className="max-w-prose text-slate-400">{preview.summary}</p>}
        <p className="text-sm"><Link href={HOME} className="text-sky-300 underline-offset-2 hover:underline">All change previews</Link></p>
      </header>

      {preview.items.map((it, i) => (
        <section key={i} className="flex flex-col gap-3 border-t border-slate-800 pt-8">
          <p className={`${EYEBROW} text-sky-300`}>{it.where}</p>
          {it.link && <p className="text-sm"><Link href={it.link} target="_blank" rel="noopener" className="text-sky-300 underline-offset-2 hover:underline">Open it as it is now</Link></p>}
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold text-slate-100">
            {i + 1}. {it.title}
            {it.applied && <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 text-xs font-medium uppercase tracking-wider text-emerald-200">Applied</span>}
          </h2>
          <div className={`grid gap-3 ${isWide(it.now) || isWide(it.after) || !it.now.length || !it.after.length ? "" : "md:grid-cols-2"}`}>
            <Side label="Now" tone="now" parts={it.now} entries={entries} wide={isWide(it.now) || isWide(it.after)} />
            <Side label="After" tone="after" parts={it.after} entries={entries} wide={isWide(it.now) || isWide(it.after)} />
          </div>
          {it.note && <p className="max-w-prose text-sm text-slate-400">{it.note}</p>}
        </section>
      ))}

      {preview.rules.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-lg font-semibold text-slate-100">Rules that change</h2>
          <ul className="flex list-disc flex-col gap-3 pl-6">{preview.rules.map((r) => <li key={r}><ChangeText text={r} /></li>)}</ul>
        </section>
      )}

      {preview.also.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h2 className="text-lg font-semibold text-slate-100">Other places the same fixes land</h2>
          <Part part={{ kind: "rows", rows: [["What", "Where", "Files"], ...preview.also.map((a) => [a.what, a.where, String(a.files)])] }} entries={entries} />
        </section>
      )}

      {preview.questions.length > 0 && (
        <section className="flex flex-col gap-3 rounded-xl border border-sky-500/40 bg-sky-500/5 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-100">Read one way, could be wrong</h2>
          <ul className="flex list-disc flex-col gap-3 pl-6 marker:text-sky-300">{preview.questions.map((q) => <li key={q}><ChangeText text={q} /></li>)}</ul>
        </section>
      )}
    </div>
  );
}

/** The previews on this machine, newest first. */
export function ChangeList({ previews, missing }: { previews: ChangeListing[]; /** the name the address asked for, when no file has it */ missing?: string }) {
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-xl font-semibold text-slate-100">Change previews</h1>
        <p className="max-w-prose text-sm text-slate-400">What a set of content changes will look like, before any file is changed. An agent writes each one to tmp/changes on this machine.</p>
      </header>
      {missing && <p role="alert" className="text-sm text-amber-300">No preview is called {missing}.</p>}
      {previews.length === 0 ? (
        <p className="text-sm text-slate-400">No change previews yet. Ask an agent to show what a change will look like before it makes it.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {previews.map((p) => (
            <li key={p.name} className="rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-3">
              <Link href={`${HOME}?set=${p.name}`} className="font-medium text-sky-200 underline-offset-2 hover:underline">{p.title}</Link>
              {p.error
                ? <p role="alert" className="text-sm text-rose-300">This file doesn&apos;t read: {p.error}</p>
                : <p className="text-sm text-slate-400">{p.date} · {p.changes === 1 ? "1 change" : `${p.changes} changes`} · {p.applied === 0 ? "nothing applied yet" : p.applied === p.changes ? "done" : `${p.applied} applied`}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
