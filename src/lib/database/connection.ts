import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export function createPostgresConnection(url: string) {
  const queryClient = postgres(url, {
    max: 5,
    prepare: false,
    idle_timeout: 20,
    connect_timeout: 10,
  });

  return {
    db: drizzle(queryClient, { schema }),
    close: () => queryClient.end(),
  };
}

export type ClassSyncDatabase = ReturnType<
  typeof createPostgresConnection
>["db"];
