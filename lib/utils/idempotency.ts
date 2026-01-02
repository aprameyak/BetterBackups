import { NextRequest } from 'next/server';
import { db } from '../db/index';
import { idempotencyKeys } from '../db/schema';
import { eq, and } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';

/**
 * Get idempotency key from request headers
 */
export function getIdempotencyKeyFromRequest(req: NextRequest): string | undefined {
  const key = req.headers.get('x-idempotency-key');
  return key || undefined;
}

/**
 * Validate idempotency key format (UUID)
 */
export function isValidIdempotencyKey(key: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(key);
}

/**
 * Check if idempotency key has been used
 */
export async function checkIdempotencyKey(
  userId: string,
  key: string
): Promise<{ used: boolean; response?: any }> {
  const [existing] = await db
    .select()
    .from(idempotencyKeys)
    .where(and(eq(idempotencyKeys.userId, userId), eq(idempotencyKeys.idempotencyKey, key)))
    .limit(1);

  if (existing) {
    return { used: true, response: existing.responseData };
  }

  return { used: false };
}

/**
 * Store idempotency key with response
 */
export async function storeIdempotencyKey(
  userId: string,
  key: string,
  operation: string,
  response: any
): Promise<void> {
  await db.insert(idempotencyKeys).values({
    id: uuidv4(),
    userId,
    idempotencyKey: key,
    operation,
    responseData: response as any,
    statusCode: 200,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
  });
}
