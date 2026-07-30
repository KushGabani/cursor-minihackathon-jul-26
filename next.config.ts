import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ship the seeded SQLite file with every serverless function that touches
  // the DB. Without this, Vercel file tracing drops `db/dayzero.db` and every
  // route dies with SQLITE_CANTOPEN.
  outputFileTracingIncludes: {
    "/": ["./db/dayzero.db"],
    "/api/**/*": ["./db/dayzero.db"],
  },
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
