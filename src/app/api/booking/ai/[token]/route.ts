import { NO_ACCOUNTS } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { aiGetRoute, aiPostRoute } from "@/features/booking/server/http";

// read on every request, never cached or prerendered: the answer is one teacher's hours behind a secret link
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

/** No session, no same-origin check and no cookie read: the token in the path is the whole permission. */
const off = () =>
  new Response(JSON.stringify({ message: NO_ACCOUNTS, code: "no-accounts" }), {
    status: 503,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" },
  });

/** The teacher's hours, today in their zone and the change format. Changes nothing. */
export async function GET(req: Request, { params }: Ctx) {
  const { token } = await params;
  const h = bookingHttp();
  return h ? aiGetRoute(h, req, token) : off();
}

/** The agent's change, { "changes": [...] } as JSON. Saves once. */
export async function POST(req: Request, { params }: Ctx) {
  const { token } = await params;
  const h = bookingHttp();
  return h ? aiPostRoute(h, req, token) : off();
}
