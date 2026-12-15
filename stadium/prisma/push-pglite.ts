import "dotenv/config";
import { getDb } from "../src/lib/db";

async function main() {
  const db = await getDb();
  await db.$queryRaw`SELECT 1`;
  console.log("PostgreSQL (PGlite) schema initialized successfully.");
  await db.$disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error("Failed to initialize database schema:", err);
  process.exit(1);
});
