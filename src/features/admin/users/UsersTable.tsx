import Link from "next/link";
import { ROLE_LABEL } from "@/features/account/model";
import Answers, { areaLabel } from "./Answers";
import DeleteUser from "./DeleteUser";
import PermissionTicks from "./PermissionTicks";
import type { SessionTimes, UserRow } from "@/features/account/server/repo";
import { migrateAnswers, type PlanAnswers } from "@/features/plan/intake/answers";
import type { PlanSummary } from "@/features/userData/server/repo";
import type { Reminder } from "@/features/reminders/model";

/** One account with what the users list shows beside it; `times`, `plan` and `reminder` are null when there is none. */
export interface UserListRow {
  user: UserRow;
  times: SessionTimes | null;
  plan: PlanSummary | null;
  reminder: Reminder | null;
  /** The name of the plan the account is on (Student, Teacher…); null before it chose one. */
  planName: string | null;
  /** The note of the invite it joined with: a join code ("INDIEAPPCIRCLE") or who the invite was for; null when it joined with none. */
  via: string | null;
}

const day = (d: Date) => d.toISOString().slice(0, 10);
const dayTime = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");
const times = (n: number) => (n === 1 ? "once" : `${n} times`);

/** "1 comment", "3 comments". */
const commentCount = (n: number) => (n === 1 ? "1 comment" : `${n} comments`);

/** The line under a user: the areas, the minutes a day, how often they finished the questionnaire, and how many comments there are to read. */
function summary(a: PlanAnswers | null, answered: number, comments: number): string {
  const said = comments > 0 ? [commentCount(comments)] : [];
  if (!a) return ["No questionnaire answers yet", ...said].join(" · ");
  return [a.areas.map(areaLabel).join(", "), `${a.minutes} min a day`, `answered ${times(answered)}`, ...said].join(" · ");
}

/** The plan the account is on, how it pays, when the plan stops and the invite or join code it joined with. */
function AccountPlan({ u, name, via }: { u: UserRow; name: string | null; via: string | null }) {
  const pays = u.subscriptionStatus ? `Stripe: ${u.subscriptionStatus}` : u.paymentExempt ? "free (had it before payments)" : "not paying";
  return (
    <div className="flex flex-col gap-0.5 text-xs">
      <span className="text-sm text-slate-100">{name ?? "None yet"}</span>
      {name && <span className="text-slate-400">{u.billing === "month" ? "monthly" : "yearly"} · {pays}</span>}
      {u.planEndsAt && <span className="text-slate-400">ends {day(u.planEndsAt)}</span>}
      {via && <span className="w-fit rounded bg-sky-900/60 px-1.5 py-0.5 text-sky-200">via {via}</span>}
    </div>
  );
}

/** A ticked or empty box that shows a consent and can't be changed here; `title` says since when. */
function Tick({ on, label, title }: { on: boolean; label: string; title: string }) {
  return (
    <label className="flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-300" title={title}>
      <input type="checkbox" className="h-3.5 w-3.5 accent-sky-400" checked={on} disabled readOnly />
      {label}
    </label>
  );
}

/** The consents the account gave on /account/setup or /account, ticked when given. Only the player can change them. */
function Consents({ u, r }: { u: UserRow; r: Reminder | null }) {
  const reminderOn = !!r?.enabled;
  return (
    <div className="flex flex-col gap-1">
      <Tick on={!!u.termsAcceptedAt} label="Terms of use" title={u.termsAcceptedAt ? `Agreed ${day(u.termsAcceptedAt)}, version ${u.termsVersion ?? "?"}` : "Not agreed yet"} />
      <Tick on={!!u.emailUpdatesAt} label="News and offers" title={u.emailUpdatesAt ? `Agreed ${day(u.emailUpdatesAt)}` : "Not agreed, or turned off"} />
      <Tick on={reminderOn} label="Daily reminder" title={r ? `${reminderOn ? "On" : "Off"}, ${r.time} ${r.zone}` : "Never set up"} />
    </div>
  );
}

/** The account's details folded under its row: last log-in, consents with their dates, the reminder's time. */
function Details({ u, t, r }: { u: UserRow; t: SessionTimes | null; r: Reminder | null }) {
  const lines: [string, string][] = [
    ["Last log-in", t ? `${dayTime(t.lastLogin)} UTC` : "none: logged out everywhere, or never logged in"],
    ["Terms of use", u.termsAcceptedAt ? `agreed ${dayTime(u.termsAcceptedAt)} UTC, version ${u.termsVersion ?? "?"}` : "not agreed yet"],
    ["News and offers", u.emailUpdatesAt ? `agreed ${dayTime(u.emailUpdatesAt)} UTC` : "not agreed, or turned off"],
    ["Daily reminder", r ? `${r.enabled ? "on" : "off"}, ${r.time} ${r.zone}${r.sentOn ? `, last sent ${r.sentOn}` : ", not sent yet"}` : "never set up"],
  ];
  return (
    <ul className="mt-2 space-y-0.5 text-xs text-slate-300">
      {lines.map(([k, v]) => (
        <li key={k}><span className="text-slate-400">{k}:</span> {v}</li>
      ))}
    </ul>
  );
}

/**
 * Every account with its plan (name, how it pays, when it stops, the invite or join code it came through), its consents (terms, news and offers, daily reminder: ticks the admin can't change), when it was
 * last seen, how many plans it holds and its permissions (ticked in place); folded under each row, its last log-in (over
 * all its browsers; nothing once it has logged out everywhere), the consents' dates, the reminder's time and its latest
 * questionnaire answers with a link to the account's own page (`UserDetail`: every questionnaire, every plan, every comment), and Delete on every row but the viewer's own. The name links there too; the fold's line counts the comments (the questionnaire's notes and the plans'). `viewerId` is the signed-in admin, whose own Admin box stays ticked; null when the viewer is not an admin (development without a login, or a signed-in person with no admin permission).
 */
export default function UsersTable({ rows, viewerId }: { rows: UserListRow[]; viewerId: string | null }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-slate-400">
          <tr className="border-b border-slate-700">
            <th className="py-2 pr-4 font-medium">Name</th>
            <th className="py-2 pr-4 font-medium">Email</th>
            <th className="py-2 pr-4 font-medium">Role</th>
            <th className="py-2 pr-4 font-medium" title="The plan they are on, how they pay, and the invite or join code they joined with">Account plan</th>
            <th className="py-2 pr-4 font-medium" title="What of /admin they may open on the live site">Permissions</th>
            <th className="py-2 pr-4 font-medium">Joined</th>
            <th className="py-2 pr-4 font-medium" title="What they agreed to. Only they can change it, on /account">Consents</th>
            <th className="py-2 pr-4 font-medium" title="Updated at most once a day">Last seen</th>
            <th className="py-2 pr-4 font-medium" title="Their own plans, the running one and earlier ones, and plans a teacher gave">Practice plans</th>
            <th className="py-2 font-medium"><span className="sr-only">Delete</span></th>
          </tr>
        </thead>
        {rows.map(({ user: u, times: t, plan, reminder, planName, via }) => {
          const answers = plan?.answers ? migrateAnswers(plan.answers) : null;
          const comments = (plan?.comments ?? 0) + (answers?.notes.trim() ? 1 : 0);
          const page = `/admin/admin/users/${u.id}`;
          return (
            <tbody key={u.id} className="border-b border-slate-800">
              <tr>
                <td className="pt-2 pr-4 text-slate-100"><Link href={page} className="underline decoration-slate-600 underline-offset-2 hover:decoration-slate-300">{u.name}</Link></td>
                <td className="pt-2 pr-4 text-slate-300">{u.email}</td>
                <td className="pt-2 pr-4 text-slate-300">{ROLE_LABEL[u.role]}</td>
                <td className="pt-2 pr-4"><AccountPlan u={u} name={planName} via={via} /></td>
                <td className="pt-2 pr-4">
                  <PermissionTicks userId={u.id} initial={u.permissions} self={u.id === viewerId} />
                </td>
                <td className="pt-2 pr-4 tabular-nums text-slate-400">{day(u.createdAt)}</td>
                <td className="pt-2 pr-4"><Consents u={u} r={reminder} /></td>
                <td className="pt-2 pr-4 tabular-nums text-slate-400">{t ? day(t.lastSeen) : "–"}</td>
                <td className="pt-2 pr-4 tabular-nums text-slate-300">
                  {plan ? plan.own : 0}
                  {plan && plan.given > 0 && <span className="text-slate-400"> + {plan.given} from a teacher</span>}
                </td>
                <td className="pt-2 text-right">{u.id !== viewerId && <DeleteUser userId={u.id} name={u.name} />}</td>
              </tr>
              <tr>
                <td colSpan={10} className="pb-2 pt-1">
                  <details>
                    <summary className="cursor-pointer text-xs text-slate-400">{summary(answers, Math.max(1, plan?.answered ?? 0), comments)}</summary>
                    <Details u={u} t={t} r={reminder} />
                    {answers && <Answers a={answers} />}
                    <p className="mt-2 text-xs"><Link href={page} className="text-sky-300 underline underline-offset-2 hover:text-sky-200">Questionnaires, plans and comments</Link></p>
                  </details>
                </td>
              </tr>
            </tbody>
          );
        })}
      </table>
    </div>
  );
}
