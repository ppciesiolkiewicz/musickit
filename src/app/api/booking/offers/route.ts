import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { offerRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Adds an offer: JSON { kind, name, description, minutes, lessons, priceCents, pay, once, enabled }. Answers the set-up. */
export async function POST(req: Request) {
  const h = bookingHttp();
  return h ? offerRoute(h, req, null) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
