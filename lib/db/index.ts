/**
 * Database exports
 *
 * Central export for database client and schema
 */

import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// biome-ignore lint: Forbidden non-null assertion.
const client = postgres(process.env.POSTGRES_URL!);

/**
 * Database client with Drizzle ORM
 * Includes relational query API
 */
export const db = drizzle(client, { schema });

// Re-export schema for convenience
export * from "./schema";
