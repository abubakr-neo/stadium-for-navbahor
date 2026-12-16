import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

declare global {
  var __navbahorPrisma: PrismaClient | undefined;
  var __navbahorPool: Pool | undefined;
}

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }

  const pool =
    globalThis.__navbahorPool ??
    (globalThis.__navbahorPool = new Pool({
      connectionString,
    }));

  const adapter = new PrismaPg(pool);

  return new PrismaClient({ adapter });
}

export function getDb(): PrismaClient {
  if (!globalThis.__navbahorPrisma) {
    globalThis.__navbahorPrisma = createPrismaClient();
  }

  return globalThis.__navbahorPrisma;
}
