import { Router } from 'express';
import { clerkAuth } from '../middleware/auth.js';
import * as backupService from '../services/backup.js';
import * as userService from '../services/user.js';

const router = Router();

/**
 * GET /api/v1/savings
 * Get savings information
 */
router.get('/', clerkAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const user = await userService.getUserByClerkId(userId);
    const stats = await backupService.getDashboardStats(user.id);

    // Calculate savings (placeholder logic - would integrate with actual pricing)
    const storageGB = stats.totalStorageBytes / (1024 * 1024 * 1024);
    const typicalCostPerGB = 0.15; // $0.15/GB/month typical cloud backup
    const ourCostPerGB = 0.35; // $0.35/GB/month (example)
    const monthlyCost = storageGB * ourCostPerGB;
    const typicalMonthlyCost = storageGB * typicalCostPerGB;
    const monthlySavings = typicalMonthlyCost - monthlyCost;

    // Calculate total savings (assuming 4 months of data)
    const totalSavings = monthlySavings * 4;

    res.json({
      data: {
        current: {
          monthly: monthlyCost.toFixed(2),
          storageGB: storageGB.toFixed(1),
        },
        typical: {
          monthly: typicalMonthlyCost.toFixed(2),
        },
        savings: {
          monthly: monthlySavings.toFixed(2),
          total: totalSavings.toFixed(2),
          percentage: Math.round((monthlySavings / typicalMonthlyCost) * 100),
        },
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

