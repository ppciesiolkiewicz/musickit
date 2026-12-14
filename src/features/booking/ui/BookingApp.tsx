"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/Icon";
import { Button, Modal, Notice, btn, onError, toast } from "@/components/ui";
import { accountsOpen } from "@/features/account/serverAccountStore";
import { useAccount } from "@/features/account/useAccount";
import { loginHref } from "@/lib/publicPaths";
import { deleteOffer, fetchSetup, postOffer, postPhoto, putAvailability, putOffer, putOfferOrder, putPage, type OfferInput, type SetupAnswer } from "../client";
import { localDate, type Availability } from "../model/availability";
import { suggestHandle } from "../model/page";
import type { Offer, TeacherSetup } from "../model/types";
import { PAGE_WORDS as W } from "../model/words";
import { AiPrompt } from "./AiPrompt";
import { AvailabilityEditorView, hasHours } from "./AvailabilityEditor";
import { primary } from "./parts";
import BookingsTab from "./BookingsList";
import { hoursBaseline, unsaved } from "./drafts";
import { DeleteOffer, OfferModal, OffersView } from "./OfferEditor";
import { PageSettingsView, draftOf, emptyDraft, sameDraft, withPart, type DraftPart, type PageDraft } from "./PageSettings";
import { ProfileView, squarePhoto } from "./Profile";

/** Who is looking: still unknown, a site without accounts, signed out, an account without students, a teacher. */
export type Access = "loading" | "no-accounts" | "logged-out" | "not-teacher" | "teacher";

/** The set-up as the page has it. */
export type SetupState = { kind: "loading" } | { kind: "error"; error: string } | { kind: "ready"; setup: TeacherSetup };

export const TABS = ["bookings", "availability", "profile", "page"] as const;
export type Tab = (typeof TABS)[number];
/** The set-up out of an answer, without its `ok`. */
const setupOf = (r: TeacherSetup): TeacherSetup => ({ page: r.page, offers: r.offers, availability: r.availability, canTakePayment: r.canTakePayment, aiChange: r.aiChange, outside: r.outside });

/** Each tab's icon, drawn before its name. */
const TAB_ICONS = { bookings: "calendar", availability: "clock", profile: "circle-user-round", page: "settings" } as const;

const isTab = (t: unknown): t is Tab => typeof t === "string" && (TABS as readonly string[]).includes(t);

const warn = <Icon name="alert-triangle" size={14} />;

/**
 * The page as drawn from its state, so tests draw every state without a server: who may see it, the set-up (loading,
 * failed with Try again), then the four tabs with `panel`, the chosen tab's content. On a phone the tabs sit two by two; wider, in one row, equal widths unless a name needs more.
 */
export function BookingView({ access, state, tab, onTab, onRetry, panel }: { access: Access; state: SetupState; tab: Tab; onTab: (t: Tab) => void; onRetry: () => void; panel: ReactNode }) {
  if (access === "loading") return <p className="text-sm text-slate-500">{W.loading}</p>;
  if (access === "no-accounts") return <p className="text-sm text-slate-300">{W.noAccounts}</p>;
  if (access === "logged-out") {
    return (
      <div className="flex flex-col items-start gap-3 text-sm text-slate-300">
        <p>{W.loggedOut}</p>
        <Link href={loginHref("/booking")} className={btn}>{W.logIn}</Link>
      </div>
    );
  }
  if (access === "not-teacher") {
    return (
      <div className="flex flex-col items-start gap-3 text-sm text-slate-300">
        <p>{W.notTeacher}</p>
        <Link href="/account/subscription" className={btn}>{W.changePlan}</Link>
      </div>
    );
  }
  if (state.kind === "loading") return <p className="text-sm text-slate-500">{W.loadingSetup}</p>;
  if (state.kind === "error") {
    return (
      <div className="flex flex-col items-start gap-3">
        <Notice tone="warn" icon={warn}>{state.error}</Notice>
        <Button onClick={onRetry}><Icon name="rotate-ccw" size={12} />{W.tryAgain}</Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label={W.tabsLabel} className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-slate-950/40 p-1 lg:grid-cols-[repeat(4,minmax(max-content,1fr))]">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" id={`booking-tab-${t}`} aria-selected={tab === t} aria-controls="booking-panel" onClick={() => onTab(t)}
            className={`flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm leading-tight transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${tab === t ? "metal-btn bg-sky-500/20 text-sky-100" : "text-slate-400 hover:text-slate-200"}`}><Icon name={TAB_ICONS[t]} size={14} className="shrink-0" /><span className="min-w-0 text-balance lg:whitespace-nowrap">{W.tabs[t]}</span></button>
        ))}
      </div>
      <div role="tabpanel" id="booking-panel" aria-labelledby={`booking-tab-${tab}`}>{panel}</div>
    </div>
  );
}

/** The device's time zone, or null when the browser doesn't say. */
function deviceZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/**
 * The teacher's `/booking`: loads the set-up (`GET /api/booking/page`), holds the tab in `?tab=`, one draft of the page's
 * own fields (the Profile and Booking page settings tabs each edit and save their part of it) and one of the hours. Each
 * tab saves with its own Save; the switch, the photo and the offers save at once. Leaving by a link with unsaved changes asks first, in a `Modal`.
 */
export default function BookingApp() {
  const router = useRouter();
  const { account, loaded, can } = useAccount();
  const access: Access = !loaded ? "loading" : !account ? (accountsOpen() ? "logged-out" : "no-accounts") : can("students") ? "teacher" : "not-teacher";
  const [state, setState] = useState<SetupState>({ kind: "loading" });
  // the browser-only values are read once, on the client; the server draws only "Loading…" before them
  const [tab, setTab] = useState<Tab | null>(() => {
    if (typeof window === "undefined") return null;
    const t = new URLSearchParams(window.location.search).get("tab");
    return isTab(t) ? t : null;
  });
  const [pageDraft, setPageDraft] = useState<PageDraft>(emptyDraft);
  const [avDraft, setAvDraft] = useState<Availability | null>(null);
  const [zone] = useState<string | null>(() => (typeof window === "undefined" ? null : deviceZone()));
  const [origin] = useState(() => (typeof window === "undefined" ? "" : window.location.origin));
  const [now, setNow] = useState(() => new Date());
  /** A first visit's draft as it opened, so an untouched one doesn't ask before leaving. */
  const [firstDraft, setFirstDraft] = useState<PageDraft | null>(null);
  /** A first visit's hours as they opened (the default hours in this device's zone), so they don't count as an edit. */
  const [firstAv, setFirstAv] = useState<Availability | null>(null);

  const [pageSave, setPageSave] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const [avSave, setAvSave] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const [toggle, setToggle] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const [photo, setPhoto] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const [offersState, setOffersState] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });
  const [editing, setEditing] = useState<Offer | "new" | null>(null);
  const [deleting, setDeleting] = useState<Offer | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [checking, setChecking] = useState<{ busy: boolean; error: string | null }>({ busy: false, error: null });

  const [asked, setAsked] = useState(0);
  const accountName = account?.name ?? "";
  useEffect(() => {
    if (access !== "teacher") return;
    let live = true;
    fetchSetup().then((r) => {
      if (!live) return;
      if (!r.ok) return setState({ kind: "error", error: r.error });
      const setup = setupOf(r);
      const device = deviceZone();
      setState({ kind: "ready", setup });
      setNow(new Date());
      if (setup.page) setPageDraft(draftOf(setup.page));
      else {
        const first = { ...emptyDraft(), handle: suggestHandle(accountName) };
        setFirstDraft(first);
        setPageDraft(first);
      }
      // a first visit's hours are in this device's zone until the first save
      const hours = setup.page || !device ? setup.availability : { ...setup.availability, zone: device };
      setAvDraft(hours);
      setFirstAv(setup.page ? null : hours);
      setTab((t) => t ?? (setup.page ? "bookings" : "page"));
    });
    return () => {
      live = false;
    };
  }, [access, asked, accountName]);

  const setup = state.kind === "ready" ? state.setup : null;
  const page = setup?.page ?? null;
  const hoursBase = setup ? hoursBaseline({ hasPage: !!page, savedAv: setup.availability, firstAv }) : null;
  const changes = setup && avDraft ? unsaved({ page, pageDraft, firstPageDraft: firstDraft, avDraft, savedAv: setup.availability, firstAv }) : null;
  const dirty = !!changes?.any;
  const hoursDirty = !!changes?.hours;

  /** Takes the set-up a save answered; a page made by this save (hours or a photo first) takes the untouched first draft's place. */
  const take = useCallback((next: TeacherSetup) => {
    if (!page && next.page) {
      if (firstDraft && sameDraft(pageDraft, firstDraft)) setPageDraft(draftOf(next.page));
      setFirstDraft(null);
    }
    setState({ kind: "ready", setup: next });
  }, [page, firstDraft, pageDraft]);

  // leaving with unsaved changes: a link asks in a Modal; closing or reloading the tab gets the browser's own question
  const dirtyRef = useRef(false);
  const hoursDirtyRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
    hoursDirtyRef.current = hoursDirty;
  }, [dirty, hoursDirty]);

  /** Takes a set-up that changed the saved hours (an AI change, Undo, a reload): the page's state and the hours draft. */
  const takeHours = useCallback((next: TeacherSetup) => {
    const s = setupOf(next);
    take(s);
    setAvDraft(s.availability);
  }, [take]);

  /**
   * Loads the saved hours again: an AI agent may have saved through its link while this page was open. With unsaved hand
   * edits the draft stays as it is (the Save bar then compares it with the new saved hours).
   */
  const reloadHours = useCallback(async (quiet: boolean) => {
    if (!quiet) setChecking({ busy: true, error: null });
    const r = await fetchSetup();
    if (!r.ok) {
      if (!quiet) setChecking({ busy: false, error: r.error });
      return;
    }
    if (hoursDirtyRef.current) take(setupOf(r));
    else takeHours(r);
    if (!quiet) setChecking({ busy: false, error: null });
  }, [take, takeHours]);


  // back on the tab (from the AI agent, most likely): load the saved hours again, when there are no unsaved edits to them
  const ready = state.kind === "ready";
  const reloadRef = useRef(reloadHours);
  useEffect(() => {
    reloadRef.current = reloadHours;
  }, [reloadHours]);
  useEffect(() => {
    if (!ready) return;
    const onBack = () => {
      if (document.visibilityState === "visible" && !hoursDirtyRef.current) void reloadRef.current(true);
    };
    window.addEventListener("focus", onBack);
    document.addEventListener("visibilitychange", onBack);
    return () => {
      window.removeEventListener("focus", onBack);
      document.removeEventListener("visibilitychange", onBack);
    };
  }, [ready]);
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      setLeaving(url.pathname + url.search + url.hash);
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  const chooseTab = (t: Tab) => {
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", t);
    window.history.replaceState(window.history.state, "", url);
  };

  const retry = () => {
    setState({ kind: "loading" });
    setAsked((n) => n + 1);
  };

  /** Runs a call, shows its error in `set`, and takes the set-up it answers. The error line, or null when it went through. */
  const run = async (call: Promise<SetupAnswer>, set: (s: { busy: boolean; error: string | null }) => void): Promise<string | null> => {
    set({ busy: true, error: null });
    const r = await call;
    if (!r.ok) {
      set({ busy: false, error: r.error });
      return r.error;
    }
    take(setupOf(r));
    set({ busy: false, error: null });
    return null;
  };

  if (!setup || !avDraft || !tab) {
    return <BookingView access={access} state={state.kind === "ready" ? { kind: "loading" } : state} tab="page" onTab={chooseTab} onRetry={retry} panel={null} />;
  }

  const today = localDate(now, setup.availability.zone);

  /** Saves one tab's fields over the saved page (the whole draft on a first visit, which makes the page). */
  const savePage = async (part: DraftPart) => {
    const fields = page ? withPart(part, draftOf(page), pageDraft) : pageDraft;
    const r = await run(putPage({ ...fields, enabled: page?.enabled ?? false, photoUrl: page?.photoUrl ?? null, zone: zone ?? undefined }), setPageSave);
    if (r === null) toast(W.pageSaved);
  };
  const discardPage = (part: DraftPart) => page && setPageDraft(withPart(part, pageDraft, draftOf(page)));
  const editPage = (d: PageDraft) => {
    setPageDraft(d);
    setPageSave((s) => ({ ...s, error: null }));
  };
  const savedFields = () => (page ? { ...draftOf(page), enabled: page.enabled, photoUrl: page.photoUrl } : null);
  const onToggle = (on: boolean) => {
    const saved = savedFields();
    if (saved) void run(putPage({ ...saved, enabled: on }), setToggle);
  };
  const onPhoto = async (file: File) => {
    setPhoto({ busy: true, error: null });
    const blob = await squarePhoto(file);
    if (!blob) return setPhoto({ busy: false, error: W.photoUnread });
    await run(postPhoto(blob, zone ?? setup.availability.zone), setPhoto);
  };
  const onRemovePhoto = () => {
    const saved = savedFields();
    if (saved) void run(putPage({ ...saved, photoUrl: null }), setPhoto);
  };
  const onCopyLink = () => {
    if (!page) return;
    navigator.clipboard.writeText(`${origin}/book/${page.handle}`).then(() => toast(W.copied), (e) => onError(e, W.copyFailed));
  };

  const saveOffer = (o: OfferInput) => run(editing && editing !== "new" ? putOffer(editing.id, o) : postOffer(o), () => {});
  const toggleOffer = (o: Offer, on: boolean) => {
    void run(putOffer(o.id, { kind: o.kind, name: o.name, description: o.description, lengths: o.lengths, lessons: o.lessons, pay: o.pay, once: o.once, enabled: on }), setOffersState);
  };
  const moveOffer = (i: number, by: -1 | 1) => {
    const ids = setup.offers.map((o) => o.id);
    [ids[i], ids[i + by]] = [ids[i + by], ids[i]];
    void run(putOfferOrder(ids), setOffersState);
  };
  const removeOffer = async () => {
    if (!deleting) return;
    // a failure shows under the offers, which the Modal no longer covers
    await run(deleteOffer(deleting.id), setOffersState);
    setDeleting(null);
  };

  const saveHours = async (): Promise<boolean> => {
    setAvSave({ busy: true, error: null });
    const r = await putAvailability(avDraft);
    if (!r.ok) {
      setAvSave({ busy: false, error: r.error });
      return false;
    }
    takeHours(r);
    setAvSave({ busy: false, error: null });
    toast(W.hoursSaved);
    return true;
  };

  const panel =
    tab === "bookings" ? (
      <BookingsTab zone={setup.availability.zone} now={now} pageOn={!!page?.enabled} />
    ) : tab === "availability" ? (
      <AvailabilityEditorView draft={avDraft} saved={hoursBase ?? setup.availability} outside={setup.outside} onChange={(av) => { setAvDraft(av); setAvSave((s) => ({ ...s, error: null })); }}
        onSave={() => void saveHours()} onDiscard={() => setAvDraft(hoursBase ?? setup.availability)} busy={avSave.busy} error={avSave.error} deviceZone={zone} lengths={setup.offers.flatMap((o) => o.lengths.map((l) => l.minutes))} now={now}
        askHow={!hasHours(setup.availability)}
        ai={({ open, onClose }) => <AiPrompt open={open} onClose={onClose} setup={setup} dirty={hoursDirty} origin={origin} deviceZone={zone} onTake={takeHours} onSaveHours={saveHours} onDiscardHours={() => setAvDraft(hoursBase ?? setup.availability)}
          checking={checking} onCheck={() => void reloadHours(false)} />} />
    ) : tab === "profile" ? (
      <ProfileView page={page} draft={pageDraft} onChange={editPage} onSave={() => void savePage("profile")} onDiscard={() => discardPage("profile")} busy={pageSave.busy} error={pageSave.error}
        photo={photo} onPhoto={(f) => void onPhoto(f)} onRemovePhoto={onRemovePhoto} />
    ) : (
      <PageSettingsView page={page} draft={pageDraft} offers={setup.offers} availability={setup.availability} today={today} origin={origin}
        onChange={editPage} onSave={() => void savePage("link")} onDiscard={() => discardPage("link")} busy={pageSave.busy} error={pageSave.error}
        onToggle={onToggle} toggle={toggle} onCopyLink={onCopyLink} onAddOffer={() => setEditing("new")} onOpenTab={chooseTab}
        offersPanel={<OffersView offers={setup.offers} busy={offersState.busy} error={offersState.error} onAdd={() => setEditing("new")} onEdit={setEditing} onToggle={toggleOffer} onMove={moveOffer} onDelete={setDeleting} />} />
    );

  return (
    <>
      <BookingView access={access} state={state} tab={tab} onTab={chooseTab} onRetry={retry} panel={panel} />
      {editing && <OfferModal offer={editing === "new" ? null : editing} canTakePayment={setup.canTakePayment} onSave={saveOffer} onClose={() => setEditing(null)} />}
      {deleting && <DeleteOffer offer={deleting} busy={offersState.busy} onDelete={() => void removeOffer()} onClose={() => setDeleting(null)} />}
      {leaving && (
        <Modal title={W.leaveTitle} narrow onClose={() => setLeaving(null)}>
          <p className="mb-4 text-sm text-slate-300">{W.leaveBody}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => { dirtyRef.current = false; router.push(leaving); }}>{W.leave}</Button>
            <Button className={primary} onClick={() => setLeaving(null)}>{W.stay}</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
