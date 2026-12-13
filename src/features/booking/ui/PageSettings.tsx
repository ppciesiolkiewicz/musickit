"use client";

import { useRef, useState, type ReactNode } from "react";
import Icon from "@/components/Icon";
import { Button, Checkbox, Chip } from "@/components/ui";
import { LEVEL_MARKS } from "@/features/students/model/sliders";
import type { Availability } from "../model/availability";
import { canEnable, cleanHandle, PAGE_LIMITS } from "../model/page";
import type { Audience, Offer, PageSettings } from "../model/types";
import { PAGE_WORDS as W, SETUP_WORDS } from "../model/words";
import { Heading, SaveBar, errorLine, help, input, panel } from "./parts";

/** The page's own fields the Booking page settings tab edits and saves with Save. The switch and the photo save at once. */
export type PageDraft = Pick<PageSettings, "handle" | "audience" | "bio" | "styles" | "levels" | "tags">;

export const emptyDraft = (): PageDraft => ({ handle: "", audience: "anyone", bio: "", styles: [], levels: [], tags: [] });
export const draftOf = (p: PageSettings): PageDraft => ({ handle: p.handle, audience: p.audience, bio: p.bio, styles: [...p.styles], levels: [...p.levels], tags: [...p.tags] });
export const sameDraft = (a: PageDraft, b: PageDraft): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Suggested chips; the teacher can type their own. */
export const STYLE_SUGGESTIONS = ["Rock", "Blues", "Jazz", "Pop", "Folk", "Classical", "Metal", "Country", "Funk", "Fingerstyle", "Acoustic"];
export const TAG_SUGGESTIONS = ["Music theory", "Ear training", "Songwriting", "Improvising", "Reading music", "Technique", "Singing", "Exam preparation"];

/** The full address of a page. */
export const pageLink = (origin: string, handle: string): string => `${origin}/book/${handle}`;

/** What the switch still needs, or null when the page can be switched on. */
export function switchNeeds(page: PageSettings | null, offers: Offer[], av: Availability, today: string): { page: boolean; offer: boolean; hours: boolean } | null {
  if (page && canEnable(page, offers, av, today)) return null;
  const hours = Object.values(av.weekly).some((d) => d.length > 0) || av.extra.some((e) => e.date >= today);
  return { page: !page, offer: !offers.some((o) => o.enabled), hours: !hours };
}

/** A list of chips: the chosen ones with a remove button, suggestions to press and a box to type one (Enter or Add). */
function ChipList({ label, helpText, value, suggestions, placeholder, onChange }: { label: string; helpText: string; value: string[]; suggestions: string[]; placeholder: string; onChange: (v: string[]) => void }) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const full = value.length >= PAGE_LIMITS.chips;
  const has = (c: string) => value.some((v) => v.toLowerCase() === c.toLowerCase());
  const add = (raw: string) => {
    const c = raw.trim();
    if (!c) return;
    if (c.length > PAGE_LIMITS.chip) return setError(W.chipLong);
    if (full) return setError(W.chipsFull);
    setError(null);
    if (!has(c)) onChange([...value, c]);
    setTyped("");
  };
  const left = suggestions.filter((s) => !has(s));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm text-slate-300">{label}</span>
        <span className={help}>{helpText}</span>
      </div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((v) => (
            <li key={v} className="inline-flex items-center gap-1 rounded-full border border-sky-500/50 bg-sky-500/15 py-0.5 pl-3 pr-1 text-xs text-sky-100">
              {v}
              <button type="button" aria-label={W.removeChip(v)} title={W.removeChip(v)} onClick={() => onChange(value.filter((x) => x !== v))} className="grid h-5 w-5 place-items-center rounded-full hover:bg-slate-800"><Icon name="x" size={10} /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input className={`${input} min-w-0 flex-1 sm:max-w-64`} aria-label={placeholder} placeholder={placeholder} value={typed} maxLength={PAGE_LIMITS.chip + 10} disabled={full}
          onChange={(e) => { setTyped(e.target.value); setError(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(typed); } }} />
        <Button disabled={full || !typed.trim()} onClick={() => add(typed)}>{W.addChip}</Button>
      </div>
      {full && <span className={help}>{W.chipsFull}</span>}
      {error && <span className={errorLine}>{error}</span>}
      {!full && left.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label={`${label}: ${W.suggestions}`}>
          {left.map((s) => <Chip key={s} onClick={() => add(s)}><Icon name="plus" size={10} />{s}</Chip>)}
        </div>
      )}
    </div>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 border-t border-slate-800 pt-4 first:border-t-0 first:pt-0">{children}</div>;
}

/**
 * The Booking page settings tab as drawn from its state: the switch (disabled with what it still needs), the address with the full
 * link and Copy link, who can book, the photo, the bio with a counter, styles, levels and tags, then `offersPanel`, and
 * the Save bar while the fields differ from the saved page (always on a first visit, which has no page yet).
 */
export function PageSettingsView({ page, draft, offers, availability, today, origin, onChange, onSave, onDiscard, busy, error, onToggle, toggle, photo, onPhoto, onRemovePhoto, onCopyLink, offersPanel }: {
  page: PageSettings | null;
  draft: PageDraft;
  offers: Offer[];
  availability: Availability;
  today: string;
  origin: string;
  onChange: (d: PageDraft) => void;
  onSave: () => void;
  onDiscard: () => void;
  busy: boolean;
  error: string | null;
  onToggle: (on: boolean) => void;
  toggle: { busy: boolean; error: string | null };
  photo: { busy: boolean; error: string | null };
  onPhoto: (file: File) => void;
  onRemovePhoto: () => void;
  onCopyLink: () => void;
  offersPanel: ReactNode;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const needs = switchNeeds(page, offers, availability, today);
  const dirty = !page || !sameDraft(draft, draftOf(page));
  const handleOk = !!cleanHandle(draft.handle);
  const on = !!page?.enabled;
  const set = <K extends keyof PageDraft>(k: K, v: PageDraft[K]) => onChange({ ...draft, [k]: v });

  return (
    <div className="flex flex-col gap-4">
      <section className={panel}>
        <div className="flex flex-col gap-2">
          <Checkbox checked={on} disabled={toggle.busy || (!on && !!needs)} onChange={onToggle}><span className="text-sm font-medium text-slate-100">{W.switchLabel}</span></Checkbox>
          <p className="text-sm text-slate-400">{on ? W.isOn : W.isOff}</p>
          {!on && needs && <p className="text-sm text-amber-300">{W.needs(needs)}</p>}
          {toggle.error && <p role="alert" className={errorLine}>{toggle.error}</p>}
        </div>
      </section>

      <section className={panel}>
        <div className="flex flex-col gap-4">
          <Row>
            <label className="flex flex-col gap-1 text-sm text-slate-300">
              {W.handleLabel}
              <span className="flex min-w-0 items-center gap-1 text-slate-400">
                <span className="shrink-0 text-xs">{`${origin.replace(/^https?:\/\//, "")}/book/`}</span>
                <input className={`${input} min-w-0 flex-1 sm:max-w-64`} value={draft.handle} maxLength={30} autoComplete="off" spellCheck={false} aria-invalid={!handleOk || undefined}
                  onChange={(e) => set("handle", e.target.value.toLowerCase())} />
              </span>
              <span className={handleOk ? help : errorLine}>{handleOk ? W.handleHelp : SETUP_WORDS.handle}</span>
            </label>
            {page && (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-slate-400">{W.linkLabel}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <a href={pageLink(origin, page.handle)} target="_blank" rel="noreferrer" className="min-w-0 break-all text-sm text-sky-300 hover:underline">{pageLink(origin, page.handle)}</a>
                  <Button size="sm" onClick={onCopyLink}><Icon name="copy" size={12} />{W.copyLink}</Button>
                </div>
                {draft.handle !== page.handle && handleOk && <span className={help}>{W.saveToUse}</span>}
              </div>
            )}
          </Row>
          <Row>
            <span className="text-sm text-slate-300">{W.audienceLabel}</span>
            <div className="flex flex-wrap gap-2">
              {(["anyone", "students"] as Audience[]).map((a) => <Chip key={a} on={draft.audience === a} onClick={() => set("audience", a)}>{W.audience[a]}</Chip>)}
            </div>
            <span className={help}>{W.audienceHelp[draft.audience]}</span>
          </Row>
        </div>
      </section>

      <section className={panel}>
        <Heading>{W.aboutHeading}</Heading>
        <div className="flex flex-col gap-4">
          <Row>
            <span className="text-sm text-slate-300">{W.photoLabel}</span>
            <div className="flex flex-wrap items-center gap-3">
              {page?.photoUrl
                // eslint-disable-next-line @next/next/no-img-element -- this site's own private photo route, with a ?v= version; next/image would need it configured
                ? <img src={page.photoUrl} alt={W.photoAlt} width={80} height={80} className="h-20 w-20 rounded-full border border-slate-700 object-cover" />
                : <span aria-hidden className="grid h-20 w-20 place-items-center rounded-full border border-dashed border-slate-700 text-slate-600"><Icon name="circle-user-round" size={32} /></span>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={photo.busy} onClick={() => fileRef.current?.click()}><Icon name="upload" size={12} />{photo.busy ? W.uploading : page?.photoUrl ? W.changePhoto : W.choosePhoto}</Button>
                {page?.photoUrl && <Button size="sm" disabled={photo.busy} onClick={onRemovePhoto}><Icon name="trash" size={12} />{W.removePhoto}</Button>}
              </div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label={W.choosePhoto}
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPhoto(f); }} />
            </div>
            <span className={help}>{W.photoHelp}</span>
            {photo.error && <span role="alert" className={errorLine}>{photo.error}</span>}
          </Row>
          <Row>
            <label className="flex flex-col gap-1 text-sm text-slate-300">
              {W.bioLabel}
              <textarea className={`${input} min-h-28`} value={draft.bio} maxLength={PAGE_LIMITS.bio} onChange={(e) => set("bio", e.target.value)} />
              <span className="flex justify-between gap-2"><span className={help}>{W.bioHelp}</span><span className={`${help} shrink-0 whitespace-nowrap tabular-nums`}>{W.count(draft.bio.length, PAGE_LIMITS.bio)}</span></span>
            </label>
          </Row>
          <Row>
            <ChipList label={W.stylesLabel} helpText={W.stylesHelp} value={draft.styles} suggestions={STYLE_SUGGESTIONS} placeholder={W.addStyle} onChange={(v) => set("styles", v)} />
          </Row>
          <Row>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm text-slate-300">{W.levelsLabel}</span>
              <span className={help}>{W.levelsHelp}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {LEVEL_MARKS.map((l) => {
                const chosen = draft.levels.includes(l);
                return <Chip key={l} on={chosen} onClick={() => set("levels", chosen ? draft.levels.filter((x) => x !== l) : LEVEL_MARKS.filter((x) => x === l || draft.levels.includes(x)))}>{l}</Chip>;
              })}
            </div>
          </Row>
          <Row>
            <ChipList label={W.tagsLabel} helpText={W.tagsHelp} value={draft.tags} suggestions={TAG_SUGGESTIONS} placeholder={W.addTag} onChange={(v) => set("tags", v)} />
          </Row>
        </div>
      </section>

      {offersPanel}

      {dirty && <SaveBar line={page ? W.unsaved : W.firstSave} onSave={onSave} onDiscard={page ? onDiscard : undefined} busy={busy} error={error} canSave={handleOk} />}
    </div>
  );
}

/** A square JPEG of at most 512 px and 300 KB from a chosen image, cropped from its middle. Null when the browser can't read it. */
export async function squarePhoto(file: File): Promise<Blob | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const size = Math.min(512, side);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  for (const quality of [0.86, 0.75, 0.6, 0.45]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= 300 * 1024) return blob;
  }
  return null;
}
