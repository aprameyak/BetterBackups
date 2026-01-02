import { eq, and } from 'drizzle-orm';
import { db } from '../db/index.js';
import { userSecrets } from '../db/schema.js';
import { logger } from '../config/logger.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Store encrypted user secret in database
 */
export async function storeEncryptedSecret(
  userId: string,
  secretName: string,
  encryptedValue: string,
  secretType: string,
  metadata?: Record<string, any>
): Promise<void> {
  // Check if secret exists
  const existing = await db
    .select()
    .from(userSecrets)
    .where(and(
      eq(userSecrets.userId, userId),
      eq(userSecrets.secretName, secretName)
    ))
    .limit(1);

  if (existing.length > 0) {
    // Update existing
    await db
      .update(userSecrets)
      .set({
        encryptedValue,
        updatedAt: new Date(),
      })
      .where(eq(userSecrets.id, existing[0].id));

    logger.info({ userId, secretName }, 'Updated encrypted secret');
  } else {
    // Create new
    await db.insert(userSecrets).values({
      id: uuidv4(),
      userId,
      secretName,
      secretType,
      encryptedValue,
      isActive: true,
      ...metadata,
    });

    logger.info({ userId, secretName }, 'Created encrypted secret');
  }
}

/**
 * Get encrypted secret value from database
 */
export async function getEncryptedSecretValue(
  userId: string,
  secretName: string
): Promise<string | null> {
  const [secret] = await db
    .select()
    .from(userSecrets)
    .where(and(
      eq(userSecrets.userId, userId),
      eq(userSecrets.secretName, secretName),
      eq(userSecrets.isActive, true)
    ))
    .limit(1);

  return secret?.encryptedValue || null;
}

/**
 * Get encrypted secret metadata
 */
export async function getEncryptedSecretMetadata(
  userId: string,
  secretName: string
): Promise<typeof userSecrets.$inferSelect | null> {
  const [secret] = await db
    .select()
    .from(userSecrets)
    .where(and(
      eq(userSecrets.userId, userId),
      eq(userSecrets.secretName, secretName)
    ))
    .limit(1);

  return secret || null;
}

