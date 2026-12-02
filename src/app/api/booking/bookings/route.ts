import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { teacherBookingsRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The teacher's bookings: { upcoming, past, cancelled }. */
export async function GET(req: Request) {
  const h = bookingHttp();
  return h ? teacherBookingsRoute(h, req) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
