"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BTN, DANGER, call, errorIn } from "../actions/call";
import { CLASS_TEXT_MAX, DEFAULT_CLASS_TEXT, classInviteEmail, isPaying, type ClassText } from "./email";

type Account = {
  id: string;
  name: string;
  email: string;
  emailUpdatesAt: string | null;
  subscriptionStatus: string | null;
  createdAt: string;
  sent: string[];
};
type Outcome = { id: string; email: string; ok: boolean; error?: string };

const PRIMARY = "inline-flex cursor-pointer items-center rounded-lg border border-amber-400/70 bg-amber-500/20 px-3 py-1.5 text-sm font-semibold text-amber-50 hover:bg-amber-500/30 disabled:cursor-default disabled:opacity-50";
const FIELD = "rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none";
const LABEL = "flex flex-col gap-1 text-xs font-medium text-slate-400";
const day = (iso: string) => iso.slice(0, 10);
const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/**
 * /admin/admin/class-invites: the booking link, the email's words to edit (they start from the last send), a preview of
 * the email as a subscriber or anyone else gets it, and every account to tick. Send emails each ticked account once
 * (`POST /api/admin/class-invites`) after asking. `preselect` comes ticked.
 */
export default function ClassInvitesAdmin({ bookingUrl, origin, emailOn, preselect }: { bookingUrl: string | null; origin: string; emailOn: boolean; preselect: string | null }) {
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [words, setWords] = useState<ClassText>(DEFAULT_CLASS_TEXT);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(preselect ? [preselect] : []));
  const [previewPaying, setPreviewPaying] = useState(true);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<Outcome[] | null>(null);

  const show = useCallback((r: Awaited<ReturnType<typeof call>>, keepWords: boolean) => {
    if (!r.ok) return setError(errorIn(r));
    setAccounts(r.body.accounts as Account[]);
    if (!keepWords) setWords(r.body.words as ClassText);
  }, []);
  const load = useCallback((keepWords: boolean) => call("/api/admin/class-invites").then((r) => show(r, keepWords)), [show]);

  useEffect(() => {
    let live = true;
    void call("/api/admin/class-invites").then((r) => live && show(r, false));
    return () => void (live = false);
  }, [show]);

  const chosen = useMemo(() => (accounts ?? []).filter((a) => picked.has(a.id)), [accounts, picked]);
  const sample = chosen.find((a) => isPaying(a.subscriptionStatus) === previewPaying);
  const preview = useMemo(
    () => classInviteEmail({ name: sample?.name ?? "Sam", subscriptionStatus: previewPaying ? "active" : null }, words, bookingUrl ?? "https://calendly.com/", origin),
    [sample, previewPaying, words, bookingUrl, origin],
  );

  const toggle = (id: string) => setPicked((was) => {
    const next = new Set(was);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const set = (k: keyof ClassText) => (e: { target: { value: string } }) => setWords((w) => ({ ...w, [k]: e.target.value }));

  const send = async () => {
    setBusy(true);
    setError(null);
    const r = await call("/api/admin/class-invites", { method: "POST", body: JSON.stringify({ userIds: [...picked], words }) });
    setBusy(false);
    setAsking(false);
    if (!r.ok) return setError(errorIn(r));
    const out = r.body.results as Outcome[];
    setResults(out);
    setPicked(new Set(out.filter((o) => !o.ok).map((o) => o.id)));
    void load(true);
  };

  const canSend = !!bookingUrl && emailOn && chosen.length > 0 && words.subject.trim() !== "" && words.message.trim() !== "";
  const sentOk = results?.filter((o) => o.ok) ?? [];
  const failed = results?.filter((o) => !o.ok) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-1 rounded-xl border border-slate-800 bg-slate-900/40 p-4 text-sm">
        <h2 className="font-semibold text-slate-200">Booking link</h2>
        {bookingUrl ? (
          <a data-booking-url href={bookingUrl} target="_blank" rel="noreferrer" className="break-all text-sky-300 underline-offset-2 hover:underline">{bookingUrl}</a>
        ) : (
          <p role="alert" className="text-amber-200">There is no booking link. Set CALENDLY_CLASS_BOOKING_URL to the https address of the Calendly page, then deploy again.</p>
        )}
        <p className="text-xs text-slate-500">The Book your class button in the email opens it. It comes from the server setting CALENDLY_CLASS_BOOKING_URL.</p>
        {!emailOn && <p role="alert" className="text-amber-200">Email is off on this server: set RESEND_API_KEY to send.</p>}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-slate-900/60 p-4">
          <div>
            <h2 className="font-semibold text-amber-200">The email</h2>
            <p className="mt-1 text-sm text-slate-400">
              It opens with &quot;Hi&quot; and their name. The Book your class button comes after the message, then one last line: the first for an account with a subscription, the second for everyone else. A blank line starts a new paragraph.
            </p>
          </div>
          <label className={LABEL}>
            Subject
            <input value={words.subject} onChange={set("subject")} maxLength={CLASS_TEXT_MAX.subject} className={FIELD} />
          </label>
          <label className={LABEL}>
            Message
            <textarea value={words.message} onChange={set("message")} maxLength={CLASS_TEXT_MAX.message} rows={7} className={FIELD} />
          </label>
          <label className={LABEL}>
            Last line for subscribers
            <textarea value={words.paying} onChange={set("paying")} maxLength={CLASS_TEXT_MAX.paying} rows={2} className={FIELD} />
          </label>
          <label className={LABEL}>
            Last line for everyone else
            <textarea value={words.other} onChange={set("other")} maxLength={CLASS_TEXT_MAX.other} rows={2} className={FIELD} />
          </label>
          <div>
            <button type="button" onClick={() => setWords(DEFAULT_CLASS_TEXT)} className={BTN}>Go back to the first words</button>
          </div>
        </section>

        <section className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-slate-200">Preview</h2>
            <div className="flex gap-1.5">
              {[true, false].map((p) => (
                <button key={String(p)} type="button" aria-pressed={previewPaying === p} onClick={() => setPreviewPaying(p)} className={`${BTN} aria-pressed:border-amber-400/70 aria-pressed:bg-amber-500/20 aria-pressed:text-amber-50`}>
                  {p ? "As a subscriber" : "As anyone else"}
                </button>
              ))}
            </div>
          </div>
          <p className="text-sm text-slate-300"><span className="text-slate-500">Subject:</span> {preview.subject}</p>
          <iframe title="Email preview" srcDoc={preview.html} sandbox="" className="h-128 w-full rounded-lg border border-slate-800 bg-slate-950" />
        </section>
      </div>

      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-slate-200">Send to</h2>
          {accounts && (
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setPicked(new Set(accounts.filter((a) => isPaying(a.subscriptionStatus)).map((a) => a.id)))} className={BTN}>Tick subscribers</button>
              <button type="button" onClick={() => setPicked(new Set())} className={BTN}>Untick all</button>
            </div>
          )}
        </div>
        {!accounts && !error && <p className="text-sm text-slate-500">Loading accounts…</p>}
        {accounts?.length === 0 && <p className="text-sm text-slate-500">No accounts yet.</p>}
        {accounts && accounts.length > 0 && (
          <ul className="flex flex-col divide-y divide-slate-800 rounded-xl border border-slate-800">
            {accounts.map((a) => (
              <li key={a.id} data-account={a.id}>
                <label className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5 text-sm hover:bg-slate-900/60">
                  <input type="checkbox" checked={picked.has(a.id)} onChange={() => toggle(a.id)} className="accent-amber-400" />
                  <span className="min-w-0 flex-1 break-words text-slate-200">
                    {a.name || <span className="text-slate-500">No name</span>} <span className="text-slate-400">· {a.email}</span>
                  </span>
                  {a.subscriptionStatus && (
                    <span className={`rounded-full border px-2 py-0.5 text-xs ${isPaying(a.subscriptionStatus) ? "border-emerald-500/40 text-emerald-200" : "border-slate-700 text-slate-400"}`}>{a.subscriptionStatus}</span>
                  )}
                  <span className="text-xs text-slate-500">{a.emailUpdatesAt ? "News and offers: yes" : "News and offers: no"}</span>
                  <span className={`text-xs ${a.sent.length ? "text-amber-300" : "text-slate-500"}`}>
                    {a.sent.length ? `Invited ${a.sent.map(day).join(", ")}` : "Not invited yet"}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        {!asking ? (
          <div>
            <button type="button" disabled={!canSend || busy} onClick={() => setAsking(true)} className={PRIMARY}>
              {chosen.length ? `Send to ${count(chosen.length, "account", "accounts")}` : "Tick an account to send"}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 rounded-lg border border-rose-500/40 p-3 text-sm">
            <span className="text-slate-200">
              Send the class invite to {count(chosen.length, "account", "accounts")}? {chosen.filter((a) => a.sent.length).length > 0 && `${count(chosen.filter((a) => a.sent.length).length, "of them has", "of them have")} had it before. `}An email can&apos;t be taken back.
            </span>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => void send()} className={DANGER}>{busy ? "Sending…" : `Send ${count(chosen.length, "email", "emails")}`}</button>
              <button type="button" disabled={busy} onClick={() => setAsking(false)} className={BTN}>Keep editing</button>
            </div>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
        {results && (
          <div role="status" className="flex flex-col gap-1 text-sm">
            {sentOk.length > 0 && <p className="text-emerald-300">Sent to {sentOk.map((o) => o.email).join(", ")}.</p>}
            {failed.map((o) => (
              <p key={o.id} className="text-rose-300">Not sent to {o.email}: {o.error}. It is still ticked, so you can send again.</p>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
