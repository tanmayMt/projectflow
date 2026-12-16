import { PrismaClient } from "@prisma/client";

function pooledDatabaseUrl() {
  const raw = process.env.DATABASE_URL;
  if (!raw) return raw;
  try {
    const url = new URL(raw);
    if (!url.searchParams.has("connection_limit")) url.searchParams.set("connection_limit", "5");
    if (!url.searchParams.has("pool_timeout")) url.searchParams.set("pool_timeout", "20");
    return url.toString();
  } catch {
    return raw;
  }
}

export const prisma = new PrismaClient({
  datasources: { db: { url: pooledDatabaseUrl() } },
  log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
});
