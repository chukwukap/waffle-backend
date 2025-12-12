// Database helper utilities

import type { FastifyInstance } from "fastify";
import type { QueryResult, QueryResultRow } from "pg";

/**
 * Execute a parameterized query
 */
export async function query<T extends QueryResultRow>(
  fastify: FastifyInstance,
  sql: string,
  params: any[] = []
): Promise<QueryResult<T>> {
  return await fastify.pg.query<T>(sql, params);
}

/**
 * Execute a query and return first row or null
 */
export async function queryOne<T extends QueryResultRow>(
  fastify: FastifyInstance,
  sql: string,
  params: any[] = []
): Promise<T | null> {
  const result = await query<T>(fastify, sql, params);
  return result.rows[0] || null;
}

/**
 * Execute a transaction
 */
export async function transaction<T>(
  fastify: FastifyInstance,
  callback: (client: any) => Promise<T>
): Promise<T> {
  const client = await fastify.pg.pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Check if error is unique violation
 */
export function isUniqueViolation(error: any): boolean {
  return error.code === "23505";
}

/**
 * Check if error is foreign key violation
 */
export function isForeignKeyViolation(error: any): boolean {
  return error.code === "23503";
}

/**
 * Generate a unique code (for tickets, invites, etc.)
 */
export function generateCode(length: number = 8): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Removed ambiguous chars
  let code = "";
  for (let i = 0; i < length; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
