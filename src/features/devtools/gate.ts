import { hasPermission, type Account, type Permission } from "@/features/account/model";

/** Who may add dev notes in production: `notes` alone opens no /admin page; dev and content may add them too. */
export const NOTES_PERMISSIONS = ["notes", "dev", "content"] as const satisfies readonly Permission[];

type Env = { NODE_ENV?: string; NEXT_PUBLIC_DEV_UI?: string };

/** Dev tools run everywhere except a production build. The default reads NODE_ENV by name so client code gets it too. */
export const devOnly = (env: Env = { NODE_ENV: process.env.NODE_ENV }): boolean => env.NODE_ENV !== "production";

/**
 * The dev overlays on real pages (notes, tool names and params, draft stories): on in development unless
 * NEXT_PUBLIC_DEV_UI=off, to see the site as users do. /admin/dev pages and /api/dev stay on.
 * The default reads each variable by name so Next inlines them in client code.
 */
export const devUi = (env: Env = { NODE_ENV: process.env.NODE_ENV, NEXT_PUBLIC_DEV_UI: process.env.NEXT_PUBLIC_DEV_UI }): boolean =>
  devOnly(env) && env.NEXT_PUBLIC_DEV_UI !== "off";

/**
 * The Notes button on every page: wherever the dev overlays show (`devUi`), and in production for a signed-in account
 * with the `notes`, `dev` or `content` permission (`NOTES_PERMISSIONS`, the ones /api/dev/notes lets in). Until the session is `loaded`, nobody.
 */
export const notesUi = (account: Account | null, loaded: boolean, env: Env = { NODE_ENV: process.env.NODE_ENV, NEXT_PUBLIC_DEV_UI: process.env.NEXT_PUBLIC_DEV_UI }): boolean =>
  devUi(env) || (!devOnly(env) && loaded && NOTES_PERMISSIONS.some((p) => hasPermission(account, p)));

/** Who may change exercise content (a block's riff, content videos, a plan day's exercises): content or admin. */
export const CONTENT_EDIT = ["content", "admin"] as const satisfies readonly Permission[];

/**
 * Controls that change exercise content on a player's page (a plan day's Edit): in development, and in production for a
 * signed-in account with `content` or `admin` (`CONTENT_EDIT`, the ones the content routes let in). Until the session is
 * `loaded`, nobody.
 */
export const contentEditUi = (account: Account | null, loaded: boolean, env: Env = { NODE_ENV: process.env.NODE_ENV }): boolean =>
  devOnly(env) || (loaded && CONTENT_EDIT.some((p) => hasPermission(account, p)));

/** First line of every /api/dev handler: a 404 in production, else null. */
export function devGate(env: Env = process.env): Response | null {
  return devOnly(env) ? null : new Response("Not found", { status: 404 });
}
