import { createPostgresConnection } from "../src/lib/database/connection";
import { seedDatabase } from "../src/lib/database/seed";

const url = process.env.DIRECT_URL?.trim() ?? process.env.DATABASE_URL?.trim();

if (!url) {
  throw new Error("Set DIRECT_URL (preferred) or DATABASE_URL before seeding.");
}

if (
  process.env.NODE_ENV === "production" &&
  process.env.ALLOW_PRODUCTION_SEED !== "true"
) {
  throw new Error(
    "Production seeding is disabled. Set ALLOW_PRODUCTION_SEED=true only after reviewing the seed data.",
  );
}

const connection = createPostgresConnection(url);

try {
  await seedDatabase(connection.db);
  console.info("ClassSync development seed completed.");
} finally {
  await connection.close();
}
