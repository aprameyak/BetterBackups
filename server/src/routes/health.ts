import { Router } from 'express';
import { checkDatabaseHealth } from '../db/index.js';

const router = Router();

/**
 * GET /health
 * Health check endpoint
 */
router.get('/', async (_req, res) => {
  const dbHealthy = await checkDatabaseHealth();

  const status = dbHealthy ? 200 : 503;
  const health = {
    status: dbHealthy ? 'healthy' : 'unhealthy',
    timestamp: new Date().toISOString(),
    services: {
      database: dbHealthy ? 'up' : 'down',
    },
  };

  res.status(status).json(health);
});

export default router;

