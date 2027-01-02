"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Icon from "@/components/Icon";
import { useAccount } from "@/features/account/useAccount";
import { send } from "@/features/account/ui/parts";
import { FEEDBACK_HREF } from "./FeedbackPage";

const COUNT_POLL = 60_000;

/**
 * The nav's chat icon: signed-in users only. Opens the Messages tab of /feedback (the newest thread). An amber dot
 * marks a reply not yet read, checked on load and every minute while the tab is visible.
 */
export default function MessagesLink({ className = "" }: { className?: string }) {
  const { account, loaded } = useAccount();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const show = loaded && !!account;
  const here = pathname === FEEDBACK_HREF;

  useEffect(() => {
    if (!show) return;
    let live = true;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      void send("/api/me/messages?count=1", "GET").then((r) => {
        if (live && r.ok && typeof r.body.unread === "number") setUnread(r.body.unread);
      });
    };
    check();
    const id = setInterval(check, COUNT_POLL);
    return () => {
      live = false;
      clearInterval(id);
    };
    // the Feedback page marks threads read: check again on leaving it
  }, [show, here]);

  if (!show) return null;

  return (
    <Link
      href={`${FEEDBACK_HREF}?tab=messages`}
      aria-label={unread ? "Messages, new reply" : "Messages"}
      title="Messages"
      aria-current={here ? "page" : undefined}
      className={`relative flex h-8 w-8 after:absolute after:-inset-1 after:content-[''] items-center justify-center rounded-full border bg-slate-900/70 text-sky-400 backdrop-blur transition hover:border-sky-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${here ? "border-sky-400 bg-sky-500/20" : "border-sky-500/45"} ${className}`}
    >
      <Icon name="message-circle" size={16} />
      {unread > 0 && !here && <span aria-hidden className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-900 bg-amber-400" />}
    </Link>
  );
}
