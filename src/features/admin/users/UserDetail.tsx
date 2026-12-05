import Link from "next/link";
import { ROLE_LABEL } from "@/features/account/model";
import type { UserRow } from "@/features/account/server/repo";
import { ratingText } from "@/features/progress/stars";
import Answers from "./Answers";
import { allComments, type PlanLine, type UserPlans } from "./userPlans";

const day = (at: string) => at.slice(0, 10);
const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/** Who wrote a comment, as its label says it. */
const KIND_LABEL = {
  notes: "Player's notes in the questionnaire",
  teacher: "Teacher's comment on the week",
  feedback: "Player's notes on the week",
  review: "Player's plan review",
} as const;

const PLAN_KIND: Record<PlanLine["kind"], string> = { own: "Own plan", teacher: "Week from their teacher", shared: "Shared plan" };

const H2 = "mb-2 mt-8 text-sm font-semibold text-slate-100";
const CARD = "rounded-lg border border-slate-700 bg-slate-900/40 p-3";

function Comment({ label, where, text }: { label: string; where?: string; text: string }) {
  return (
    <li className={CARD}>
      <p className="text-xs text-slate-400">
        {label}
        {where && <span> · {where}</span>}
      </p>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-100">{text}</p>
    </li>
  );
}

function Plan({ p }: { p: PlanLine }) {
  const kind = p.kind === "shared" && p.sharedBy ? `Shared by ${p.sharedBy}` : PLAN_KIND[p.kind];
  const facts = [...(kind === p.title ? [] : [kind]), `started ${p.startedOn}`, count(p.days, "day", "days"), `${p.rated.length} of ${count(p.exercises, "exercise", "exercises")} rated`];
  return (
    <li className={CARD}>
      <p className="text-sm text-slate-100">{p.title}</p>
      <p className="mt-0.5 text-xs text-slate-400">{facts.join(" · ")}</p>
      {p.review && (
        <p className="mt-2 text-xs text-slate-300">
          <span className="text-slate-400">Plan review, {day(p.review.at)}:</span> {ratingText(p.review.stars)}
        </p>
      )}
      {p.comments.length > 0 && (
        <ul className="mt-2 space-y-2">
          {p.comments.map((c) => (
            <li key={c.kind} className="border-l-2 border-sky-400/60 pl-2">
              <p className="text-xs text-slate-400">{KIND_LABEL[c.kind]}</p>
              <p className="whitespace-pre-wrap break-words text-sm text-slate-100">{c.text}</p>
            </li>
          ))}
        </ul>
      )}
      {p.rated.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs text-slate-400">Ratings</summary>
          <ul className="mt-1 space-y-0.5 text-xs text-slate-300">
            {p.rated.map((r, i) => (
              <li key={i}>
                <span className="text-slate-400">Day {r.day + 1}, {day(r.at)}:</span> {r.title} · {ratingText(r.stars)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

/**
 * One account's page under the users list: every comment in one place (the questionnaire's notes, a teacher's comment
 * on a week, the player's notes on a week, an old plan review's why), the latest questionnaire in full with every
 * earlier one's topic lines, and every plan with its ratings. Read-only; `plans` is `userPlans` over the stored document.
 */
export default function UserDetail({ user: u, plans }: { user: UserRow; plans: UserPlans }) {
  const comments = allComments(plans);
  const earlier = plans.answered.slice(1);
  return (
    <div className="max-w-3xl">
      <p className="text-xs">
        <Link href="/admin/admin/users" className="text-sky-300 underline underline-offset-2 hover:text-sky-200">All users</Link>
      </p>
      <h2 className="mt-3 text-lg font-semibold text-slate-100">{u.name}</h2>
      <p className="text-sm text-slate-400">{[u.email, ROLE_LABEL[u.role], `joined ${u.createdAt.toISOString().slice(0, 10)}`].join(" · ")}</p>

      <h3 className={H2}>Comments</h3>
      {comments.length ? (
        <ul className="space-y-2">
          {comments.map((c, i) => (
            <Comment key={i} label={KIND_LABEL[c.kind]} where={c.kind === "notes" ? undefined : c.where} text={c.text} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-400">No comments yet.</p>
      )}

      <h3 className={H2}>Questionnaire</h3>
      {plans.answers ? (
        <>
          <p className="text-xs text-slate-400">
            Latest answers{plans.answered[0] ? `, ${day(plans.answered[0].at)}` : ""} · {plans.answers.minutes} min a day
          </p>
          <Answers a={plans.answers} />
          {earlier.length > 0 && (
            <>
              <p className="mt-4 text-xs text-slate-400">Earlier answers. Only the topic lines are kept: styles and notes are those of the latest answers.</p>
              <ul className="mt-1 space-y-1">
                {earlier.map((a, i) => (
                  <li key={i}>
                    <details>
                      <summary className="cursor-pointer text-xs text-slate-300">{day(a.at)}</summary>
                      {a.lines.length ? (
                        <ul className="mt-1 space-y-0.5 pl-4 text-xs text-slate-300">
                          {a.lines.map((l) => (
                            <li key={l.label}><span className="text-slate-400">{l.label}:</span> {l.line}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 pl-4 text-xs text-slate-500">No topics answered.</p>
                      )}
                    </details>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      ) : (
        <p className="text-sm text-slate-400">No questionnaire answers yet.</p>
      )}

      <h3 className={H2}>Plans</h3>
      {plans.plans.length ? (
        <ul className="space-y-2">
          {plans.plans.map((p) => (
            <Plan key={p.id} p={p} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-400">No plans yet.</p>
      )}
    </div>
  );
}
