import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { mineRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The signed-in person's own bookings: { upcoming, past }. */
export async function GET(req: Request) {
  const h = bookingHttp();
  return h ? mineRoute(h, req) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
