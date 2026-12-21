import { readFile } from "node:fs/promises";
import { permissionGate } from "@/features/devtools/server/access";
import { resolveAdminFile } from "@/features/devtools/server/adminFiles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * An image from `admin-files/` (see features/devtools/server/adminFiles.ts) for the admin pages, such as the video
 * stills on /admin/content/social. Anyone who may open /admin gets it; everyone else, and any path that isn't an image
 * in that folder, gets a 404.
 */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const gate = await permissionGate(req, ["admin", "content", "dev"]);
  if (gate) return gate;
  const found = resolveAdminFile((await params).path);
  if (!found) return new Response("Not found", { status: 404 });
  try {
    const body = await readFile(found.file);
    return new Response(new Uint8Array(body), {
      headers: { "content-type": found.type, "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
