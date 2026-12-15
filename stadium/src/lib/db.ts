import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import { PrismaPGliteAdapterFactory } from "prisma-pglite/dist/adapter/prisma-pglite-adapter/pglite.js";

declare global {
  var __navbahorPrismaPromise: Promise<PrismaClient> | undefined;
}

async function createPrismaClient(): Promise<PrismaClient> {
  const usePglite = process.env.USE_PGLITE !== "false";

  if (usePglite) {
    const dbDir = path.resolve(
      process.cwd(),
      process.env.PGLITE_DATA_DIR || "./prisma/pglite-data"
    );
    fs.mkdirSync(dbDir, { recursive: true });

    const pglite = new PGlite(dbDir);
    await pglite.waitReady;

    // Check if schema has been pushed to this PGlite instance yet
    const check = await pglite.query<{ exists: boolean }>(
      `SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'User'
      ) AS "exists";`
    );

    if (!check.rows[0]?.exists) {
      const initSqlPath = path.resolve(process.cwd(), "prisma/init.sql");
      const initSql = fs.readFileSync(initSqlPath, "utf8");
      await pglite.exec(initSql);
    }

    const adapter = new PrismaPGliteAdapterFactory(pglite);
    return new PrismaClient({ adapter });
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL must be configured when USE_PGLITE=false");
  }
  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

export async function getDb(): Promise<PrismaClient> {
  if (!globalThis.__navbahorPrismaPromise) {
    globalThis.__navbahorPrismaPromise = createPrismaClient();
  }
  return globalThis.__navbahorPrismaPromise;
}
