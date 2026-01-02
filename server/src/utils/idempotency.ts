import { Request } from 'express';
import { v4 as uuidv4 } from 'uuid';

/**
 * Get or generate idempotency key from request
 */
export function getIdempotencyKey(req: Request): string {
  // Check header first
  const headerKey = req.headers['x-idempotency-key'];
  if (headerKey && typeof headerKey === 'string') {
    return headerKey;
  }

  // Check body
  if (req.body?.idempotencyKey && typeof req.body.idempotencyKey === 'string') {
    return req.body.idempotencyKey;
  }

  // Generate new key
  return uuidv4();
}

/**
 * Validate idempotency key format (UUID)
 */
export function isValidIdempotencyKey(key: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(key);
}

