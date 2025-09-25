// lib/prisma.ts
import { PrismaClient } from "@prisma/client";

// Reuse a single Prisma instance in dev (Next.js hot reload)
const globalForPrisma = global as unknown as { prisma?: PrismaClient };

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error("DATABASE_URL is not set");
}

const logLevels = (process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"]) as
  | ("query" | "info" | "warn" | "error")[]
  | undefined;

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: { db: { url: DATABASE_URL } },
    log: logLevels,
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
