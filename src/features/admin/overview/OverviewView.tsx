import Link from "next/link";
import type { ReactNode } from "react";
import { ADMIN_WORDS } from "@/features/booking/model/words";
import { money, type Count, type Money, type Overview } from "./model";

const CARD = "rounded-lg border border-slate-700 bg-slate-900/40 p-4";
const H2 = "text-sm font-semibold text-slate-100";
const H3 = "mt-4 text-xs font-semibold uppercase tracking-wide text-slate-400";
const LINK = "text-sky-300 underline-offset-2 hover:underline";

const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/** One number with its label; `stat` names it for the tests. */
function Stat({ label, stat, children }: { label: string; stat: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-slate-800 py-1.5 last:border-b-0">
      <dt className="min-w-0 text-sm text-slate-300">{label}</dt>
      <dd data-stat={stat} className="shrink-0 text-right text-sm font-semibold tabular-nums text-slate-100">
        {children}
      </dd>
    </div>
  );
}

function Counts({ rows, stat, empty }: { rows: Count[]; stat: string; empty: string }) {
  if (!rows.length) return <p className="mt-1 text-sm text-slate-400">{empty}</p>;
  return (
    <dl className="mt-1">
      {rows.map((r) => (
        <Stat key={r.key} label={r.label} stat={`${stat}-${r.key}`}>
          {r.count}
        </Stat>
      ))}
    </dl>
  );
}

const sums = (rows: Money[]) => (rows.length ? rows.map((m) => money(m.cents, m.currency)).join(" + ") : money(0, "AUD"));

function Card({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <section aria-label={title} className={`${CARD} ${wide ? "md:col-span-2" : ""}`}>
      <h2 className={H2}>{title}</h2>
      {children}
    </section>
  );
}

/** The business at a glance: accounts, money, use, the inbox, teachers and sign-ups by week. Read-only. */
export default function OverviewView({ o }: { o: Overview }) {
  const most = Math.max(1, ...o.signUps.map((w) => w.count));
  const teachers = o.teachers.list.slice(0, 10);
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <Card title="Accounts">
        <dl className="mt-2">
          <Stat label="All accounts" stat="accounts-total">{o.accounts.total}</Stat>
          <Stat label="New in the last 7 days" stat="accounts-week">{o.accounts.week}</Stat>
          <Stat label="New in the last 30 days" stat="accounts-month">{o.accounts.month}</Stat>
          <Stat label="Still in setup, with no plan chosen" stat="accounts-setup">{o.accounts.inSetup}</Stat>
        </dl>
        <h3 className={H3}>By role</h3>
        <Counts rows={o.accounts.byRole} stat="role" empty="No accounts yet." />
        <h3 className={H3}>By plan</h3>
        <Counts rows={o.accounts.byPlan} stat="plan" empty="No account has chosen a plan yet." />
        <p className="mt-3 text-sm">
          <Link href="/admin/admin/users" className={LINK}>Users</Link>
        </p>
      </Card>

      <Card title="Money">
        <h3 className={H3}>Subscriptions</h3>
        <Counts rows={o.subscriptions} stat="subscription" empty="" />
        <h3 className={H3}>Subscription payments</h3>
        <dl className="mt-1">
          <Stat label={`Last 30 days · ${count(o.payments.monthCount, "payment", "payments")}`} stat="payments-month">{sums(o.payments.month)}</Stat>
          <Stat label={`All time · ${count(o.payments.allCount, "payment", "payments")}`} stat="payments-all">{sums(o.payments.all)}</Stat>
        </dl>
        <h3 className={H3}>{ADMIN_WORDS.label}</h3>
        <dl className="mt-1">
          <Stat label="Sold" stat="lessons-sold">{o.lessons.sold}</Stat>
          <Stat label="Sold in the last 30 days" stat="lessons-month">{o.lessons.soldMonth}</Stat>
          <Stat label="Paid for them" stat="lessons-paid">{sums(o.lessons.paid)}</Stat>
          <Stat label="Refund owed" stat="lessons-owed">{o.lessons.refundOwed}</Stat>
          <Stat label="Refunded" stat="lessons-refunded">{o.lessons.refunded}</Stat>
        </dl>
        <p className="mt-3 text-sm">
          <Link href="/admin/admin/bookings" className={LINK}>{ADMIN_WORDS.label}</Link>
        </p>
      </Card>

      <Card title="Use">
        <dl className="mt-2">
          <Stat label="Seen in the last 7 days" stat="seen-week">{o.use.seenWeek}</Stat>
          <Stat label="Seen in the last 30 days" stat="seen-month">{o.use.seenMonth}</Stat>
          <Stat label="Practiced in the last 7 days" stat="practiced-week">{o.use.practisedWeek}</Stat>
          <Stat label="Practiced in the last 30 days" stat="practiced-month">{o.use.practisedMonth}</Stat>
          <Stat label="Accounts with a plan running" stat="plans-running">{o.use.running}</Stat>
        </dl>
        <p className="mt-3 text-xs text-slate-400">
          Seen counts an account that opened the app while logged in. Practiced counts one that rated an exercise or ran the day timer.
        </p>
        <h3 className={H3}>Inbox</h3>
        <dl className="mt-1">
          <Stat label="Open messages" stat="inbox-open">{o.inbox.open}</Stat>
          <Stat label="Waiting for our reply" stat="inbox-waiting">{o.inbox.waiting}</Stat>
        </dl>
        <p className="mt-3 text-sm">
          <Link href="/admin/admin/messages" className={LINK}>Messages</Link>
        </p>
      </Card>

      <Card title="Teachers">
        <dl className="mt-2">
          <Stat label="Teachers" stat="teachers">{o.teachers.count}</Stat>
          <Stat label="Teachers with students" stat="teachers-with-students">{o.teachers.withStudents}</Stat>
          <Stat label="Students with a teacher" stat="students-taught">{o.teachers.students}</Stat>
        </dl>
        <h3 className={H3}>Students per teacher</h3>
        {teachers.length ? (
          <ul className="mt-1">
            {teachers.map((t) => (
              <li key={t.id} className="flex items-baseline justify-between gap-3 border-b border-slate-800 py-1.5 text-sm last:border-b-0">
                <Link href={`/admin/admin/users/${t.id}`} className={`min-w-0 break-words ${LINK}`}>{t.name || "No name"}</Link>
                <span className="shrink-0 tabular-nums text-slate-100">{count(t.students, "student", "students")}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-slate-400">No teacher has added a student yet.</p>
        )}
        {o.teachers.list.length > teachers.length && (
          <p className="mt-2 text-xs text-slate-400">The 10 teachers with the most students, of {o.teachers.list.length}.</p>
        )}
      </Card>

      <Card title="Sign-ups by week" wide>
        <p className="mt-1 text-xs text-slate-400">New accounts in each of the last 12 weeks. A week starts on Monday.</p>
        <ol className="mt-3 space-y-1">
          {o.signUps.map((w) => (
            <li key={w.weekOf} data-week={w.weekOf} className="flex items-center gap-3 text-sm">
              <span className="w-24 shrink-0 tabular-nums text-slate-400">{w.weekOf}</span>
              <span className="h-3 min-w-0 flex-1 overflow-hidden rounded-sm bg-slate-800" aria-hidden>
                <span className="block h-full rounded-sm bg-sky-400/80" style={{ width: `${(w.count / most) * 100}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right font-semibold tabular-nums text-slate-100">{w.count}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
