import { NO_ACCOUNTS, json } from "@/features/account/server/http";
import { bookingHttp } from "@/features/booking/server/deps";
import { adminRefundedRoute } from "@/features/booking/server/http";
import { permissionCheck } from "@/features/devtools/server/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Mark refunded: JSON { kind: "booking" | "purchase" }. The admin permission (same-origin and the session), or development with a signed-in account that has it. */
export async function POST(req: Request, { params }: Ctx) {
  const check = await permissionCheck(req, "admin");
  if (!check.ok) return check.response;
  const { id } = await params;
  const h = bookingHttp();
  return h ? adminRefundedRoute(h, req, check.account, id) : json({ error: NO_ACCOUNTS, code: "no-accounts" }, 503);
}
