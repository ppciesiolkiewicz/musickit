import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { photoPostRoute } from "@/features/booking/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Stores the teacher's photo: multipart with a `file`, a JPEG of at most 300 KB. Answers the set-up with the new `photoUrl`. */
export async function POST(req: Request) {
  const h = bookingHttp();
  return h ? photoPostRoute(h, req) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
