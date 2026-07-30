import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";

import { DB_FILE } from "./paths";
import { schema } from "./schema";

function createClient() {
  const sqlite = new Database(DB_FILE, { fileMustExist: true });
  // WAL lets reads continue while an action (logging a shift) writes.
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return drizzle(sqlite, { schema, casing: "snake_case" });
}

/**
 * Cached on globalThis so Next's dev-mode module reloading doesn't leak a new
 * file handle on every edit. Safe as process-wide state: the connection holds
 * no request-scoped data.
 */
const globalForDb = globalThis as unknown as { dayzeroDb?: ReturnType<typeof createClient> };

export const db = globalForDb.dayzeroDb ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForDb.dayzeroDb = db;
}

export type Db = typeof db;
