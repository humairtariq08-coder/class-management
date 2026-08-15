import "server-only";

import { createPostgresConnection } from "./connection";

type DatabaseConnection = ReturnType<typeof createPostgresConnection>;

let connection: DatabaseConnection | undefined;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getDatabase(): DatabaseConnection["db"] {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is required for persistent ClassSync operations.",
    );
  }

  connection ??= createPostgresConnection(url);
  return connection.db;
}
