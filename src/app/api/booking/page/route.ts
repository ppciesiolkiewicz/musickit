import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { pageGetRoute, pagePutRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const off = () => json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);

/** The teacher's set-up: { page, offers, availability, canTakePayment, aiChange, outside }. */
export async function GET(req: Request) {
  const h = bookingHttp();
  return h ? pageGetRoute(h, req) : off();
}

/** Saves the page: JSON { handle, enabled, audience, bio, styles, levels, tags, zone?, photoUrl?: null }. Answers the set-up. */
export async function PUT(req: Request) {
  const h = bookingHttp();
  return h ? pagePutRoute(h, req) : off();
}
