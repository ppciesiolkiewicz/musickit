"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { ArticleBlock } from "@/features/articles/model";
import { ArticleBody } from "@/features/articles/ui/ArticleView";
import { catalogue, type CatalogueEntry } from "@/features/plan/model/catalogue";
import { changeRuns } from "../model/changePreview";
import ExamplePreview from "../prompt/ExamplePreview";
import type { ChangeListing, DrawnPart, DrawnPreview } from "../server/changePreviews";
import marks from "./marks.module.css";
import { useChangeMarks } from "./useChangeMarks";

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

/** One side of a change, as an accordion: what the page says now, or what it will say. Its header stays in view while a long card scrolls, so it closes from anywhere. */
function Side({ label, tone, parts, entries, body, allNew }: { label: string; tone: "now" | "after"; parts: DrawnPart[]; entries: CatalogueEntry[]; body: RefObject<HTMLDivElement | null>; /** the page has nothing here today */ allNew?: boolean }) {
  if (!parts.length) return null;
  const pill = `rounded-md px-2 py-0.5 text-sm font-semibold uppercase tracking-wide ${tone === "now" ? "bg-rose-500/20 text-rose-200" : "bg-emerald-500/20 text-emerald-200"}`;
  return (
    <details open className={`group min-w-0 rounded-xl border ${tone === "now" ? "border-rose-500/30 bg-rose-500/5" : "border-emerald-500/30 bg-emerald-500/5"}`}>
      <summary className="sticky top-20 z-10 flex cursor-pointer list-none flex-wrap items-baseline gap-2 rounded-xl bg-slate-950/90 px-3 py-2 backdrop-blur group-open:rounded-b-none [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="inline-block w-3 text-slate-400 transition-transform group-open:rotate-90">▸</span>
        <span className={pill}>{label}</span>
        <span className="text-sm text-slate-400">{tone === "now" ? "What the page says today." : allNew ? "All of this is new." : "What it will say once the change is made."}</span>
      </summary>
      <div ref={body} className="flex min-w-0 flex-col gap-3 px-3 pt-1 pb-3">
        {parts.map((p, i) => <Part key={i} part={p} entries={entries} />)}
      </div>
    </details>
  );
}

/** A side that draws a tool needs the page's width; two text sides sit beside each other. */
const isWide = (parts: DrawnPart[]) => parts.some((p) => p.kind === "exercise" || p.kind === "article");

/** A table is a description, not the page's own text: it is marked by hand, never compared. */
const isCompared = (parts: DrawnPart[]) => parts.length > 0 && parts.every((p) => p.kind !== "rows" && p.kind !== "problem");

/** The two sides of a change, with what differs marked on both. */
function Sides({ now, after, entries }: { now: DrawnPart[]; after: DrawnPart[]; entries: CatalogueEntry[] }) {
  const nowRef = useRef<HTMLDivElement>(null);
  const afterRef = useRef<HTMLDivElement>(null);
  useChangeMarks(nowRef, afterRef, isCompared(now) && isCompared(after));
  return (
    <div className={`${marks.marks} grid items-start gap-3 ${isWide(now) || isWide(after) || !now.length || !after.length ? "" : "md:grid-cols-2"}`}>
      <Side label="Now" tone="now" parts={now} entries={entries} body={nowRef} />
      <Side label="After" tone="after" parts={after} entries={entries} body={afterRef} allNew={!now.length} />
    </div>
  );
}

/** The anchor of a change on the page: `#change-3`. */
const anchor = (i: number) => `change-${i + 1}`;

/** A change's name in the contents: where it is without the seed id in brackets, and its title when it isn't the title most changes share. */
function contentsLine(it: DrawnPreview["items"][number], commonTitle: string) {
  return { where: it.where.replace(/\s*\([^)]*\)\s*$/, ""), title: it.title === commonTitle ? "" : it.title };
}

/** The contents of a preview: every change by number, a box that narrows the list, and the sections after the changes. */
function Contents({ preview, current, onPick }: { preview: DrawnPreview; current: number; onPick?: () => void }) {
  const [query, setQuery] = useState("");
  const [hideApplied, setHideApplied] = useState(false);
  const commonTitle = useMemo(() => {
    const counts = new Map<string, number>();
    for (const it of preview.items) counts.set(it.title, (counts.get(it.title) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  }, [preview.items]);
  const q = query.trim().toLowerCase();
  const shown = preview.items
    .map((it, i) => ({ it, i, line: contentsLine(it, commonTitle) }))
    .filter(({ it }) => (!hideApplied || !it.applied) && (!q || `${it.where} ${it.title}`.toLowerCase().includes(q)));
  const after = [
    preview.rules.length > 0 && { id: "rules", label: "Rules that change" },
    preview.also.length > 0 && { id: "also", label: "Other places" },
    preview.questions.length > 0 && { id: "questions", label: "Read one way, could be wrong" },
  ].filter((x): x is { id: string; label: string } => !!x);
  const anyApplied = preview.items.some((it) => it.applied);
  // Keep the marked change in view in the list as the page scrolls.
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!list || !el) return;
    const top = el.offsetTop; // the list is the offset parent (relative)
    if (top < list.scrollTop || top + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top - list.clientHeight / 3;
  }, [current]);
  return (
    <nav aria-label="Changes" className="flex min-h-0 flex-col gap-2 text-sm">
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a change" aria-label="Find a change"
        className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none" />
      <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>{shown.length === preview.items.length ? `${preview.items.length} changes` : `${shown.length} of ${preview.items.length}`}</span>
        {anyApplied && (
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={hideApplied} onChange={(e) => setHideApplied(e.target.checked)} /> Hide applied
          </label>
        )}
      </p>
      <ol ref={listRef} className="relative -mx-1 flex min-h-0 flex-col overflow-y-auto">
        {shown.map(({ it, i, line }) => (
          <li key={i}>
            <a href={`#${anchor(i)}`} onClick={onPick} aria-current={i === current ? "location" : undefined}
              className={`flex gap-2 rounded px-1 py-1 leading-snug hover:bg-slate-800 ${i === current ? "bg-slate-800 text-slate-50" : "text-slate-300"}`}>
              <span className="w-7 shrink-0 text-right font-mono text-xs text-slate-500">{i + 1}</span>
              <span className="min-w-0">
                <span className="break-words">{line.where}</span>
                {line.title && <span className="block text-xs text-slate-400">{line.title}</span>}
              </span>
              {it.applied && <span className="ml-auto shrink-0 text-emerald-300" title="Applied">✓</span>}
            </a>
          </li>
        ))}
        {shown.length === 0 && <li className="px-1 py-1 text-slate-400">No change matches.</li>}
      </ol>
      {after.length > 0 && (
        <ul className="flex flex-col gap-0.5 border-t border-slate-800 pt-2">
          {after.map((a) => <li key={a.id}><a href={`#${a.id}`} onClick={onPick} className="block rounded px-1 py-1 text-sky-300 hover:bg-slate-800">{a.label}</a></li>)}
        </ul>
      )}
    </nav>
  );
}

/** The change nearest the top of the screen, for the contents to mark. */
function useCurrentChange(count: number) {
  const [current, setCurrent] = useState(-1);
  useEffect(() => {
    const seen = new Map<number, boolean>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) seen.set(Number(e.target.id.slice("change-".length)) - 1, e.isIntersecting);
      const first = [...seen].filter(([, on]) => on).map(([i]) => i).sort((a, b) => a - b)[0];
      if (first !== undefined) setCurrent(first);
    }, { rootMargin: "-80px 0px -60% 0px" });
    for (let i = 0; i < count; i++) {
      const el = document.getElementById(anchor(i));
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [count]);
  return current;
}

/** One set of changes: each as what the page says now and what it will say, then the rules, the other places and the open questions. */
export function ChangePreviewPage({ preview }: { preview: DrawnPreview }) {
  const entries = useMemo(() => catalogue(), []);
  const applied = preview.items.filter((it) => it.applied).length;
  const current = useCurrentChange(preview.items.length);
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8">
    <aside className="hidden lg:block">
      <div className="sticky top-20 flex max-h-[calc(100vh-6rem)] flex-col">
        <Contents preview={preview} current={current} />
      </div>
    </aside>
    <div className="flex min-w-0 flex-col gap-14 pb-24">
      <header className="flex flex-col gap-1.5">
        <p className={`${EYEBROW} text-amber-300`}>Preview · {applied === 0 ? "nothing is changed yet" : applied === preview.items.length ? "done: every change is applied" : `${applied} of ${preview.items.length} applied`} · {preview.date}</p>
        <h1 className="text-2xl font-semibold text-slate-100">{preview.title}</h1>
        {preview.summary && <p className="max-w-prose text-slate-400">{preview.summary}</p>}
        <p className="text-sm"><Link href={HOME} className="text-sky-300 underline-offset-2 hover:underline">All change previews</Link></p>
        <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="mt-3 rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2 lg:hidden">
          <summary className="cursor-pointer text-sm font-medium text-slate-200">Contents</summary>
          <div className="mt-2 flex max-h-[60vh] flex-col"><Contents preview={preview} current={current} onPick={() => setOpen(false)} /></div>
        </details>
        <p className="text-sm text-slate-400"><span className="rounded-sm bg-rose-500/30 px-1 text-rose-100">Red</span> goes, <span className="rounded-sm bg-emerald-500/30 px-1 text-emerald-100">green</span> is new. A diagram that changes has a coloured line round it.</p>
      </header>

      {preview.items.map((it, i) => (
        <section key={i} id={anchor(i)} className="flex scroll-mt-20 flex-col gap-3 border-t border-slate-800 pt-8">
          <p className={`${EYEBROW} text-sky-300`}>{it.where}</p>
          {it.link && <p className="text-sm"><Link href={it.link} target="_blank" rel="noopener" className="text-sky-300 underline-offset-2 hover:underline">Open it as it is now</Link></p>}
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold text-slate-100">
            {i + 1}. {it.title}
            {it.applied && <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 text-xs font-medium uppercase tracking-wider text-emerald-200">Applied</span>}
          </h2>
          <Sides now={it.now} after={it.after} entries={entries} />
          {it.note && <p className="max-w-prose text-sm text-slate-400">{it.note}</p>}
        </section>
      ))}

      {preview.rules.length > 0 && (
        <section id="rules" className="flex scroll-mt-20 flex-col gap-2.5">
          <h2 className="text-lg font-semibold text-slate-100">Rules that change</h2>
          <ul className="flex list-disc flex-col gap-3 pl-6">{preview.rules.map((r) => <li key={r}><ChangeText text={r} /></li>)}</ul>
        </section>
      )}

      {preview.also.length > 0 && (
        <section id="also" className="flex scroll-mt-20 flex-col gap-2.5">
          <h2 className="text-lg font-semibold text-slate-100">Other places the same fixes land</h2>
          <Part part={{ kind: "rows", rows: [["What", "Where", "Files"], ...preview.also.map((a) => [a.what, a.where, String(a.files)])] }} entries={entries} />
        </section>
      )}

      {preview.questions.length > 0 && (
        <section id="questions" className="flex scroll-mt-20 flex-col gap-3 rounded-xl border border-sky-500/40 bg-sky-500/5 px-5 py-4">
          <h2 className="text-lg font-semibold text-slate-100">Read one way, could be wrong</h2>
          <ul className="flex list-disc flex-col gap-3 pl-6 marker:text-sky-300">{preview.questions.map((q) => <li key={q}><ChangeText text={q} /></li>)}</ul>
        </section>
      )}
    </div>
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
