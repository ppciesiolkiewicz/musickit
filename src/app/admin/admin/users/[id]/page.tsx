import { notFound } from "next/navigation";
import AdminShell from "@/features/admin/AdminShell";
import UserDetail from "@/features/admin/users/UserDetail";
import { userPlans, type UserPlans } from "@/features/admin/users/userPlans";
import type { UserRow } from "@/features/account/server/repo";
import { auth } from "@/features/account/server/http";
import { userData } from "@/features/userData/server/http";

export const dynamic = "force-dynamic";

/**
 * One account: its questionnaires, its plans with their ratings, and every comment on them (the teacher's included,
 * which the player never sees). Read straight from the database, the plan document as stored; the layout lets only an
 * admin in (anyone in development). An id with no account is a 404.
 */
export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const deps = auth();
  const data = userData();
  let user: UserRow | null = null;
  let plans: UserPlans | null = null;
  let error: string | null = deps && data ? null : "No database: set DATABASE_URL.";
  if (deps && data) {
    try {
      const [row, doc] = await Promise.all([deps.repo.userById(id), data.repo.getDoc(id, "plan")]);
      user = row;
      plans = userPlans(doc);
    } catch (e) {
      console.error("[admin/admin/users/id] could not load the user", e);
      error = "Couldn't load this account. Reload the page to try again.";
    }
    if (!error && !user) notFound();
  }
  return (
    <AdminShell>
      {error && <p className="text-sm text-amber-200">{error}</p>}
      {user && plans && <UserDetail user={user} plans={plans} />}
    </AdminShell>
  );
}
