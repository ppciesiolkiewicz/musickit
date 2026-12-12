import { permissionGate } from "@/features/devtools/server/access";
import { auth, json, readJson, sameOrigin } from "@/features/account/server/http";
import { refundPayment } from "@/features/admin/server/stripeActions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Refund, on Transactions and the health page: refunds the paid invoice `id` in full through Stripe. JSON
 * `{ cancel }`: true also cancels its subscription at once. Answers `{ cancelled }`.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const gate = await permissionGate(req, "admin");
  if (gate) return gate;
  if (!sameOrigin(req)) return json({ error: "Bad request." }, 403);
  const deps = auth();
  if (!deps) return json({ error: "No database: set DATABASE_URL." }, 503);
  if (!process.env.STRIPE_SECRET_KEY) return json({ error: "Stripe is off on this server: set STRIPE_SECRET_KEY." }, 503);
  const { id } = await ctx.params;
  if (!/^in_[A-Za-z0-9]+$/.test(id)) return json({ error: "Not found." }, 404);
  const body = await readJson(req);
  try {
    const r = await refundPayment(deps, id, body?.cancel === true);
    return r.ok ? json({ cancelled: r.cancelled }) : json({ error: r.error }, r.status);
  } catch (e) {
    console.error("[admin/refund]", id, e);
    return json({ error: `Stripe didn't refund it: ${e instanceof Error ? e.message : String(e)}` }, 502);
  }
}
