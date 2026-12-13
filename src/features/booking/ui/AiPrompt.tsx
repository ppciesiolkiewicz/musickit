"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { Button, Modal, toast } from "@/components/ui";
import { localNow } from "@/features/reminders/model";
import { postAiLink, postPaste, postUndo } from "../client";
import { AI_LINK_MINUTES } from "../model/changes";
import { buildPrompt } from "../model/prompt";
import type { TeacherSetup } from "../model/types";
import { AI_WORDS as A, PROMPT } from "../model/words";
import { errorLine, help, input, panel, primary } from "./parts";

/** The teacher's sentence is at most this long: a prompt, not a document. */
const ASK_MAX = 1000;

type Busy = { busy: boolean; error: string | null };
export type CopyState = { kind: "idle" } | { kind: "busy" } | { kind: "failed"; error: string } | { kind: "copied"; prompt: string; until: string; clipboard: boolean; madeAt?: number; ask?: string };

export type AiPromptProps = {
  open: boolean;
  onClose: () => void;
  ask: string;
  onAsk: (s: string) => void;
  copy: CopyState;
  onCopy: () => void;
  paste: string;
  onPaste: (s: string) => void;
  pasting: Busy;
  onSubmitPaste: () => void;
  aiChange: TeacherSetup["aiChange"];
  onUndo: () => void;
  undo: Busy;
  checking: Busy;
  onCheck: () => void;
  zone: string;
};

/**
 * The AI box on the Availability tab, as drawn from its state. On the page, after a change by AI: Changed by your AI
 * agent, folded, with what changed inside and Undo beside it. While `open`, a modal with the sentence and Copy prompt
 * (with how long the link works, and the prompt to select when the clipboard refused), Check for changes and Paste the
 * result.
 */
export function AiPromptView(p: AiPromptProps) {
  return (
    <>
      {p.aiChange && (
        <section className={`${panel} flex flex-col gap-2`}>
          <div className="flex flex-wrap items-start gap-2">
            <details className="min-w-0 flex-1 text-sm text-slate-200">
              <summary className="cursor-pointer py-1 font-medium">{A.changedHeading}</summary>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {p.aiChange.line.split("; ").map((part, i) => <li key={i}>{part}</li>)}
              </ul>
            </details>
            <Button size="sm" disabled={p.undo.busy} onClick={p.onUndo}><Icon name="rotate-ccw" size={12} />{p.undo.busy ? A.undoing : A.undo}</Button>
          </div>
          {p.undo.error && <p role="alert" className={errorLine}>{p.undo.error}</p>}
        </section>
      )}
      {p.open && <Modal title={A.heading} medium onClose={p.onClose}><AiAskView {...p} /></Modal>}
    </>
  );
}

/** Inside the AI modal: the sentence and Copy prompt, Check for changes, and Paste the result. */
export function AiAskView(p: AiPromptProps) {
  const copied = p.copy.kind === "copied" ? p.copy : null;
  // the button says Prompt copied until the sentence changes, which needs a new prompt
  const justCopied = !!copied?.clipboard && copied.ask === p.ask;
  return (
    <div>
      <p className={`${help} mb-3`}>{A.help}</p>

      <label className="flex flex-col gap-1 text-xs text-slate-400">
        {A.askLabel}
        <textarea className={`${input} min-h-[4.5rem]`} maxLength={ASK_MAX} placeholder={A.askPlaceholder} value={p.ask} onChange={(e) => p.onAsk(e.target.value)} />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button className={primary} disabled={p.copy.kind === "busy"} onClick={p.onCopy}><Icon name={justCopied ? "check" : "copy"} size={12} />{p.copy.kind === "busy" ? A.copying : justCopied ? A.copiedButton : A.copy}</Button>
        <Button disabled={p.checking.busy} onClick={p.onCheck}><Icon name="rotate-ccw" size={12} />{p.checking.busy ? A.checking : A.check}</Button>
      </div>
      {p.copy.kind === "failed" && <p role="alert" className={`${errorLine} mt-2`}>{p.copy.error}</p>}
      {p.checking.error && <p role="alert" className={`${errorLine} mt-2`}>{p.checking.error}</p>}
      {copied && (
        <div className="mt-2 flex flex-col gap-2">
          <p role="status" className={copied.clipboard ? "text-sm text-slate-200" : "text-sm text-amber-300"}>{copied.clipboard ? A.copied(copied.until) : A.copyRefused(copied.until)}</p>
          {!copied.clipboard && (
            <label className="flex flex-col gap-1 text-xs text-slate-400">
              {A.promptLabel}
              <textarea readOnly className={`${input} min-h-[10rem] font-mono text-xs`} value={copied.prompt} onFocus={(e) => e.currentTarget.select()} />
            </label>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-1 border-t border-slate-800 pt-4">
        <label className="flex flex-col gap-1 text-xs text-slate-400">
          {A.pasteLabel}
          <span className={help}>{A.pasteHelp}</span>
          <textarea className={`${input} min-h-[4.5rem] font-mono text-xs`} value={p.paste} onChange={(e) => p.onPaste(e.target.value)} aria-invalid={!!p.pasting.error || undefined} />
        </label>
        {p.pasting.error && <p role="alert" className={errorLine}>{p.pasting.error}</p>}
        <Button className="mt-1 self-start" disabled={!p.paste.trim() || p.pasting.busy} onClick={p.onSubmitPaste}>{p.pasting.busy ? A.pasting : A.pasteButton}</Button>
      </div>
    </div>
  );
}

/**
 * The AI box with its calls. Copy prompt makes a link (`postAiLink`), builds the prompt and copies it; Paste the result
 * saves what the agent printed; Undo puts back the hours from before the last AI change. Each of the three saves over
 * the stored hours, so with unsaved hand edits (`dirty`) it first asks, in the app's `Modal`, to save or discard them.
 */
export function AiPrompt({ open, onClose, setup, dirty, origin, deviceZone, onTake, onSaveHours, onDiscardHours, checking, onCheck }: {
  /** The modal with the sentence, Copy prompt and Paste the result is showing. */
  open: boolean;
  onClose: () => void;
  setup: TeacherSetup;
  dirty: boolean;
  origin: string;
  deviceZone: string | null;
  /** Takes a set-up a call answered: the page's state and the hours draft. */
  onTake: (s: TeacherSetup) => void;
  /** Saves the hours draft; true when it saved. */
  onSaveHours: () => Promise<boolean>;
  onDiscardHours: () => void;
  checking: Busy;
  onCheck: () => void;
}) {
  const [ask, setAsk] = useState("");
  const [copy, setCopy] = useState<CopyState>({ kind: "idle" });
  const [paste, setPaste] = useState("");
  const [pasting, setPasting] = useState<Busy>({ busy: false, error: null });
  const [undo, setUndo] = useState<Busy>({ busy: false, error: null });
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [saving, setSaving] = useState(false);

  /** Runs `action` now, or after the teacher saves or discards their unsaved hours. */
  const guard = (action: () => void) => (dirty ? setPending(() => action) : action());

  const doCopy = async () => {
    setCopy({ kind: "busy" });
    const r = await postAiLink(deviceZone);
    if (!r.ok) return setCopy({ kind: "failed", error: r.error });
    onTake(r.setup);
    const av = r.setup.availability;
    const end = localNow(new Date(r.expiresAt), av.zone);
    const prompt = buildPrompt({ ask: ask.trim(), today: r.today, av, link: `${origin}/api/booking/ai/${r.token}`, expires: PROMPT.until(end.hhmm, end.date, av.zone), card: r.card, offers: r.setup.offers, canTakePayment: r.setup.canTakePayment });
    let clipboard = false;
    try {
      await navigator.clipboard.writeText(prompt);
      clipboard = true;
    } catch {
      clipboard = false;
    }
    // when the link was made, by the server's clock: a change saved after it hides this line
    const madeAt = Date.parse(r.expiresAt) - AI_LINK_MINUTES * 60_000;
    setCopy({ kind: "copied", prompt, until: end.hhmm, clipboard, madeAt, ask });
  };

  const doPaste = async () => {
    setPasting({ busy: true, error: null });
    const r = await postPaste(paste);
    if (!r.ok) return setPasting({ busy: false, error: r.error });
    onTake(r);
    setPaste("");
    setPasting({ busy: false, error: null });
    toast(A.pasteSaved);
    onClose();
  };

  const doUndo = async () => {
    setUndo({ busy: true, error: null });
    const r = await postUndo();
    if (!r.ok) return setUndo({ busy: false, error: r.error });
    onTake(r);
    setUndo({ busy: false, error: null });
    toast(A.undone);
  };

  // a change by AI arriving (Check for changes) closes the modal: the new hours are on the page
  const changedAt = setup.aiChange?.at ?? null;
  const seenAt = useRef(changedAt);
  useEffect(() => {
    if (changedAt === seenAt.current) return;
    seenAt.current = changedAt;
    if (changedAt) onClose();
  }, [changedAt, onClose]);

  // once a change by AI is saved after the link was made, the link is used: its line goes
  const spent = copy.kind === "copied" && !!setup.aiChange && copy.madeAt !== undefined && Date.parse(setup.aiChange.at) >= copy.madeAt;

  const close = () => setPending(null);
  const proceed = (run: () => void) => {
    setPending(null);
    run();
  };

  return (
    <>
      <AiPromptView open={open} onClose={onClose} ask={ask} onAsk={(s) => { setAsk(s); if (copy.kind === "failed") setCopy({ kind: "idle" }); }} copy={spent ? { kind: "idle" } : copy} onCopy={() => guard(() => void doCopy())}
        paste={paste} onPaste={(s) => { setPaste(s); setPasting((x) => ({ ...x, error: null })); }} pasting={pasting} onSubmitPaste={() => guard(() => void doPaste())}
        aiChange={setup.aiChange} onUndo={() => guard(() => void doUndo())} undo={undo} checking={checking} onCheck={onCheck} zone={setup.availability.zone} />
      {pending && (
        <Modal title={A.saveFirstTitle} narrow onClose={close}>
          <p className="mb-4 text-sm text-slate-300">{A.saveFirstBody}</p>
          <div className="flex flex-wrap gap-2">
            <Button disabled={saving} onClick={close}>{A.keepEditing}</Button>
            <Button disabled={saving} onClick={() => { onDiscardHours(); proceed(pending); }}>{A.discardFirst}</Button>
            <Button className={primary} disabled={saving} onClick={async () => {
              setSaving(true);
              const saved = await onSaveHours();
              setSaving(false);
              // a failed save shows its line in the Save bar; the change waits
              if (saved) proceed(pending);
              else close();
            }}>{A.saveFirst}</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
