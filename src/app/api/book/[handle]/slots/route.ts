import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { slotsRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ handle: string }> };

/** The free starts of an offer, `?offer=<id>`: { starts }, UTC ISO times. Open to anyone the page is open to. */
export async function GET(req: Request, { params }: Ctx) {
  const { handle } = await params;
  const h = bookingHttp();
  return h ? slotsRoute(h, req, handle) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
