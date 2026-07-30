import path from "node:path";

/**
 * Single source of truth for the SQLite location, shared by the app, the seed
 * script and drizzle-kit. Literal segments keep the path statically analyzable
 * so Next.js file tracing includes the database in the deployment bundle.
 */
export const DB_FILE = path.join(process.cwd(), "db", "dayzero.db");

export const MIGRATIONS_DIR = path.join(process.cwd(), "db", "migrations");

export const DATA_DIR = path.join(process.cwd(), "data");
