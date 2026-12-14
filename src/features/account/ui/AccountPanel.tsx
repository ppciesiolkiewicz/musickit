"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ROLE_LABEL } from "../model";
import { useAccount, useAccountStore } from "../useAccount";
import EmailUpdates from "./EmailUpdates";
import ContactForm from "@/components/landing/ContactForm";
import { FEEDBACK_HREF } from "@/features/messages/ui/FeedbackPage";
import { Badge } from "@/components/ui";
import { Card, ErrorLine, FIELD, LABEL, LINK, PRIMARY, SECONDARY, errorOf, send } from "./parts";

/** After anything that changes who is signed in, every page reads its data again. */
const go = (path: string) => window.location.assign(path);

/**
 * /account (Profile in the account menu): the open-beta line, who is logged in, their name, a teacher's About you (`about`), the emails about what we fix and add, and offers, and, under
 * everything, Log out and Delete account (/terms and /privacy promise it on this page): a message to us through the contact form
 * (source `delete-account`), not a button that deletes (user, 2026-11-28). We delete the account on /admin/admin/users, after
 * cancelling any subscription in Stripe, which deleting doesn't do. Logged out, it points to Log in.
 */
export default function AccountPanel({ payments = false, about }: { /** payments are on (`STRIPE_ENABLED`): no open-beta line */ payments?: boolean; /** the About you part (photo and bio), drawn by the page, for a teacher only (`can("students")`): this folder imports no feature */ about?: ReactNode }) {
  const { account, loaded, can } = useAccount();
  const store = useAccountStore();
  const [name, setName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  // the feedback form moved to its own page; old links to /account#feedback land there
  useEffect(() => {
    if (window.location.hash === "#feedback") window.location.replace(FEEDBACK_HREF);
  }, []);

  if (!loaded || !account) return <SignedOut loaded={loaded} />;

  const shown = name ?? account.name;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setSaved(false);
    const r = await send("/api/account", "PATCH", { name: shown });
    setBusy(false);
    if (!r.ok) return setError(errorOf(r));
    setError(null);
    setSaved(true);
  };

  const initial = (account.name.trim()[0] ?? account.email[0] ?? "?").toUpperCase();

  return (
    <div className="flex w-full max-w-2xl flex-col gap-5">
      {!payments && <p className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-100">
        <span className="font-semibold">Open beta.</span> attunr is free while we fix bugs. If something breaks or doesn&apos;t make sense, please tell us.{" "}
        <a href={FEEDBACK_HREF} className={LINK}>Send feedback</a>
      </p>}

      {/* who is logged in, at a glance */}
      <div className="flex items-center gap-4">
        <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-sky-400/40 bg-gradient-to-br from-sky-500/30 to-sky-900/40 text-xl font-semibold text-sky-100">{initial}</span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="truncate text-lg font-semibold text-slate-100">{account.name}</p>
          <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-400">
            <span className="truncate" title={account.email}>{account.email}</span>
            <Badge>{ROLE_LABEL[account.role]}</Badge>
          </p>
        </div>
      </div>

      <Part id="name" title="Name">
        <form noValidate onSubmit={(e) => void save(e)} className="flex flex-col gap-2">
          <label htmlFor="account-name" className={LABEL}>First name or nickname</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input id="account-name" className={`${FIELD} sm:flex-1`} value={shown} onChange={(e) => { setName(e.target.value); setSaved(false); }} autoComplete="given-name" maxLength={80} />
            <button type="submit" disabled={busy || shown.trim() === account.name} className={`${SECONDARY} sm:!w-auto`}>Save name</button>
          </div>
          {saved && <p role="status" className="text-xs text-emerald-300">Name saved.</p>}
          <ErrorLine>{error}</ErrorLine>
        </form>
      </Part>

      {about && can("students") && <Part id="about" title="About you" help="Students see this at the top of your booking page.">{about}</Part>}

      <Part id="emails" title="Emails">
        <EmailUpdates account={account} />
      </Part>

      <Part id="account" title="Account" help="Your plans, progress, notes and videos are kept in your account.">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <button type="button" disabled={busy} className={`${SECONDARY} !w-auto`} onClick={() => void store.signOut().then(() => go("/"))}>Log out</button>
          {!asking && <button type="button" className="text-sm text-slate-500 underline-offset-2 hover:text-rose-300 hover:underline" onClick={() => setAsking(true)}>Delete account</button>}
        </div>
        {asking && (
          <div className="flex flex-col gap-3 rounded-xl border border-rose-500/30 bg-rose-500/5 p-4">
            <p className="text-sm text-slate-200">To delete the account for {account.email}, send us the message below. We remove your account, plans, notes and videos, and email you when it is done. It can&apos;t be undone.</p>
            {account.subscribed && <p className="text-sm text-slate-200">Deleting your account doesn&apos;t cancel your plan. To cancel it first, press Manage billing on the <Link href="/account/subscription" className={LINK}>Subscription</Link> page: it opens Stripe, where you manage your subscription.</p>}
            <ContactForm source="delete-account" initialEmail={account.email} initialMessage={`Please delete my account (${account.email}).`} done="We'll email you when your account is deleted." />
            <button type="button" className={`${SECONDARY} !w-auto self-start`} onClick={() => setAsking(false)}>Keep account</button>
          </div>
        )}
      </Part>
    </div>
  );
}

/** One titled part of Profile: a card with its heading and a line under it. */
function Part({ id, title, help, children }: { id: string; title: string; help?: string; children: ReactNode }) {
  return (
    <Card fill>
      <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 id={`${id}-heading`} className="text-sm font-semibold text-slate-100">{title}</h2>
          {help && <p className="text-xs text-slate-400">{help}</p>}
        </div>
        {children}
      </section>
    </Card>
  );
}

/** What an account page shows before the account is known, or to someone not logged in. */
export function SignedOut({ loaded }: { loaded: boolean }) {
  if (!loaded) return <Card><p className="text-sm text-slate-500">Loading…</p></Card>;
  return (
    <Card>
      <p className="text-sm text-slate-300">You are not logged in. Every tool works without an account, and what you do is kept in this browser.</p>
      <Link href="/login" className={PRIMARY}>Log in</Link>
    </Card>
  );
}
