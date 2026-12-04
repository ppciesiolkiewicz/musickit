import type { RunRecord, RunSummary } from "../model/history";

/** The page's side of /api/dev: kept out of the components so editing them stays a hot update, not a reload. */

const TIMEOUT_MS = 15_000;

/** The past runs, newest first; [] when the history can't be read. */
export async function fetchRuns(): Promise<RunSummary[]> {
  try {
    return ((await (await fetch("/api/dev/history", { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) })).json()) as { runs: RunSummary[] }).runs ?? [];
  } catch {
    return [];
  }
}

/** One run, whole; null when there is no such run. Throws when the server can't be reached or doesn't answer in time. */
export async function fetchRun(id: string): Promise<RunRecord | null> {
  const res = await fetch(`/api/dev/history/${encodeURIComponent(id)}`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  return res.ok ? ((await res.json()) as RunRecord) : null;
}

export async function post(url: string, body: unknown): Promise<RunRecord> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json as RunRecord;
}
