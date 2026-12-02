import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { undoRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Puts back the hours from before the last AI change. Answers the set-up. */
export async function POST(req: Request) {
  const h = bookingHttp();
  return h ? undoRoute(h, req) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
