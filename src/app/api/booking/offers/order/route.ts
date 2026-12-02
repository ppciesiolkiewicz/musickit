import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { offerOrderRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Puts the teacher's offers in a new order: JSON { ids }, every offer id once. Answers the set-up. */
export async function PUT(req: Request) {
  const h = bookingHttp();
  return h ? offerOrderRoute(h, req) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
