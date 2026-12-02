import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { checkoutLeftRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The student came back from Stripe without paying: JSON { bookingId }. Frees the held time when Stripe says it wasn't paid. Answers { free }. */
export async function POST(req: Request) {
  const h = bookingHttp();
  return h ? checkoutLeftRoute(h, req) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
