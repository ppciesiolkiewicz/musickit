"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { Button, toast } from "@/components/ui";
import { useAccount } from "@/features/account/useAccount";
import { fetchSetup, postPhoto, putPage, type SetupAnswer } from "../client";
import { suggestHandle } from "../model/page";
import type { PageSettings } from "../model/types";
import { PAGE_WORDS as W } from "../model/words";
import { draftOf, emptyDraft, partDiffers, withPart, type PageDraft } from "./PageSettings";
import { ProfileView, squarePhoto } from "./Profile";
import { errorLine } from "./parts";

type Busy = { busy: boolean; error: string | null };

const deviceZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

/**
 * A teacher's photo, bio, styles, levels and tags on Profile in Your account: the booking page's Profile tab
 * (`ProfileView`) on its own, with its own load and save. Nothing for an account without students. The same fields as
 * `/booking`'s Profile tab; a first save makes the booking page with a handle from the name (switched off), as that tab does.
 */
export default function AboutEditor() {
  const { account, loaded, can } = useAccount();
  const teacher = loaded && !!account && can("students");
  const [page, setPage] = useState<PageSettings | null | undefined>(undefined);
  const [failed, setFailed] = useState<string | null>(null);
  const [draft, setDraft] = useState<PageDraft>(emptyDraft);
  const [save, setSave] = useState<Busy>({ busy: false, error: null });
  const [photo, setPhoto] = useState<Busy>({ busy: false, error: null });
  const [asked, setAsked] = useState(0);
  /** a first visit's draft as it opened, so the Save bar shows only once something is typed */
  const [first, setFirst] = useState<PageDraft | null>(null);
  const name = account?.name ?? "";

  useEffect(() => {
    if (!teacher) return;
    let live = true;
    fetchSetup().then((r) => {
      if (!live) return;
      if (!r.ok) return setFailed(r.error);
      setFailed(null);
      setPage(r.page);
      const d = r.page ? draftOf(r.page) : { ...emptyDraft(), handle: suggestHandle(name) };
      setDraft(d);
      setFirst(r.page ? null : d);
    });
    return () => {
      live = false;
    };
  }, [teacher, asked, name]);

  if (!teacher) return null;
  if (failed) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p role="alert" className={errorLine}>{failed}</p>
        <Button size="sm" onClick={() => { setFailed(null); setAsked((n) => n + 1); }}><Icon name="rotate-ccw" size={12} />{W.tryAgain}</Button>
      </div>
    );
  }
  if (page === undefined) return <p className="text-sm text-slate-500">{W.loading}</p>;

  /** Sends a change; on success the saved page (and the draft's own fields, when `reset`) take the answer. */
  const run = async (call: Promise<SetupAnswer>, set: (s: Busy) => void, reset = false): Promise<boolean> => {
    set({ busy: true, error: null });
    const r = await call;
    if (!r.ok) {
      set({ busy: false, error: r.error });
      return false;
    }
    setPage(r.page);
    if (r.page) setFirst(null);
    if (r.page && (reset || !page)) setDraft((d) => (reset ? draftOf(r.page!) : withPart("profile", draftOf(r.page!), d)));
    set({ busy: false, error: null });
    return true;
  };
  const saved = page ? { ...draftOf(page), enabled: page.enabled, photoUrl: page.photoUrl } : null;

  return (
    <ProfileView
      page={page}
      draft={draft}
      onChange={(d) => { setDraft(d); setSave((s) => ({ ...s, error: null })); }}
      onSave={() => {
        const fields = page ? withPart("profile", draftOf(page), draft) : draft;
        void run(putPage({ ...fields, enabled: page?.enabled ?? false, photoUrl: page?.photoUrl ?? null, zone: deviceZone() }), setSave, true).then((ok) => ok && toast(W.profileSaved));
      }}
      onDiscard={() => page && setDraft(withPart("profile", draft, draftOf(page)))}
      busy={save.busy}
      error={save.error}
      photo={photo}
      onPhoto={async (file) => {
        setPhoto({ busy: true, error: null });
        const blob = await squarePhoto(file);
        if (!blob) return setPhoto({ busy: false, error: W.photoUnread });
        await run(postPhoto(blob, deviceZone()), setPhoto);
      }}
      onRemovePhoto={() => saved && void run(putPage({ ...saved, photoUrl: null }), setPhoto)}
      changed={page ? partDiffers("profile", draft, draftOf(page)) : !!first && partDiffers("profile", draft, first)}
      bare
    />
  );
}
