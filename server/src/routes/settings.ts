import { Router } from 'express';
import { clerkAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validation';
import { UpdateSettingsRequestSchema } from '../schemas/backup';
import * as userService from '../services/user';

const router = Router();

/**
 * GET /api/v1/settings
 * Get user settings
 */
router.get('/', clerkAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const user = await userService.getUserByClerkId(userId);

    res.json({
      data: {
        frequency: user.frequency,
        budgetPreference: user.budgetPreference,
        storageLimitGB: user.storageLimitGB,
        encryptionEnabled: user.encryptionEnabled,
        twoFactorEnabled: user.twoFactorEnabled,
        onboardingCompleted: user.onboardingCompleted,
      },
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/v1/settings
 * Update user settings
 */
router.patch(
  '/',
  clerkAuth,
  validateBody(UpdateSettingsRequestSchema),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.updateUserSettings(userId, req.body);

      res.json({
        data: {
          frequency: user.frequency,
          budgetPreference: user.budgetPreference,
          storageLimitGB: user.storageLimitGB,
          encryptionEnabled: user.encryptionEnabled,
          twoFactorEnabled: user.twoFactorEnabled,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

