import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  __lenteaPool?: Pool;
};

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  const needsSsl =
    connectionString.includes("sslmode=require") ||
    connectionString.includes(".neon.tech");

  return new Pool({
    connectionString,
    max: process.env.NODE_ENV === "production" ? 5 : 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });
}

export function getPool(): Pool {
  if (!globalForDb.__lenteaPool) {
    globalForDb.__lenteaPool = createPool();
  }
  return globalForDb.__lenteaPool;
}

export const db = new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
  get(_target, prop, receiver) {
    const instance = drizzle(getPool(), { schema });
    return Reflect.get(instance, prop, receiver);
  },
});

export async function closeDb(): Promise<void> {
  if (globalForDb.__lenteaPool) {
    await globalForDb.__lenteaPool.end();
    globalForDb.__lenteaPool = undefined;
  }
}
