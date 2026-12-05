import { cleanName, PERMISSIONS, type Account, type Permission } from "../model";
import { planEnded } from "../billing";
import { INDIEAPPCIRCLE_PLAN_ID, INDIEAPPCIRCLE_TEACHER_PLAN_ID, PERSONAL_DEMO_PLAN_ID, roleOnPlan, TAUGHT_PLAN_ID, TEACHER_DEMO_PLAN_ID, type Plan } from "../plans";
import { termsVersion } from "../terms";
import { paymentsEnabled } from "./paymentsEnabled";
import { hashToken, toAccount, type AuthDeps } from "./auth";
import type { InviteKind } from "../emailHtml";
import type { InviteRow } from "./repo";

/**
 * Invites: a link we make on /admin/invites and send someone, so they can try the app on a plan no one can choose. A
 * teacher invite gives the Teacher Demo (2 students, free); a personal invite gives the Personal Demo (a player's own
 * plan, free). The link is `/join/<token>`; the token is kept beside its hash
 * (the hash finds it), so /admin/invites can copy the link again. One invite, one account: the first signed-in person to join with it keeps it.
 *
 * Rules only, like auth.ts: no Request and no SQL.
 */

/** What /admin/invites lists: an invite with its token (admin only), dates as ISO strings. */
export type InviteListing = Omit<InviteRow, "createdAt" | "claimedAt"> & { createdAt: string; claimedAt: string | null };

const listing = (i: InviteRow): InviteListing => ({ ...i, createdAt: i.createdAt.toISOString(), claimedAt: i.claimedAt?.toISOString() ?? null });

/** Who an invite is for: a teacher (Teacher Demo) or a player on their own (Personal Demo). */
export type { InviteKind };

const PLAN_OF: Record<InviteKind, string> = { teacher: TEACHER_DEMO_PLAN_ID, personal: PERSONAL_DEMO_PLAN_ID };

/** The invite kind a plan gives: a teacher plan makes a teacher invite. */
export const kindOf = (plan: Pick<Plan, "role">): InviteKind => (plan.role === "teacher" ? "teacher" : "personal");

/**
 * A new invite: onto the Teacher Demo plan, or the Personal Demo with `kind` "personal" (anything else is a teacher
 * invite, as before kinds). `note` says who it is for. `permissions` (none when left out) are added to the account that
 * joins (checked by the caller with `cleanPermissions`). The token is kept so the link can be copied again.
 */
export async function makeInvite(
  deps: AuthDeps,
  note: unknown,
  kind: unknown = "teacher",
  permissions: Permission[] = [],
): Promise<{ token: string; invite: InviteListing }> {
  const token = deps.token();
  const planId = PLAN_OF[kind === "personal" ? "personal" : "teacher"];
  const invite = await deps.repo.createInvite({ token, tokenHash: hashToken(token), planId, note: cleanName(note), permissions }, deps.now());
  return { token, invite: listing(invite) };
}

export const listInvites = async (deps: AuthDeps): Promise<InviteListing[]> => (await deps.repo.listInvites()).map(listing);

/**
 * Join codes: a word anyone may put in a `/join/<code>` link in place of a token, for a place we list the app
 * (IndieAppCircle). Nothing is stored when the link is opened. Joining makes the person their own one-use invite on the
 * code's plan, noted with the code (so /admin/invites lists who joined with it), and claims it at once; the plan stops
 * after `days` (`plan_ends_at`). Each account can join with a code once. Matched in any case. `earlierPlanIds`: plans
 * the code gave before, which an account that joined then keeps as its code's plan.
 */
export const JOIN_CODES: Record<string, { planId: string; days: number; earlierPlanIds?: string[] }> = {
  INDIEAPPCIRCLE: { planId: INDIEAPPCIRCLE_PLAN_ID, days: 60, earlierPlanIds: [INDIEAPPCIRCLE_TEACHER_PLAN_ID] },
};

/** The user is still on a plan this code gave them: its plan now or an earlier one, not ended. */
const onCodePlan = (code: string, user: { planId: string | null; planEndsAt: Date | null }, now: Date): boolean =>
  user.planId !== null &&
  (user.planId === JOIN_CODES[code].planId || (JOIN_CODES[code].earlierPlanIds ?? []).includes(user.planId)) &&
  !planEnded(user, now);

const DAY = 24 * 60 * 60 * 1000;

/** The code in the link, upper case, or null when it isn't one. */
const joinCode = (token: unknown): string | null => {
  const code = typeof token === "string" ? token.toUpperCase() : null;
  return code && Object.hasOwn(JOIN_CODES, code) ? code : null;
};

/** The invite this user made for themself with the code, or null when they never joined with it. */
const codeInviteOf = async (deps: AuthDeps, code: string, userId: string): Promise<InviteRow | null> =>
  (await deps.repo.listInvites()).find((i) => i.note === code && i.claimedBy?.id === userId) ?? null;

/** How an invite looks to the person who opened it. "ended": they joined with this code before, and its plan has stopped. */
export type InviteState = "open" | "yours" | "used" | "not-found" | "ended";

/** What `/join/<token>` shows: the invite's state, its plan (name and students) and who it is for (its note), if we said. */
export interface InviteView {
  state: InviteState;
  /** null when the invite isn't found */
  kind: InviteKind | null;
  plan: Pick<Plan, "name" | "students"> | null;
  name: string | null;
  /** How many days the plan is free for: a join code's; null for an invite. */
  days: number | null;
}

/** The token's hash, or null for anything that can't be a token. */
const hashOf = (token: unknown): string | null => (typeof token === "string" && token.length > 0 && token.length <= 200 ? hashToken(token) : null);

const find = async (deps: AuthDeps, hash: string | null) => (hash ? deps.repo.inviteByHash(hash) : null);

const stateFor = (invite: InviteRow | null, userId: string | null): InviteState =>
  !invite ? "not-found" : invite.claimedBy === null ? "open" : invite.claimedBy.id === userId ? "yours" : "used";

/** The invite as `/join/<token>` shows it to this person, or to a visitor not logged in yet (`null`). */
export async function viewInvite(deps: AuthDeps, account: Account | null, token: unknown): Promise<InviteView> {
  const code = joinCode(token);
  if (code) return viewCode(deps, account, code);
  const invite = await find(deps, hashOf(token));
  const plan = invite && (await deps.repo.listPlans()).find((p) => p.id === invite.planId);
  if (!invite || !plan) return { state: "not-found", kind: null, plan: null, name: null, days: null };
  const state = stateFor(invite, account?.id ?? null);
  // the name is for the person it was made for: not shown to someone else on a used link
  return { state, kind: kindOf(plan), plan: { name: plan.name, students: plan.students }, name: state === "used" ? null : invite.note || null, days: null };
}

/** A join code as `/join/<code>` shows it: open to anyone, theirs once they joined with it, ended once that plan stopped. */
async function viewCode(deps: AuthDeps, account: Account | null, code: string): Promise<InviteView> {
  const { planId, days } = JOIN_CODES[code];
  const plan = (await deps.repo.listPlans()).find((p) => p.id === planId);
  if (!plan) return { state: "not-found", kind: null, plan: null, name: null, days: null };
  const user = account && (await codeInviteOf(deps, code, account.id)) ? await deps.repo.userById(account.id) : null;
  const state: InviteState = !user ? "open" : onCodePlan(code, user, deps.now()) ? "yours" : "ended";
  return { state, kind: kindOf(plan), plan: { name: plan.name, students: plan.students }, name: null, days };
}

export type JoinError = "not-found" | "used" | "ended" | "taught" | "name" | "terms";

/**
 * Joins with the invite: the person moves to its plan, with the role it gives (an owner stays an owner), paid the way they
 * were (nothing is charged). A new account, with no plan yet, also gives its name and agrees to the terms here, as on
 * /account/setup, so it never has to choose a plan there. A student of a teacher (the `taught` plan) can't join: their
 * account belongs to their teacher's class. Everything is checked before the invite is taken; joining again with the
 * same invite changes nothing.
 */
export async function joinWithInvite(
  deps: AuthDeps,
  account: Account,
  token: unknown,
  input: { name?: unknown; acceptTerms?: unknown; emailUpdates?: unknown },
  paymentsOn = paymentsEnabled(),
): Promise<{ ok: true; account: Account } | { ok: false; error: JoinError }> {
  const code = joinCode(token);
  let hash = code ? null : hashOf(token);
  const invite = code ? null : await find(deps, hash);
  const planId = code ? JOIN_CODES[code].planId : invite?.planId;
  const plan = (await deps.repo.listPlans()).find((p) => p.id === planId);
  const user = await deps.repo.userById(account.id);
  if (!plan || !user || (!code && (!hash || !invite))) return { ok: false, error: "not-found" };
  const now = deps.now();
  if (code) {
    // a code is once per account: joining again while on its plan changes nothing, after it ended it's refused
    if (await codeInviteOf(deps, code, user.id)) {
      return onCodePlan(code, user, now) ? { ok: true, account: toAccount(user, paymentsOn, now) } : { ok: false, error: "ended" };
    }
  } else {
    const state = stateFor(invite, user.id);
    if (state === "used") return { ok: false, error: "used" };
    if (state === "yours" && user.planId === plan.id) return { ok: true, account: toAccount(user, paymentsOn, now) };
  }
  if (user.planId === TAUGHT_PLAN_ID) return { ok: false, error: "taught" };
  const setup = user.planId === null;
  const name = cleanName(input.name);
  if (setup && !name) return { ok: false, error: "name" };
  if (setup && input.acceptTerms !== true) return { ok: false, error: "terms" };

  if (code) {
    // the person's own invite on the code's plan, made only now that they join, then claimed like any other
    const own = deps.token();
    hash = hashToken(own);
    await deps.repo.createInvite({ token: own, tokenHash: hash, planId: plan.id, note: code, permissions: [] }, now);
  }
  if (!hash || !(await deps.repo.claimInvite(hash, user.id, now))) return { ok: false, error: "used" };
  if (setup) {
    await deps.repo.updateUserName(user.id, name, now);
    await deps.repo.acceptTerms(user.id, termsVersion(paymentsOn), now);
    if (typeof input.emailUpdates === "boolean") await deps.repo.setEmailUpdates(user.id, input.emailUpdates, now);
  }
  // the invite's permissions join what the account has; joining never takes one away
  if (invite && invite.permissions.some((p) => !user.permissions.includes(p))) {
    await deps.repo.setPermissions(user.id, PERMISSIONS.filter((p) => user.permissions.includes(p) || invite.permissions.includes(p)), now);
  }
  const endsAt = code ? new Date(now.getTime() + JOIN_CODES[code].days * DAY) : null;
  const moved = await deps.repo.setUserPlan(user.id, plan.id, user.billing, roleOnPlan(user.role, plan), now, endsAt);
  return moved ? { ok: true, account: toAccount(moved, paymentsOn, now) } : { ok: false, error: "not-found" };
}
