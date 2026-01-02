import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { env } from '../config/env';
import { logger } from '../config/logger';
import * as schema from './schema';

const { Pool } = pg;

// Create connection pool
// For serverless (Vercel), use smaller pool and connection reuse
const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: process.env.VERCEL ? 5 : 20, // Smaller pool for serverless
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  // Serverless-friendly settings
  allowExitOnIdle: true,
});

// Test connection
pool.on('connect', () => {
  logger.info('Database connection established');
});

pool.on('error', (err) => {
  logger.error({ error: err }, 'Database connection error');
});

// Create Drizzle instance
export const db = drizzle(pool, { schema });

// Health check
export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    const result = await pool.query('SELECT 1');
    return result.rows.length > 0;
  } catch (error) {
    logger.error({ error }, 'Database health check failed');
    return false;
  }
}

// Graceful shutdown
export async function closeDatabase(): Promise<void> {
  await pool.end();
  logger.info('Database connection pool closed');
}

