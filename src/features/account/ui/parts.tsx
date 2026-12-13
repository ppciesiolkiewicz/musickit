"use client";

import { ACCOUNT_CHANGED_WORDS, accountHeaders, isAccountChanged } from "../serverAccountStore";
import type { ReactNode } from "react";
import Icon from "@/components/Icon";
import { signupStep } from "./signupEvents";
/** Shared pieces of the log-in and account screens. */

export const FIELD =
  "w-full rounded-xl border border-slate-700 bg-slate-950/60 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none aria-[invalid=true]:border-rose-400/70 aria-[invalid=true]:focus:border-rose-300";
export const LABEL = "mb-1.5 block text-xs font-medium text-slate-400";
export const PRIMARY =
  "inline-flex w-full items-center justify-center gap-2 btn-metal rounded-xl bg-sky-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-200 disabled:opacity-60";
export const SECONDARY =
  "inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-100 transition hover:border-slate-500 hover:bg-slate-800 disabled:opacity-60";
export const LINK = "font-medium text-sky-300 underline-offset-2 hover:underline";

/** The framed column every one of these screens sits in. */
export function Card({ children, wide = false, fill = false, className = "" }: {
  children: ReactNode;
  /** room for a row of plans side by side (setup) */
  wide?: boolean;
  /** no width of its own: the card takes its grid cell (the parts of /account) */
  fill?: boolean;
  className?: string;
}) {
  const width = fill ? "" : wide ? "max-w-4xl sm:p-8" : "max-w-md";
  return <div className={`flex w-full flex-col gap-4 metal-panel rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6 ${width} ${className}`}>{children}</div>;
}

/** A failure in words, with a mark so it doesn't rest on colour alone. `id` lets a field point at it (`aria-describedby`). */
export function ErrorLine({ children, id }: { children: ReactNode; id?: string }) {
  return children ? (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-sm text-rose-300">
      <Icon name="alert-triangle" size={14} className="mt-[3px] shrink-0" />
      <span>{children}</span>
    </p>
  ) : null;
}

export function OrLine() {
  return (
    <div className="flex items-center gap-3 text-xs text-slate-500" aria-hidden>
      <span className="h-px flex-1 bg-slate-800" />
      or
      <span className="h-px flex-1 bg-slate-800" />
    </div>
  );
}

/** A plain link, not a fetch: the browser itself has to travel to Google and back. */
export function GoogleButton({ next }: { next?: string | null }) {
  const q = new URLSearchParams();
  if (next) q.set("next", next);
  const query = q.toString();
  return (
    <a href={`/api/auth/google/start${query ? `?${query}` : ""}`} className={SECONDARY} onClick={() => signupStep("login_google_clicked", null, true)}>
      <svg aria-hidden viewBox="0 0 18 18" width="16" height="16">
        <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" />
        <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" />
        <path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" />
        <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" />
      </svg>
      Continue with Google
    </a>
  );
}

export type Posted = { ok: boolean; status: number; body: Record<string, unknown> };

/** A JSON request to one of the auth routes. Never throws: no network comes back as `status: 0` with a line to show. */
/** How long the page waits for an answer before it gives up and says so. Longer than the server's own email tries. */
export const SEND_TIMEOUT = 30_000;

export async function send(url: string, method: "POST" | "PATCH" | "DELETE" | "GET", data?: unknown): Promise<Posted> {
  try {
    const res = await fetch(url, {
      method,
      cache: "no-store",
      signal: AbortSignal.timeout(SEND_TIMEOUT),
      // the account the page loaded for: a change sent after someone else logged in is refused (409 account-changed)
      headers: accountHeaders(data === undefined ? {} : { "content-type": "application/json" }),
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok, status: res.status, body };
  } catch (e) {
    if (e instanceof Error && e.name === "TimeoutError") return { ok: false, status: 0, body: { error: "The server took too long to answer. Try again in a minute." } };
    return { ok: false, status: 0, body: { error: "Couldn't reach the server. Check your connection and try again." } };
  }
}

export const errorOf = (r: Posted): string =>
  isAccountChanged(r.status, r.body) ? ACCOUNT_CHANGED_WORDS : typeof r.body.error === "string" ? r.body.error : "Something went wrong. Try again.";
