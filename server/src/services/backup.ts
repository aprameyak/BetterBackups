import { eq, and, desc, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { backups, users, idempotencyKeys } from '../db/schema.js';
import { logger } from '../config/logger.js';
import { NotFoundError, ValidationError } from '../utils/errors.js';
import { v4 as uuidv4 } from 'uuid';
import { getIdempotencyKey, isValidIdempotencyKey } from '../utils/idempotency.js';
import { kmsService } from './kms.js';
import type { BackupStatus } from '../types/index.js';

/**
 * Get user's total storage usage in bytes
 */
export async function getUserStorageUsage(userId: string): Promise<number> {
  const result = await db
    .select({ total: sql<number>`COALESCE(SUM(${backups.sizeBytes}), 0)` })
    .from(backups)
    .where(eq(backups.userId, userId));

  return result[0]?.total || 0;
}

/**
 * Create a new backup record
 */
export async function createBackup(
  userId: string,
  folderName: string,
  folderPath: string,
  idempotencyKey?: string
): Promise<typeof backups.$inferSelect> {
  // Check idempotency if key provided
  if (idempotencyKey && isValidIdempotencyKey(idempotencyKey)) {
    const existing = await db
      .select()
      .from(idempotencyKeys)
      .where(
        and(
          eq(idempotencyKeys.id, idempotencyKey),
          eq(idempotencyKeys.userId, userId),
          eq(idempotencyKeys.operation, 'create_backup')
        )
      )
      .limit(1);

    if (existing.length > 0 && existing[0].response) {
      logger.info({ userId, idempotencyKey }, 'Idempotent request - returning cached response');
      // Return the cached backup ID from response
      const cachedBackupId = existing[0].response.backupId;
      const [backup] = await db.select().from(backups).where(eq(backups.id, cachedBackupId)).limit(1);
      if (backup) return backup;
    }
  }

  // Check storage limit
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (user.length === 0) {
    throw new NotFoundError('User', userId);
  }

  const currentUsage = await getUserStorageUsage(userId);
  const storageLimitBytes = user[0].storageLimitGB * 1024 * 1024 * 1024;

  // Note: We don't check here since we don't know the size yet
  // This will be checked when the backup actually completes

  // Create backup record
  const backupId = uuidv4();
  const [backup] = await db
    .insert(backups)
    .values({
      id: backupId,
      userId,
      folderName,
      folderPath,
      status: 'pending',
      fileCount: 0,
      sizeBytes: 0,
    })
    .returning();

  // Store idempotency key if provided
  if (idempotencyKey && isValidIdempotencyKey(idempotencyKey)) {
    await db.insert(idempotencyKeys).values({
      id: idempotencyKey,
      userId,
      operation: 'create_backup',
      response: { backupId },
      statusCode: 201,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
    });
  }

  logger.info({ userId, backupId, folderName }, 'Created backup record');
  return backup;
}

/**
 * Get backup by ID (with user ownership check)
 */
export async function getBackupById(
  backupId: string,
  userId: string
): Promise<typeof backups.$inferSelect> {
  const [backup] = await db
    .select()
    .from(backups)
    .where(and(eq(backups.id, backupId), eq(backups.userId, userId)))
    .limit(1);

  if (!backup) {
    throw new NotFoundError('Backup', backupId);
  }

  return backup;
}

/**
 * List user's backups
 */
export async function listBackups(
  userId: string,
  options: {
    page?: number;
    limit?: number;
    status?: BackupStatus;
    folderName?: string;
  } = {}
): Promise<{
  backups: Array<typeof backups.$inferSelect>;
  total: number;
  page: number;
  limit: number;
}> {
  const page = options.page || 1;
  const limit = options.limit || 20;
  const offset = (page - 1) * limit;

  const conditions = [eq(backups.userId, userId)];
  
  if (options.status) {
    conditions.push(eq(backups.status, options.status));
  }
  
  if (options.folderName) {
    conditions.push(eq(backups.folderName, options.folderName));
  }

  const whereClause = conditions.length > 1 ? and(...conditions) : conditions[0];

  const [backupsList, totalResult] = await Promise.all([
    db
      .select()
      .from(backups)
      .where(whereClause)
      .orderBy(desc(backups.updatedAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(backups)
      .where(whereClause),
  ]);

  return {
    backups: backupsList,
    total: Number(totalResult[0]?.count || 0),
    page,
    limit,
  };
}

/**
 * Update backup status
 */
export async function updateBackupStatus(
  backupId: string,
  userId: string,
  updates: {
    status?: BackupStatus;
    fileCount?: number;
    sizeBytes?: number;
    cloudProvider?: string;
    cloudLocation?: string;
    metadata?: any;
  }
): Promise<typeof backups.$inferSelect> {
  const backup = await getBackupById(backupId, userId);

  // Check storage limit if size is being updated
  if (updates.sizeBytes !== undefined) {
    const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (user.length > 0) {
      const currentUsage = await getUserStorageUsage(userId);
      const newUsage = currentUsage - backup.sizeBytes + updates.sizeBytes;
      const storageLimitBytes = user[0].storageLimitGB * 1024 * 1024 * 1024;

      if (newUsage > storageLimitBytes) {
        throw new ValidationError('Storage limit exceeded');
      }
    }
  }

  const [updated] = await db
    .update(backups)
    .set({
      ...updates,
      updatedAt: new Date(),
      ...(updates.status === 'completed' && !backup.lastBackupAt
        ? { lastBackupAt: new Date() }
        : {}),
    })
    .where(eq(backups.id, backupId))
    .returning();

  logger.info({ backupId, userId, updates }, 'Updated backup status');
  return updated;
}

/**
 * Get dashboard statistics
 */
export async function getDashboardStats(userId: string): Promise<{
  totalStorageBytes: number;
  storageLimitBytes: number;
  fileCount: number;
  backupCount: number;
  lastBackupAt: Date | null;
}> {
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (user.length === 0) {
    throw new NotFoundError('User', userId);
  }

  const [stats] = await db
    .select({
      totalStorage: sql<number>`COALESCE(SUM(${backups.sizeBytes}), 0)`,
      fileCount: sql<number>`COALESCE(SUM(${backups.fileCount}), 0)`,
      backupCount: sql<number>`COUNT(*)`,
      lastBackupAt: sql<Date | null>`MAX(${backups.lastBackupAt})`,
    })
    .from(backups)
    .where(eq(backups.userId, userId));

  return {
    totalStorageBytes: Number(stats?.totalStorage || 0),
    storageLimitBytes: user[0].storageLimitGB * 1024 * 1024 * 1024,
    fileCount: Number(stats?.fileCount || 0),
    backupCount: Number(stats?.backupCount || 0),
    lastBackupAt: stats?.lastBackupAt || null,
  };
}

