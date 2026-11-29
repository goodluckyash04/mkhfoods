import { neon, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import {
  drizzle as drizzlePool,
  type NeonDatabase,
} from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ||
  "postgresql://placeholder:placeholder@localhost:5432/placeholder";

const sql = neon(connectionString);

export const db = drizzle(sql, { schema });

export type PoolTransaction = Parameters<
  Parameters<NeonDatabase<typeof schema>["transaction"]>[0]
>[0];

/**
 * Runs an interactive ACID transaction using the neon-serverless Pool driver.
 * Used for atomic multi-row writes where neon-http lacks interactive transactions.
 */
export async function withTransaction<T>(
  fn: (tx: PoolTransaction) => Promise<T>,
): Promise<T> {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL environment variable is not set.");
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const poolDb = drizzlePool(pool, { schema });
    return await poolDb.transaction(fn);
  } finally {
    await pool.end();
  }
}
