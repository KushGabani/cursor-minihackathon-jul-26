/**
 * App-facing database entrypoint.
 *
 * Importing this from a Client Component is a build error — that's the point.
 * Standalone Node scripts can't load `server-only`, so they should import
 * `@/db/client` and `@/db/schema` directly instead.
 */
import "server-only";

export * from "./client";
export * from "./schema";
