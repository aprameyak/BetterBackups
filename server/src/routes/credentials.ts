import { Router } from 'express';
import { clerkAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validation.js';
import { CloudCredentialsSchema } from '../schemas/backup.js';
import * as cloudCredentialsService from '../services/cloud-credentials.js';
import * as userService from '../services/user.js';
import { StorageManager } from '../services/storage-manager.js';
import { logger } from '../config/logger.js';

const router = Router();

/**
 * POST /api/v1/credentials/cloud
 * Store user's cloud provider credentials (encrypted)
 */
router.post(
  '/cloud',
  clerkAuth,
  validateBody(CloudCredentialsSchema),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      
      await cloudCredentialsService.storeCloudCredentials(user.id, req.body);

      logger.info({ userId: user.id, provider: req.body.provider }, 'User cloud credentials stored');

      res.status(201).json({
        data: {
          message: 'Cloud credentials stored successfully',
          provider: req.body.provider,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/credentials/cloud
 * List all configured cloud providers for user
 */
router.get(
  '/cloud',
  clerkAuth,
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      
      const providers = await cloudCredentialsService.listUserCloudProviders(user.id);

      res.json({
        data: {
          providers,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/credentials/cloud/:provider
 * Check if user has credentials for a specific provider
 */
router.get(
  '/cloud/:provider',
  clerkAuth,
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      const provider = req.params.provider as any;
      
      try {
        await cloudCredentialsService.getCloudCredentials(user.id, provider);
        res.json({
          data: {
            configured: true,
            provider,
          },
        });
      } catch (error: any) {
        if (error.message.includes('not configured')) {
          res.json({
            data: {
              configured: false,
              provider,
            },
          });
        } else {
          throw error;
        }
      }
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /api/v1/credentials/cloud/:provider
 * Remove user's cloud credentials for a provider
 */
router.delete(
  '/cloud/:provider',
  clerkAuth,
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      const provider = req.params.provider as any;
      
      await cloudCredentialsService.deleteCloudCredentials(user.id, provider);
      
      logger.info({ userId: user.id, provider }, 'User cloud credentials removed');

      res.json({
        data: {
          message: 'Cloud credentials removed successfully',
          provider,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/credentials/providers
 * List all available cloud storage providers with pricing
 */
router.get(
  '/providers',
  clerkAuth,
  async (_req, res, next) => {
    try {
      const providers = StorageManager.getAvailableProviders();

      res.json({
        data: {
          providers: providers.map(p => ({
            provider: p.provider,
            pricingPerGB: p.pricing,
            pricingDisplay: `$${p.pricing.toFixed(3)}/GB/month`,
          })),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
