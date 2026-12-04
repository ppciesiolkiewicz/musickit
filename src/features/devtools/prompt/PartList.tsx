"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useHash } from "./storage";
import { Badge, Button } from "@/components/ui";
import type { CatalogueEntry } from "@/features/plan/model/catalogue";
import type { PromptPart, PromptPartKind } from "@/features/plan/model/prompt";
import { offeredInterface } from "@/features/plan/model/tools";
import { DebugList } from "@/features/plan/ui/PromptAndPaste";
import type { Overrides } from "../model/history";
import { chunkAnchor, compactChars, hashPartId, partAnchor, partChunks, promptOutline, type OutlinePart, type OutlineSection } from "../model/outline";
import PrettyText from "./PrettyText";

const KIND: Record<PromptPartKind, string> = {
  intro: "text-slate-300",
  student: "text-emerald-300",
  week: "text-emerald-300",
  progress: "text-emerald-300",
  history: "text-emerald-300",
  course: "text-emerald-300",
  rules: "text-amber-300",
  interface: "text-sky-300",
  links: "text-sky-300",
  format: "text-violet-300",
  library: "text-rose-300",
};

const percent = (share: number) => (share > 0 && share < 0.01 ? "<1%" : `${Math.round(share * 100)}%`);

/** What the AI is offered, for the interface parts: the same lists as the plan's debug view. */
function Offered({ part, entries }: { part: PromptPart; entries: CatalogueEntry[] }) {
  const o = offeredInterface(entries);
  if (part.id === "tools") return <div className="flex flex-col gap-3"><DebugList title="Tools offered to the AI" items={o.tools} /><DebugList title="Guitar play-along shapes" items={o.shapes} /></div>;
  if (part.id === "cells") return <DebugList title="Cell types" items={o.cells} />;
  if (part.id === "links") return <ul className="font-mono text-slate-400">{o.links.map((l) => <li key={l} className="break-words">{l}</li>)}</ul>;
  return null;
}

/** A part's id, the name to call it by. Pressing it copies it. */
function PartId({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(id);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button type="button" onClick={copy} title="Copy this part's id" className="cursor-pointer rounded border border-slate-700 bg-slate-950/60 px-1.5 py-0.5 font-mono text-[11px] text-sky-300 hover:border-sky-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400">
      {copied ? "copied" : id}
    </button>
  );
}

/** A part's text for reading, cut at its headings so each one can be linked to. */
function PartText({ id, text }: { id: string; text: string }) {
  const chunks = useMemo(() => partChunks(text), [text]);
  return (
    <div className="max-h-[70vh] overflow-auto rounded-lg bg-slate-950/60 p-2">
      {chunks.map((c) => {
        const cut = c.heading === undefined ? -1 : c.text.indexOf("\n");
        const first = c.heading === undefined ? "" : cut < 0 ? c.text : c.text.slice(0, cut);
        const rest = c.heading === undefined ? c.text : cut < 0 ? "" : c.text.slice(cut);
        return (
          <pre key={c.slug} id={chunkAnchor(id, c.slug)} className="scroll-mt-2 whitespace-pre-wrap font-mono text-slate-300">
            {first && <span className={`font-semibold ${c.level <= 2 ? "text-slate-50" : "text-sky-200"}`}>{first}</span>}
            <PrettyText text={rest} />
          </pre>
        );
      })}
    </div>
  );
}

function PartRow({ part, row, override, onOverride, entries }: {
  part: PromptPart; row: OutlinePart; override?: Overrides[string]; onOverride: (o: Overrides[string] | undefined) => void; entries: CatalogueEntry[];
}) {
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  // a link to #part-<id>, or to a heading inside it, opens this part and brings it into view
  const hash = useHash();
  const linked = hashPartId(hash) === part.id;
  const [seen, setSeen] = useState("");
  if (hash !== seen) {
    setSeen(hash);
    if (linked) setOpen(true);
  }
  const li = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (linked) (document.getElementById(hash.slice(1)) ?? li.current)?.scrollIntoView({ block: "start" });
  }, [linked, hash]);
  const text = override?.text ?? part.text;
  const { edited, off } = row;
  const change = (o: Overrides[string]) => onOverride(o.text === undefined && !o.off ? undefined : o);
  return (
    <li ref={li} id={partAnchor(part.id)} className={`scroll-mt-4 rounded-lg border px-3 py-2 ${linked ? "ring-1 ring-sky-500/60" : ""} ${off ? "border-dashed border-slate-800 opacity-60" : edited ? "border-amber-500/50" : "border-slate-800"}`}>
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
          <span className={`font-semibold ${off ? "line-through" : ""}`}>{part.label}</span>
          <span onClick={(e) => e.preventDefault()}><PartId id={part.id} /></span>
          <Badge className={KIND[part.kind]}>{part.kind.replace("-", " ")}</Badge>
          <span className="text-xs tabular-nums text-slate-500">{text.length.toLocaleString()} chars{!off && ` · ${percent(row.share)} of the prompt`}</span>
          {edited && <Badge className="text-amber-300">edited</Badge>}
          <span className="ml-auto flex gap-1.5" onClick={(e) => e.preventDefault()}>
            <Button size="sm" pressed={off} onClick={() => change({ ...override, off: !off })}>{off ? "Off" : "On"}</Button>
            <Button size="sm" pressed={editing} onClick={() => { setEditing((v) => !v); setOpen(true); }}>Edit</Button>
            {edited && <Button size="sm" onClick={() => change({ off })}>Reset</Button>}
          </span>
        </summary>
        {open && (
          <div className="mt-2 flex flex-col gap-2 text-[11px]">
            {editing ? (
              <textarea aria-label={`${part.label} text`} value={text} onChange={(e) => change({ ...override, text: e.target.value })} spellCheck={false} className="h-64 w-full rounded-lg border border-slate-700 bg-slate-950/60 p-2 font-mono text-slate-200 focus:border-sky-500 focus:outline-none" />
            ) : (
              <PartText id={part.id} text={text} />
            )}
            <Offered part={part} entries={entries} />
          </div>
        )}
      </details>
    </li>
  );
}

/** The map of the prompt: its sections, every part with its size, and the headings inside the long ones. Each line is a link. */
function Outline({ outline }: { outline: OutlineSection[] }) {
  const current = hashPartId(useHash());
  return (
    <nav aria-label="Prompt outline" className="flex flex-col gap-3 text-xs lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-auto lg:pr-1">
      {outline.map((s) => (
        <div key={s.key} className="flex flex-col gap-1">
          <a href={`#section-${s.key}`} className="flex items-baseline gap-2 font-semibold text-slate-200 hover:text-sky-300">
            <span className="min-w-0 flex-1">{s.title}</span>
            <span className="font-normal tabular-nums text-slate-500">{percent(s.share)}</span>
          </a>
          <ol className="flex flex-col border-l border-slate-800">
            {s.parts.map((p) => (
              <li key={p.id}>
                <a href={`#${partAnchor(p.id)}`} className={`-ml-px flex flex-col gap-0.5 border-l py-1 pl-2 hover:text-sky-300 ${current === p.id ? "border-sky-400 text-sky-300" : "border-transparent text-slate-300"} ${p.off ? "opacity-50" : ""}`}>
                  <span className="flex items-baseline gap-2">
                    <span className={`min-w-0 flex-1 ${p.off ? "line-through" : ""}`}>{p.label}</span>
                    {p.edited && <span className="text-amber-300">edited</span>}
                    <span className="tabular-nums text-slate-500">{compactChars(p.chars)}</span>
                  </span>
                  <span className="h-0.5 rounded bg-slate-800" aria-hidden><span className="block h-full rounded bg-sky-500/70" style={{ width: `${Math.max(p.share * 100, p.off ? 0 : 1)}%` }} /></span>
                </a>
                {p.headings.length > 0 && (
                  <ul className="mb-1 flex flex-col">
                    {p.headings.map((h) => (
                      <li key={h.slug}>
                        <a href={`#${chunkAnchor(p.id, h.slug)}`} className={`block py-0.5 text-slate-500 hover:text-sky-300 ${h.level >= 4 ? "pl-7" : "pl-4"}`}>{h.heading}</a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </div>
      ))}
    </nav>
  );
}

/**
 * Every part of the prompt, under the prompt it belongs to: an outline to jump from, then each part as a row with its id, kind
 * and size; open for its text; switch it off or edit it in place.
 */
export default function PartList({ parts, overrides, onOverrides, entries }: {
  parts: PromptPart[]; overrides: Overrides; onOverrides: (o: Overrides) => void; entries: CatalogueEntry[];
}) {
  const outline = useMemo(() => promptOutline(parts, overrides), [parts, overrides]);
  const byId = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);
  const set = (id: string, o: Overrides[string] | undefined) => {
    const next = { ...overrides };
    if (o) next[id] = o;
    else delete next[id];
    onOverrides(next);
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <Outline outline={outline} />
      <div className="flex min-w-0 flex-col gap-5">
        {outline.map((s) => (
          <section key={s.key} id={`section-${s.key}`} className="scroll-mt-4 flex flex-col gap-2">
            <header className="flex flex-col gap-0.5 border-b border-slate-800 pb-1.5">
              <h3 className="flex flex-wrap items-baseline gap-2 text-sm font-semibold text-slate-100">
                {s.title}
                <span className="text-xs font-normal tabular-nums text-slate-500">{s.parts.length} {s.parts.length === 1 ? "part" : "parts"} · {s.chars.toLocaleString()} chars · {percent(s.share)} of the prompt</span>
              </h3>
              <p className="text-xs text-slate-400">{s.about}</p>
              <p className="break-words font-mono text-[11px] text-slate-500">{s.source}</p>
            </header>
            <ol className="flex flex-col gap-1.5">
              {s.parts.map((row) => {
                const p = byId.get(row.id)!;
                return <PartRow key={p.id} part={p} row={row} override={overrides[p.id]} onOverride={(o) => set(p.id, o)} entries={entries} />;
              })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
