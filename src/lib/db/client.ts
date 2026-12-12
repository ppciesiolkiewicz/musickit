import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = PostgresJsDatabase<typeof schema>;

type Env = Record<string, string | undefined>;

/** The Postgres address, or null when the site runs without a database (then there are no accounts). */
export const databaseUrl = (env: Env = process.env): string | null => env.DATABASE_URL?.trim() || null;

/** One pool per server process; kept on globalThis so a dev reload does not open a new one each time. */
const held = globalThis as unknown as { __musickitDb?: { url: string; db: Db } };

/** The database, or null when DATABASE_URL is not set. Server only. */
export function getDb(env: Env = process.env): Db | null {
  const url = databaseUrl(env);
  if (!url) return null;
  if (held.__musickitDb?.url !== url) {
    // For a transaction pooler (Supabase on port 6543): prepare: false, since it can't keep prepared statements, and
    // max_pipeline: 1, since it loses the answers to queries pipelined on one connection (a Promise.all of more queries
    // than `max`), which left that connection, and every page using it, hanging until the function timed out.
    // query_timeout (seconds) is the backstop: a query the server never answers rejects and the pool connects again.
    const client = postgres(url, { max: 5, idle_timeout: 20, connect_timeout: 10, prepare: false, max_pipeline: 1, query_timeout: 30 });
    held.__musickitDb = { url, db: drizzle(client, { schema }) };
  }
  return held.__musickitDb.db;
}
