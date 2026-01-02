import { Router } from 'express';
import { clerkAuth } from '../middleware/auth.js';
import * as backupService from '../services/backup.js';
import * as userService from '../services/user.js';

const router = Router();

/**
 * GET /api/v1/dashboard
 * Get dashboard statistics
 */
router.get('/', clerkAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const user = await userService.getUserByClerkId(userId);
    const stats = await backupService.getDashboardStats(user.id);

    // Get recent backups
    const { backups } = await backupService.listBackups(user.id, {
      page: 1,
      limit: 5,
    });

    res.json({
      data: {
        storage: {
          used: stats.totalStorageBytes,
          limit: stats.storageLimitBytes,
          usedGB: (stats.totalStorageBytes / (1024 * 1024 * 1024)).toFixed(1),
          limitGB: (stats.storageLimitBytes / (1024 * 1024 * 1024)).toFixed(0),
          percentage: stats.storageLimitBytes > 0
            ? Math.round((stats.totalStorageBytes / stats.storageLimitBytes) * 100)
            : 0,
        },
        files: {
          total: stats.fileCount,
        },
        backups: {
          total: stats.backupCount,
          lastBackupAt: stats.lastBackupAt,
        },
        recentBackups: backups,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

