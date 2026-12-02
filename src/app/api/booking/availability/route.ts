import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { availabilityRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Saves the teacher's own hours: the whole availability config as JSON. Answers the set-up. */
export async function PUT(req: Request) {
  const h = bookingHttp();
  return h ? availabilityRoute(h, req) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
