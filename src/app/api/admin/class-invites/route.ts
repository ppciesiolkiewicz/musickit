import { permissionGate } from "@/features/devtools/server/access";
import { json, readJson, sameOrigin } from "@/features/account/server/http";
import { classInviteAccounts, sendClassInvites } from "@/features/admin/server/classInvites";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** /admin/admin/class-invites (development, or the admin permission): `{ accounts, words }`, every account with the class invites it has had and the words of the last send. */
export async function GET(req: Request) {
  const gate = await permissionGate(req, "admin");
  if (gate) return gate;
  const found = await classInviteAccounts();
  if (!found) return json({ error: "No database: set DATABASE_URL." }, 503);
  return json(found);
}

/** Sends the class invite: JSON `{ userIds, words }` (`ClassText`). Answers `{ results }`, one per account, sent or not. */
export async function POST(req: Request) {
  const gate = await permissionGate(req, "admin");
  if (gate) return gate;
  if (!sameOrigin(req)) return json({ error: "Bad request." }, 403);
  const body = await readJson(req);
  const r = await sendClassInvites(body?.userIds, body?.words);
  return r.ok ? json({ results: r.results }) : json({ error: r.error }, r.status);
}
