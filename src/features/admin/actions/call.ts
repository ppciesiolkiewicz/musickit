/** A JSON call from an admin page to its route, with a 30 s limit; never throws. */
export async function call(url: string, init?: RequestInit): Promise<{ ok: boolean; body: Record<string, unknown> }> {
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(30_000), headers: { "content-type": "application/json" }, ...init });
    return { ok: res.ok, body: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  } catch {
    return { ok: false, body: { error: "Couldn't reach the server. Check your connection and try again." } };
  }
}

export const errorIn = (r: { body: Record<string, unknown> }): string => (typeof r.body.error === "string" ? r.body.error : "Something went wrong. Reload the page and try again.");

export const BTN = "inline-flex cursor-pointer items-center rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:cursor-default disabled:opacity-50";
export const DANGER = "inline-flex cursor-pointer items-center rounded-lg border border-rose-500/60 bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-100 hover:bg-rose-500/25 disabled:cursor-default disabled:opacity-50";
