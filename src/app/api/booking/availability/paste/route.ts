import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { pasteRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Saves what the teacher's AI agent printed. JSON { text }. Answers the set-up, or 400 `bad-change` with the reason. */
export async function POST(req: Request) {
  const h = bookingHttp();
  return h ? pasteRoute(h, req) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
