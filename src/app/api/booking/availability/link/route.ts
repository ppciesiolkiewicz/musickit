import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { aiLinkRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A new 20-minute link for the teacher's AI agent, ending their earlier ones. JSON { zone? }. Answers { token, expiresAt, today, setup }. */
export async function POST(req: Request) {
  const h = bookingHttp();
  return h ? aiLinkRoute(h, req) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
