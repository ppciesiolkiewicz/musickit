import Link from "next/link";
import RefundButton from "../actions/RefundButton";
import { money } from "../overview/model";
import type { Transactions } from "./model";

const CARD = "rounded-lg border border-slate-700 bg-slate-900/40 p-4";
const H2 = "text-sm font-semibold text-slate-100";
const LINK = "text-sky-300 underline-offset-2 hover:underline";

/** Paid invoices (who, plan, how much, when), each with Refund, and how many accounts sit on each plan. */
export default function TransactionsView({ view }: { view: Transactions }) {
  const total = view.plans.reduce((n, p) => n + p.count, 0);
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <section aria-label="Accounts by plan" className={CARD}>
        <h2 className={H2}>Accounts by plan</h2>
        <p className="mt-1 text-sm text-slate-400">{total === 1 ? "1 account" : `${total} accounts`} in all.</p>
        <table className="mt-3 w-full text-sm">
          <tbody>
            {view.plans.map((p) => (
              <tr key={p.key || "none"} className="border-b border-slate-800 last:border-b-0">
                <th scope="row" className="py-1.5 text-left font-normal text-slate-300">{p.label}</th>
                <td data-plan-count={p.key || "none"} className="py-1.5 text-right font-semibold tabular-nums text-slate-100">{p.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-label="Payments" className={CARD}>
        <h2 className={H2}>Payments</h2>
        <p data-stat="paid-totals" className="mt-1 text-sm text-slate-400">
          {view.rows.length === 1 ? "1 payment" : `${view.rows.length} payments`}
          {view.totals.length ? ` · ${view.totals.map((t) => money(t.cents, t.currency)).join(" + ")} in all` : ""}
        </p>
        {view.rows.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">No payments yet. A payment shows here once someone pays for a plan.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-400">
                <tr className="border-b border-slate-700">
                  <th scope="col" className="py-2 pr-3 font-semibold">Paid on</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Account</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Plan</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Billing</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Amount</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Invoice</th>
                  <th scope="col" className="py-2 font-semibold"><span className="sr-only">Refund</span></th>
                </tr>
              </thead>
              <tbody>
                {view.rows.map((r) => (
                  <tr key={r.id} data-transaction={r.id} className="border-b border-slate-800 align-top">
                    <td className="py-2 pr-3 whitespace-nowrap tabular-nums text-slate-300">{r.paidAt.toISOString().slice(0, 10)}</td>
                    <td className="py-2 pr-3">
                      {r.userId ? (
                        <Link href={`/admin/admin/users/${r.userId}`} className={LINK}>{r.who || r.email}</Link>
                      ) : (
                        <span className="text-slate-400">{r.who}</span>
                      )}
                      {r.email && <div className="text-xs text-slate-400">{r.email}</div>}
                    </td>
                    <td className="py-2 pr-3 text-slate-300">{r.planName}</td>
                    <td className="py-2 pr-3 text-slate-300">
                      {r.billing}
                      {r.reason && <div className="text-xs text-slate-400">{r.reason}</div>}
                    </td>
                    <td className="py-2 pr-3 text-right font-semibold tabular-nums text-slate-100">{r.amount}</td>
                    <td className="py-2 pr-3 text-slate-300">
                      {r.invoiceUrl ? (
                        <a href={r.invoiceUrl} target="_blank" rel="noreferrer" className={LINK}>{r.number ?? "Invoice"}</a>
                      ) : (
                        r.number ?? ""
                      )}
                    </td>
                    <td className="py-2">
                      <RefundButton invoiceId={r.id} amount={r.amount} refundedAt={r.refundedAt?.toISOString() ?? null} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500">A trial&apos;s first invoice is for 0, so it isn&apos;t listed.</p>
      </section>
    </div>
  );
}
