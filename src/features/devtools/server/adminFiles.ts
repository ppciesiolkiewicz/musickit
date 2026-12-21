import path from "node:path";

/**
 * Images for the admin pages that must not be public: they live in `admin-files/` at the repo root (not `public/`)
 * and are served by GET /api/dev/files/<path> to whoever may open /admin. next.config.ts bundles the folder with that route.
 */
export const ADMIN_FILES_DIR = "admin-files";

/** The URL an admin page uses for a file under admin-files/, e.g. `adminFileUrl("social-thumbs/x.jpg")`. */
export const adminFileUrl = (file: string): string => `/api/dev/files/${file.split("/").map(encodeURIComponent).join("/")}`;

/** The image types served, by extension. No SVG: it can carry script. */
export const ADMIN_FILE_TYPES: Readonly<Record<string, string>> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

/**
 * The file a request names, or null when it must not be served: an empty or hidden segment, `..`, a slash or
 * backslash inside a segment, or a type that isn't an image above. Returns the absolute path and its content type.
 */
export function resolveAdminFile(segments: readonly string[], root = process.cwd()): { file: string; type: string } | null {
  if (segments.length === 0) return null;
  for (const s of segments) {
    if (!s || s.startsWith(".") || s.includes("/") || s.includes("\\") || s.includes("\0")) return null;
  }
  const type = ADMIN_FILE_TYPES[path.extname(segments.at(-1)!).toLowerCase()];
  if (!type) return null;
  const dir = path.resolve(root, ADMIN_FILES_DIR);
  const file = path.resolve(dir, ...segments);
  if (!file.startsWith(dir + path.sep)) return null;
  return { file, type };
}
