import { permissionGate } from "@/features/devtools/server/access";
import { auth, json, readJson, sameOrigin } from "@/features/account/server/http";
import { checkWithStripe } from "@/features/admin/server/stripeActions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Check with Stripe, on the health page: JSON `{ customerId }`. Reads the customer's subscription and paid invoices
 * from Stripe and stores them. Answers `{ status, invoices }`.
 */
export async function POST(req: Request) {
  const gate = await permissionGate(req, "admin");
  if (gate) return gate;
  if (!sameOrigin(req)) return json({ error: "Bad request." }, 403);
  const deps = auth();
  if (!deps) return json({ error: "No database: set DATABASE_URL." }, 503);
  if (!process.env.STRIPE_SECRET_KEY) return json({ error: "Stripe is off on this server: set STRIPE_SECRET_KEY." }, 503);
  const body = await readJson(req);
  const customerId = body?.customerId;
  if (typeof customerId !== "string" || !/^cus_[A-Za-z0-9]+$/.test(customerId)) return json({ error: "Not found." }, 404);
  try {
    return json(await checkWithStripe(deps, customerId));
  } catch (e) {
    console.error("[admin/stripe-check]", customerId, e);
    return json({ error: `Stripe didn't answer: ${e instanceof Error ? e.message : String(e)}` }, 502);
  }
}
