"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Icon, { type IconName } from "@/components/Icon";
import { useAccount } from "@/features/account/useAccount";
import { ErrorLine, FIELD, LABEL, PRIMARY, SECONDARY, errorOf, send } from "@/features/account/ui/parts";
import MessageText from "./MessageText";

/** The Feedback page: the profile menu's Send feedback and the beta line on /account link here. */
export const FEEDBACK_HREF = "/feedback";

export type FeedbackTab = "send" | "messages";
const TABS: { id: FeedbackTab; label: string; icon: IconName }[] = [
  { id: "send", label: "Send feedback", icon: "pencil" },
  { id: "messages", label: "Messages", icon: "message-circle" },
];

type ThreadItem = { id: string; lastAt: string; preview: string; unread: boolean };
type Msg = { fromAdmin: boolean; body: string; at: string };

const THREAD_POLL = 20_000;
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Puts the tab and the open thread in the address, so a reload or a shared link opens the same place. */
function setAddress(tab: FeedbackTab, thread: string | null) {
  const url = new URL(window.location.href);
  url.searchParams.delete("tab");
  url.searchParams.delete("thread");
  if (thread) url.searchParams.set("thread", thread);
  else if (tab === "messages") url.searchParams.set("tab", "messages");
  window.history.replaceState(null, "", url);
}

/**
 * /feedback, signed-in users only (LoginGuard sends others to log in), in two tabs. Send feedback: a message box whose
 * Send feedback starts a new thread with us (`POST /api/me/messages`, `newThread`, source `feedback-page`). Messages:
 * the user's threads with us, each with our replies and a box to answer. `?thread=<id>` opens Messages on that thread
 * (the email we send with a reply links there, `server/mail.ts`); `?tab=messages` opens Messages on the newest.
 */
export default function FeedbackPage({ initialTab, initialThread }: { initialTab: FeedbackTab; initialThread: string | null }) {
  const { account, loaded } = useAccount();
  const [tab, setTab] = useState<FeedbackTab>(initialThread ? "messages" : initialTab);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!account) return;
    let live = true;
    void send("/api/me/messages?count=1", "GET").then((r) => {
      if (live && r.ok && typeof r.body.unread === "number") setUnread(r.body.unread);
    });
    return () => {
      live = false;
    };
  }, [account, tab]);

  if (!loaded || !account) return <p className="text-sm text-slate-400">Loading…</p>;

  const onTab = (t: FeedbackTab) => {
    setTab(t);
    setAddress(t, null);
  };

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div role="tablist" aria-label="Feedback" className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-slate-950/40 p-1 sm:max-w-md">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`feedback-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="feedback-panel"
            onClick={() => onTab(t.id)}
            className={`flex min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm leading-tight transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${tab === t.id ? "metal-btn bg-sky-500/20 text-sky-100" : "text-slate-400 hover:text-slate-200"}`}
          >
            <Icon name={t.icon} size={14} className="shrink-0" />
            <span className="min-w-0 truncate">{t.label}</span>
            {t.id === "messages" && unread > 0 && <span aria-label="New reply" className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="feedback-panel" aria-labelledby={`feedback-tab-${tab}`}>
        {tab === "send" ? <SendFeedback /> : <Conversations initialThread={initialThread} onRead={() => setUnread((n) => Math.max(0, n - 1))} />}
      </div>
    </div>
  );
}

function SendFeedback() {
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return setError("Write what happened, then press Send feedback.");
    setState("sending");
    setError(null);
    const r = await send("/api/me/messages", "POST", { body: message, context: { source: "feedback-page" }, newThread: true });
    if (!r.ok) {
      setState("idle");
      return setError(errorOf(r));
    }
    setMessage("");
    setState("sent");
  };

  return (
    <section aria-label="Send feedback" className="flex max-w-xl flex-col gap-3">
      <p className="text-sm text-slate-400">
        Something broken, confusing or missing? Tell us what happened and on which page. We read every message. Our
        reply shows under Messages, and we email it to the address you log in with.
      </p>
      {state === "sent" ? (
        <div className="flex flex-col gap-2">
          <p role="status" className="text-sm text-emerald-300">Feedback sent. Our reply will show under Messages, and we&apos;ll email it to you.</p>
          <button type="button" className={`${SECONDARY} sm:w-auto sm:self-start`} onClick={() => setState("idle")}>Send more feedback</button>
        </div>
      ) : (
        <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-2">
          <label htmlFor="feedback-message" className={`${LABEL} sr-only`}>Your feedback</label>
          <textarea
            id="feedback-message"
            className={`${FIELD} resize-y`}
            rows={6}
            maxLength={4000}
            value={message}
            placeholder="What happened, and on which page?"
            onChange={(e) => {
              setMessage(e.target.value);
              setError(null);
            }}
            aria-invalid={!!error}
            aria-describedby={error ? "feedback-error" : undefined}
          />
          <ErrorLine id="feedback-error">{error}</ErrorLine>
          <button type="submit" disabled={state === "sending"} className={`${PRIMARY} sm:w-auto sm:self-start sm:px-8`}>
            {state === "sending" ? "Sending…" : "Send feedback"}
          </button>
        </form>
      )}
    </section>
  );
}

/** The Messages tab: the user's threads on the left, the open one on the right (one at a time on a phone). */
function Conversations({ initialThread, onRead }: { initialThread: string | null; onRead: () => void }) {
  const [threads, setThreads] = useState<ThreadItem[] | null>(null);
  const [current, setCurrent] = useState<string | null>(initialThread);
  const [messages, setMessages] = useState<Msg[] | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const loadThread = useCallback(
    async (id: string) => {
      const r = await send(`/api/me/messages?thread=${encodeURIComponent(id)}`, "GET");
      if (!r.ok) return setError(errorOf(r));
      setMessages(r.body.messages as Msg[]);
      const read = await send("/api/me/messages/read", "POST", { threadId: id });
      if (read.ok)
        setThreads((ts) => {
          if (ts?.some((t) => t.id === id && t.unread)) onRead();
          return ts?.map((t) => (t.id === id ? { ...t, unread: false } : t)) ?? ts;
        });
    },
    [onRead],
  );

  // the threads, then the one in the address or, on a wide screen, the newest
  useEffect(() => {
    let live = true;
    void send("/api/me/messages", "GET").then(async (r) => {
      if (!live) return;
      if (!r.ok) return setError(errorOf(r));
      const ts = r.body.threads as ThreadItem[];
      setThreads(ts);
      const first = initialThread ?? (window.matchMedia("(min-width: 768px)").matches ? ts[0]?.id : undefined);
      if (first) {
        setCurrent(first);
        await loadThread(first);
      }
    });
    return () => {
      live = false;
    };
  }, [initialThread, loadThread]);

  // new replies while a thread is open
  useEffect(() => {
    if (!current) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void loadThread(current);
    }, THREAD_POLL);
    return () => clearInterval(id);
  }, [current, loadThread]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  const open = async (id: string) => {
    setCurrent(id);
    setMessages(null);
    setError(null);
    setAddress("messages", id);
    await loadThread(id);
  };

  const back = () => {
    setCurrent(null);
    setError(null);
    setAddress("messages", null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!current) return;
    if (!text.trim()) return setError("Write your answer, then press Send.");
    setSending(true);
    setError(null);
    const r = await send("/api/me/messages", "POST", { body: text, context: { source: "feedback-page" }, threadId: current });
    setSending(false);
    if (!r.ok) return setError(errorOf(r));
    setText("");
    await loadThread(current);
  };

  if (threads === null) return error ? <ErrorLine id="messages-error">{error}</ErrorLine> : <p className="text-sm text-slate-400">Loading…</p>;
  if (threads.length === 0 && !current)
    return <p className="text-sm text-slate-400">No messages yet. What you send us, and our replies, show here.</p>;

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <ul aria-label="Your messages" className={`flex-col divide-y divide-slate-800 self-start rounded-xl border border-slate-800 ${current ? "hidden md:flex" : "flex"}`}>
        {threads.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => void open(t.id)} aria-current={t.id === current} className={`flex w-full cursor-pointer flex-col gap-0.5 px-4 py-3 text-left hover:bg-slate-800/60 ${t.id === current ? "bg-slate-800/80" : ""}`}>
              <span className="flex items-center gap-2 text-sm text-slate-200">
                {t.unread && <span aria-label="New reply" className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />}
                <span className="truncate">{t.preview}</span>
              </span>
              <span className="text-xs text-slate-500">{when(t.lastAt)}</span>
            </button>
          </li>
        ))}
      </ul>

      {current ? (
        <section aria-label="Conversation" className="metal-panel flex flex-col rounded-2xl border border-slate-800 bg-slate-900/60">
          <header className="flex items-center gap-2 border-b border-slate-800 px-4 py-2 md:hidden">
            <button type="button" onClick={back} className="flex cursor-pointer items-center gap-1 rounded-md p-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-slate-200">
              <Icon name="chevron-left" size={16} /> All messages
            </button>
          </header>
          <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto px-4 py-3">
            {messages === null && !error && <p className="text-sm text-slate-400">Loading…</p>}
            {messages?.map((m, i) => (
              <div key={i} className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${m.fromAdmin ? "self-start bg-slate-800 text-slate-100" : "self-end bg-sky-500/20 text-sky-50"}`}>
                <MessageText body={m.body} bold={m.fromAdmin} />
                <p className="mt-1 text-[11px] text-slate-500">{m.fromAdmin ? "attunr" : "You"} · {when(m.at)}</p>
              </div>
            ))}
            <div ref={end} />
          </div>
          {messages !== null && (
            <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-2 border-t border-slate-800 px-4 py-3">
              <label htmlFor="answer-text" className="sr-only">Your answer</label>
              <textarea
                id="answer-text"
                rows={3}
                maxLength={4000}
                value={text}
                placeholder="Write your answer"
                onChange={(e) => {
                  setText(e.target.value);
                  setError(null);
                }}
                aria-invalid={!!error}
                aria-describedby={error ? "answer-error" : undefined}
                className={`${FIELD} resize-y`}
              />
              <ErrorLine id="answer-error">{error}</ErrorLine>
              <button type="submit" disabled={sending} className={`${PRIMARY} sm:w-auto sm:self-end sm:px-8`}>
                {sending ? "Sending…" : "Send"}
              </button>
            </form>
          )}
          {messages === null && error && <div className="px-4 pb-3"><ErrorLine id="answer-error">{error}</ErrorLine></div>}
        </section>
      ) : (
        <p className="hidden text-sm text-slate-400 md:block">Choose a message on the left to read it.</p>
      )}
    </div>
  );
}
