import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { devGate } from "@/features/devtools/gate";
import { permissionGate } from "@/features/devtools/server/access";
import { VIDEOS } from "@/features/intro/data";
import { ownTakeFile } from "@/features/intro/ownVoice";
import type { VoiceManifest } from "@/features/intro/timeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The hand-recorded narration: the manifest beside Charlie's, the files beside Charlie's takes. */
const MANIFEST = path.join(process.cwd(), "src/features/intro/voices/own.json");
const FILES = path.join(process.cwd(), "public/intro/own");
const EXT: Record<string, string> = { "audio/webm": "webm", "audio/mp4": "m4a", "audio/ogg": "ogg" };
const MAX_BYTES = 20 * 1024 * 1024;

const fail = (error: string, status: number) => Response.json({ error }, { status });
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const sceneOf = (id: string) => Object.values(VIDEOS).flatMap((v) => v.scenes).find((s) => s.id === id) ?? null;

async function manifest(): Promise<VoiceManifest> {
  try {
    return JSON.parse(await readFile(MANIFEST, "utf8")) as VoiceManifest;
  } catch {
    return { scenes: {} };
  }
}
const saveManifest = (m: VoiceManifest) => writeFile(MANIFEST, JSON.stringify(m, null, 2) + "\n");

/** Every file of a scene's takes, whatever its type (a new take may be another type than the last). */
async function dropFiles(id: string) {
  const names = await readdir(FILES).catch(() => [] as string[]);
  await Promise.all(names.filter((n) => n.startsWith(`${id}.`)).map((n) => rm(path.join(FILES, n), { force: true })));
}

async function gate(req: Request) {
  return devGate() ?? (await permissionGate(req, ["dev", "content"]));
}

/** The hand-recorded voice as it is on disk now (the bundled import lags a save until the page reloads). */
export async function GET(req: Request) {
  const g = await gate(req);
  if (g) return g;
  return Response.json(await manifest(), { headers: { "cache-control": "no-store" } });
}

/**
 * Saves one scene's take: form fields `scene`, `text` (the text it was read from, which must be the script's now), `file`,
 * `start` and `duration` (seconds), `cues` (JSON, seconds from `start`) and `estimated` ("1" when some cues were spread, not tapped).
 */
export async function POST(req: Request) {
  const g = await gate(req);
  if (g) return g;
  try {
    const form = await req.formData();
    const id = String(form.get("scene") ?? "");
    const scene = sceneOf(id);
    if (!scene) return fail(`There is no scene "${id}" in the tours.`, 400);
    if (form.get("text") !== scene.text) return fail("The scene's text changed since the page loaded. Reload the page and record it again.", 409);
    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) return fail("The take is empty. Record it again.", 400);
    if (file.size > MAX_BYTES) return fail("The take is over 20 MB. Record a shorter one.", 400);
    const ext = EXT[file.type.split(";")[0]];
    if (!ext) return fail(`A take can't be saved as ${file.type || "this type"}: only WebM, MP4 or Ogg audio.`, 400);
    const start = Number(form.get("start"));
    const duration = Number(form.get("duration"));
    if (!(start >= 0) || !(duration > 0)) return fail("The take has no speech in it. Record it again.", 400);
    const raw = JSON.parse(String(form.get("cues") ?? "{}")) as Record<string, unknown>;
    const cues: Record<string, number> = {};
    for (const name of Object.keys(scene.cues)) {
      const t = Number(raw[name]);
      if (!Number.isFinite(t) || t < 0) return fail(`The take has no time for the cue "${name}".`, 400);
      cues[name] = t;
    }

    await mkdir(FILES, { recursive: true });
    await dropFiles(id);
    const version = Date.now();
    await writeFile(path.join(FILES, `${id}.${ext}`), Buffer.from(await file.arrayBuffer()));
    const m = await manifest();
    m.scenes[id] = { text: scene.text, file: ownTakeFile(id, ext, version), duration, cues, start, ...(form.get("estimated") === "1" ? { estimated: true } : {}) };
    await saveManifest(m);
    return Response.json(m);
  } catch (e) {
    return fail(`The take couldn't be saved: ${message(e)}`, 500);
  }
}

/** Removes a scene's take: `?scene=<id>`. */
export async function DELETE(req: Request) {
  const g = await gate(req);
  if (g) return g;
  try {
    const id = new URL(req.url).searchParams.get("scene") ?? "";
    const m = await manifest();
    if (!m.scenes[id]) return fail(`There is no take of "${id}".`, 404);
    delete m.scenes[id];
    await dropFiles(id);
    await saveManifest(m);
    return Response.json(m);
  } catch (e) {
    return fail(`The take couldn't be removed: ${message(e)}`, 500);
  }
}
