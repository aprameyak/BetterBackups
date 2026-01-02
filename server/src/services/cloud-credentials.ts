import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { userSecrets } from '../db/schema.js';
import { logger } from '../config/logger.js';
import { encryptionService } from './encryption.js';
import type { CloudCredentials, CloudProvider } from '../types/index.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Store user's cloud provider credentials (encrypted)
 */
export async function storeCloudCredentials(
  userId: string,
  credentials: CloudCredentials
): Promise<void> {
  // Encrypt credentials
  const credentialsJson = JSON.stringify(credentials);
  const encrypted = encryptionService.encrypt(credentialsJson);

  // Check if credentials exist for this provider
  const existing = await db
    .select()
    .from(userSecrets)
    .where(and(
      eq(userSecrets.userId, userId),
      eq(userSecrets.secretName, `cloud_credentials_${credentials.provider}`),
      eq(userSecrets.isActive, true)
    ))
    .limit(1);

  if (existing.length > 0) {
    // Update existing
    await db
      .update(userSecrets)
      .set({
        encryptedValue: encrypted,
        cloudProvider: credentials.provider,
        updatedAt: new Date(),
      })
      .where(eq(userSecrets.id, existing[0].id));

    logger.info({ userId, provider: credentials.provider }, 'Updated cloud credentials');
  } else {
    // Create new
    await db.insert(userSecrets).values({
      id: uuidv4(),
      userId,
      secretName: `cloud_credentials_${credentials.provider}`,
      secretType: 'cloud_credentials',
      encryptedValue: encrypted,
      cloudProvider: credentials.provider,
      isActive: true,
    });

    logger.info({ userId, provider: credentials.provider }, 'Stored cloud credentials');
  }
}

/**
 * Retrieve and decrypt user's cloud credentials
 */
export async function getCloudCredentials(
  userId: string,
  provider: CloudProvider
): Promise<CloudCredentials> {
  const [secret] = await db
    .select()
    .from(userSecrets)
    .where(and(
      eq(userSecrets.userId, userId),
      eq(userSecrets.secretName, `cloud_credentials_${provider}`),
      eq(userSecrets.isActive, true)
    ))
    .limit(1);

  if (!secret || !secret.encryptedValue) {
    throw new Error(`Cloud credentials for ${provider} not configured`);
  }

  const decrypted = encryptionService.decrypt(secret.encryptedValue);
  return JSON.parse(decrypted) as CloudCredentials;
}

/**
 * List all configured cloud providers for a user
 */
export async function listUserCloudProviders(userId: string): Promise<CloudProvider[]> {
  const secrets = await db
    .select()
    .from(userSecrets)
    .where(and(
      eq(userSecrets.userId, userId),
      eq(userSecrets.secretType, 'cloud_credentials'),
      eq(userSecrets.isActive, true)
    ));

  return secrets
    .map(s => s.cloudProvider)
    .filter((p): p is CloudProvider => p !== null) as CloudProvider[];
}

/**
 * Delete cloud credentials for a provider
 */
export async function deleteCloudCredentials(
  userId: string,
  provider: CloudProvider
): Promise<void> {
  await db
    .update(userSecrets)
    .set({ isActive: false, updatedAt: new Date() })
    .where(and(
      eq(userSecrets.userId, userId),
      eq(userSecrets.secretName, `cloud_credentials_${provider}`)
    ));

  logger.info({ userId, provider }, 'Deleted cloud credentials');
}

