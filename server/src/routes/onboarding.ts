import { Router } from 'express';
import { clerkAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validation';
import { OnboardingRequestSchema } from '../schemas/backup';
import * as userService from '../services/user';

const router = Router();

/**
 * POST /api/v1/onboarding
 * Complete onboarding
 */
router.post(
  '/',
  clerkAuth,
  validateBody(OnboardingRequestSchema),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      
      const user = await userService.completeOnboarding(userId, {
        frequency: req.body.frequency,
        budgetPreference: req.body.budgetPreference,
        storageLimitGB: 100, // Default
        encryptionEnabled: true,
        twoFactorEnabled: false,
        onboardingCompleted: true,
      });

      // TODO: Create initial backup records for selected folders
      // This would be done by a background worker

      res.status(201).json({
        data: {
          user,
          message: 'Onboarding completed successfully',
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

