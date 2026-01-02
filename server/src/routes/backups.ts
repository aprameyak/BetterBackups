import { Router } from 'express';
import { clerkAuth } from '../middleware/auth.js';
import { validateBody, validateQuery, validateParams } from '../middleware/validation.js';
import {
  CreateBackupRequestSchema,
  ListBackupsQuerySchema,
  RestoreRequestSchema,
} from '../schemas/backup.js';
import { z } from 'zod';
import * as backupService from '../services/backup.js';
import * as userService from '../services/user.js';
import { logger } from '../config/logger.js';
import { getIdempotencyKey } from '../utils/idempotency.js';

const router = Router();

/**
 * GET /api/v1/backups
 * List user's backups
 */
router.get(
  '/',
  clerkAuth,
  validateQuery(ListBackupsQuerySchema as any),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      
      // After validateQuery, req.query is already transformed by Zod
      const query = req.query as unknown as { page: number; limit: number; status?: string; folderName?: string };
      
      const result = await backupService.listBackups(user.id, {
        page: query.page || 1,
        limit: query.limit || 20,
        status: query.status as any,
        folderName: query.folderName,
      });

      res.json({
        data: result.backups,
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: Math.ceil(result.total / result.limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/backups/:id
 * Get backup by ID
 */
router.get(
  '/:id',
  clerkAuth,
  validateParams(z.object({ id: z.string().uuid() })),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      const backup = await backupService.getBackupById(req.params.id, user.id);

      res.json({ data: backup });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/backups
 * Create a new backup
 */
router.post(
  '/',
  clerkAuth,
  validateBody(CreateBackupRequestSchema),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      const idempotencyKey = getIdempotencyKey(req);

      const backup = await backupService.createBackup(
        user.id,
        req.body.folderName,
        req.body.folderPath,
        idempotencyKey
      );

      res.status(201).json({ data: backup });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/v1/backups/:id/restore
 * Initiate restore operation
 */
router.post(
  '/:id/restore',
  clerkAuth,
  validateParams(z.object({ id: z.string().uuid() })),
  validateBody(RestoreRequestSchema.extend({ backupId: z.string().uuid().optional() })),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      const backupId = req.params.id;
      
      // Verify backup belongs to user
      const backup = await backupService.getBackupById(backupId, user.id);
      
      if (backup.status !== 'completed') {
        res.status(400).json({
          error: {
            message: 'Backup is not completed and cannot be restored',
            code: 'INVALID_BACKUP_STATUS',
          },
        });
        return;
      }

      // TODO: Implement actual restore logic
      // For now, return success
      const idempotencyKey = getIdempotencyKey(req);
      
      logger.info({ userId: user.id, backupId, idempotencyKey }, 'Restore initiated');

      res.status(202).json({
        data: {
          restoreId: `restore-${Date.now()}`,
          backupId,
          status: 'pending',
          message: 'Restore operation initiated',
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

