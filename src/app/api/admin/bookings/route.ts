import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { adminPaidRoute } from "@/features/booking/server/http";
import { permissionGate } from "@/features/devtools/server/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** /admin/admin/bookings (development, or the admin permission): every lesson and package paid through attunr, refund owed first. */
export async function GET(req: Request) {
  const gate = await permissionGate(req, "admin");
  if (gate) return gate;
  const h = bookingHttp();
  return h ? adminPaidRoute(h) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
