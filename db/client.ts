import { copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";

import { DB_FILE } from "./paths";
import { schema } from "./schema";

/**
 * On Vercel the function filesystem is read-only except `/tmp`. better-sqlite3
 * still needs a real file path, and WAL wants sidecar files it can write.
 * Copy the bundled DB into `/tmp` once per cold start, then open that.
 */
function resolveRuntimeDbFile(): string {
  if (!process.env.VERCEL) return DB_FILE;

  const tmp = join("/tmp", "dayzero.db");
  if (!existsSync(tmp)) {
    if (!existsSync(DB_FILE)) {
      throw new Error(
        `Bundled SQLite missing at ${DB_FILE}. Check outputFileTracingIncludes.`,
      );
    }
    copyFileSync(DB_FILE, tmp);
  }
  return tmp;
}

function createClient() {
  const file = resolveRuntimeDbFile();
  const sqlite = new Database(file, { fileMustExist: true, readonly: true });
  sqlite.pragma("foreign_keys = ON");
  // Readonly + DELETE journal: no -wal/-shm writes on the read-only bundle.
  return drizzle(sqlite, { schema, casing: "snake_case" });
}

/**
 * Cached on globalThis so Next's dev-mode module reloading doesn't leak a new
 * file handle on every edit. Safe as process-wide state: the connection holds
 * no request-scoped data.
 */
const globalForDb = globalThis as unknown as { dayzeroDb?: ReturnType<typeof createClient> };

export const db = globalForDb.dayzeroDb ?? createClient();

globalForDb.dayzeroDb = db;

export type Db = typeof db;
