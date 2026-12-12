import AdminShell from "@/features/admin/AdminShell";
import HealthView from "@/features/admin/health/HealthView";
import { healthChecks, type Check } from "@/features/admin/health/model";
import { adminFacts, libraryFacts } from "@/features/admin/server/reads";

export const dynamic = "force-dynamic";

/**
 * Checks that the app is in shape: accounts, subscriptions, payments, messages, reminders, the exercise library
 * against its seed files, and the server's settings by name (never a value). Read straight from the database and
 * judged by `healthChecks`; a flagged row has buttons that deal with it. The layout lets only an admin in (anyone in development).
 */
export default async function HealthPage() {
  let checks: Check[] | null = null;
  let error: string | null = null;
  try {
    const [facts, library] = await Promise.all([adminFacts(), libraryFacts()]);
    if (facts && library) checks = healthChecks(facts, library, process.env, process.env.NODE_ENV === "production", new Date());
    else error = "No database: set DATABASE_URL.";
  } catch (e) {
    console.error("[admin/admin/health] could not run the checks", e);
    error = "Couldn't run the checks. Reload the page to try again.";
  }
  return (
    <AdminShell>
      {error && <p className="text-sm text-amber-200">{error}</p>}
      {checks && <HealthView checks={checks} stripeTest={!!process.env.STRIPE_SECRET_KEY?.startsWith("sk_test")} />}
    </AdminShell>
  );
}
