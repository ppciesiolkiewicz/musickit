import posthog from "posthog-js";

/**
 * The steps of the way in, counted in PostHog so a funnel shows where people leave: /login (pageview) → an email
 * sent or Google pressed → logged in by link, code or Google → /account/setup (pageview: a new account) → setup done.
 * Like every event here (instrumentation-client.ts, /privacy "How we count use"): no email, no name, no account id.
 * A visitor is one person for a day only (cookieless), so a funnel over this is read with a window of a day or less.
 */
export type SignupEvent =
  | "login_email_sent"
  | "login_email_failed"
  | "login_code_used"
  | "login_code_failed"
  | "login_link_used"
  | "login_link_failed"
  | "login_google_clicked"
  | "free_cover_clicked"
  | "free_account_created"
  | "account_setup_stopped"
  | "account_setup_failed"
  | "account_setup_completed";

/** Counts one step. `leaving`: the page is about to go elsewhere, so the event goes now rather than in the next batch. */
export function signupStep(event: SignupEvent, properties: Record<string, string | boolean | null> | null = null, leaving = false) {
  posthog.capture(event, properties ?? undefined,leaving ? { send_instantly: true } : undefined);
}

/** A new free account was made from a cover: counts it with the tool's path (no query, no hash) and no one's details. */
export function freeAccountCreated(redirect: string) {
  signupStep("free_account_created", { tool: redirect.split(/[?#]/)[0] }, true);
}
