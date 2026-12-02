"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Card, ErrorLine, LINK, PRIMARY, SECONDARY } from "@/features/account/ui/parts";
import { useAccount } from "@/features/account/useAccount";
import { loginHref } from "@/lib/publicPaths";
import { fetchBookingLink, postBookingLink } from "../client";
import { STUDENT_WORDS as W } from "../model/words";

/** What the link page shows, drawn from this so tests draw every state without a server. */
export type OpenState =
  | { kind: "loading" }
  /** the link is live: whose account it opens, who is logged in in this browser now (null: nobody), a press out, a failed press */
  | { kind: "ready"; name: string; signedInAs: string | null; sending: boolean; error: string | null }
  /** used or too old (410): the route's own line */
  | { kind: "gone"; error: string }
  /** the check itself failed (offline, a 5xx): its line, with Try again */
  | { kind: "failed"; error: string };

/**
 * `/bookings/open?token=`, the link a booking mails to the account it made. The twin of the claim page: the GET only
 * reads whose account it is (a mail scanner's fetch must not spend the link); the one button spends it and the page loads
 * `/bookings` (a full load: the stores are per session). A dead link says so, with Log in to `/bookings`.
 */
export function OpenBookingsView({ state, onOpen, onRetry }: { state: OpenState; onOpen: () => void; onRetry: () => void }) {
  return (
    <Card>
      {state.kind === "loading" && <p role="status" className="text-sm text-slate-300">{W.checking}</p>}
      {state.kind === "ready" && (
        <>
          <p className="text-base text-slate-100">{W.openLead(state.name)}</p>
          {state.signedInAs !== null &&<p className="text-sm text-slate-400">{W.signedInAs(state.signedInAs, state.name)}</p>}
          <button type="button" className={PRIMARY} onClick={onOpen} disabled={state.sending}>{state.sending ? W.opening : W.openButton}</button>
          <ErrorLine>{state.error}</ErrorLine>
        </>
      )}
      {state.kind === "gone" && (
        <>
          <ErrorLine>{state.error}</ErrorLine>
          <Link className={`${LINK} text-sm`} href={loginHref("/bookings")}>{W.logIn}</Link>
        </>
      )}
      {state.kind === "failed" && (
        <>
          <ErrorLine>{state.error}</ErrorLine>
          <button type="button" className={SECONDARY} onClick={onRetry}>{W.tryAgain}</button>
        </>
      )}
    </Card>
  );
}

export default function OpenBookings({ token }: { token: string }) {
  const { account, loaded } = useAccount();
  const [state, setState] = useState<OpenState>({ kind: "loading" });
  // the GET once per mount (React runs effects twice in development); Try again asks again
  const asked = useRef(false);

  const peek = useCallback(async () => {
    setState({ kind: "loading" });
    const r = await fetchBookingLink(token);
    if (r.ok) setState({ kind: "ready", name: r.name, signedInAs: null, sending: false, error: null });
    else setState(r.code === "gone" ? { kind: "gone", error: r.error } : { kind: "failed", error: r.error });
  }, [token]);

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void peek();
  }, [peek]);

  const open = async () => {
    if (state.kind !== "ready" || state.sending) return;
    setState({ ...state, sending: true, error: null });
    const r = await postBookingLink(token);
    if (r.ok) return window.location.replace(r.next);
    setState(r.code === "gone" ? { kind: "gone", error: r.error } : { ...state, sending: false, error: r.error });
  };

  // who is logged in here now: the button waits for the session read, so it is said before the press, never after it
  const shown: OpenState = state.kind !== "ready" ? state : loaded ? { ...state, signedInAs: account ? account.name : null } : { kind: "loading" };
  return <OpenBookingsView state={shown} onOpen={() => void open()} onRetry={() => void peek()} />;
}
