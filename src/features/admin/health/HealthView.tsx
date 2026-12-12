import Link from "next/link";
import RowActions from "../actions/RowActions";
import { LEVEL_LABEL, tally, type Check, type Level } from "./model";

const BADGE: Record<Level, string> = {
  ok: "border-emerald-500/40 bg-emerald-500/10 text-emerald-200",
  warn: "border-amber-500/50 bg-amber-500/10 text-amber-200",
  fail: "border-rose-500/50 bg-rose-500/10 text-rose-200",
};
const EDGE: Record<Level, string> = { ok: "border-slate-700", warn: "border-amber-500/40", fail: "border-rose-500/50" };

/** How many rows a check lists before it says how many more there are. */
const SHOWN = 20;

function Row({ check, stripeTest }: { check: Check; stripeTest: boolean }) {
  const rows = check.rows.slice(0, SHOWN);
  return (
    <li data-check={check.id} data-level={check.level} className={`rounded-lg border bg-slate-900/40 p-4 ${EDGE[check.level]}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={`no-chrome shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${BADGE[check.level]}`}>{LEVEL_LABEL[check.level]}</span>
        <h2 className="min-w-0 text-sm font-semibold text-slate-100">{check.title}</h2>
      </div>
      <p className="mt-2 break-words text-sm text-slate-200">{check.found}</p>
      {check.todo && <p className="mt-1 break-words text-sm text-slate-400">{check.todo}</p>}
      {rows.length > 0 && (
        <ul className="mt-3 border-t border-slate-800">
          {rows.map((r, i) => (
            <li key={i} className="flex flex-col gap-x-4 border-b border-slate-800 py-1.5 text-sm sm:flex-row sm:items-baseline sm:justify-between">
              {r.href ? (
                <Link href={r.href} className="min-w-0 break-words text-sky-300 underline-offset-2 hover:underline">{r.text}</Link>
              ) : (
                <span className="min-w-0 break-words text-slate-100">{r.text}</span>
              )}
              <div className="flex min-w-0 flex-col sm:max-w-[60%] sm:items-end">
                {r.note && <span className="min-w-0 text-xs text-slate-400 sm:text-right">{r.note}</span>}
                {r.actions && r.actions.length > 0 && <RowActions actions={r.actions} stripeTest={stripeTest} />}
              </div>
            </li>
          ))}
        </ul>
      )}
      {check.rows.length > rows.length && <p className="mt-2 text-xs text-slate-400">And {check.rows.length - rows.length} more.</p>}
    </li>
  );
}

/**
 * The health checks, one row each: how it stands, what it found, what to do, and on a flagged row the buttons that deal
 * with it (`RowActions`). `stripeTest`: the server's Stripe key is a test key, so Open in Stripe goes to test mode.
 */
export default function HealthView({ checks, stripeTest = false }: { checks: Check[]; stripeTest?: boolean }) {
  return (
    <>
      <p data-tally className="mb-3 text-sm text-slate-400">{tally(checks)}</p>
      <ul className="space-y-3">
        {checks.map((c) => (
          <Row key={c.id} check={c} stripeTest={stripeTest} />
        ))}
      </ul>
    </>
  );
}
