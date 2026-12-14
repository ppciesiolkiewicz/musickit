"use client";

import { useState } from "react";

/**
 * A download that waits for a tick: the checkbox (`accept`, what the reader agrees to, the disclaimer written above it)
 * has to be ticked before the button gives the file. Unticked, the button stays on the page, dimmed, and does nothing.
 */
export default function DownloadGate({ href, label, accept }: { href: string; label: string; accept: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="metal-panel flex flex-col gap-3 rounded-2xl p-4">
      <label className="flex cursor-pointer items-start gap-3 text-slate-200">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-1 size-4 shrink-0 accent-sky-400" />
        <span>{accept}</span>
      </label>
      {ok ? (
        <a href={href} download className="self-start rounded-full bg-sky-400 px-5 py-2 font-semibold text-slate-950 hover:bg-sky-300">
          {label}
        </a>
      ) : (
        <button type="button" disabled className="self-start cursor-not-allowed rounded-full bg-slate-700 px-5 py-2 font-semibold text-slate-400">
          {label}
        </button>
      )}
    </div>
  );
}
