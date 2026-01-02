import express from 'express';
import compression from 'compression';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler } from './utils/errors.js';
import {
  securityHeaders,
  corsMiddleware,
  rateLimiter,
  requestId,
  validateContentType,
  requestSizeLimit,
} from './middleware/security.js';

// Routes
import healthRouter from './routes/health.js';
import onboardingRouter from './routes/onboarding.js';
import dashboardRouter from './routes/dashboard.js';
import backupsRouter from './routes/backups.js';
import settingsRouter from './routes/settings.js';
import savingsRouter from './routes/savings.js';
import credentialsRouter from './routes/credentials.js';
import storageRouter from './routes/storage.js';

const app = express();

// Trust proxy (for rate limiting behind reverse proxy)
app.set('trust proxy', 1);

// Middleware
app.use(pinoHttp({ logger }));
app.use(requestId);
app.use(compression());
app.use(securityHeaders);
app.use(corsMiddleware);

// Raw body parser for storage routes (binary data)
app.use(`${env.API_PREFIX}/${env.API_VERSION}/storage`, express.raw({ type: '*/*', limit: '10gb' }));

// JSON parser for other routes
app.use(express.json({ limit: '10mb' }));
app.use(validateContentType);
app.use(requestSizeLimit);

// Health check (no rate limiting)
app.use('/health', healthRouter);

// API routes with rate limiting
app.use(`${env.API_PREFIX}/${env.API_VERSION}`, rateLimiter);
app.use(`${env.API_PREFIX}/${env.API_VERSION}/onboarding`, onboardingRouter);
app.use(`${env.API_PREFIX}/${env.API_VERSION}/dashboard`, dashboardRouter);
app.use(`${env.API_PREFIX}/${env.API_VERSION}/backups`, backupsRouter);
app.use(`${env.API_PREFIX}/${env.API_VERSION}/settings`, settingsRouter);
app.use(`${env.API_PREFIX}/${env.API_VERSION}/savings`, savingsRouter);
app.use(`${env.API_PREFIX}/${env.API_VERSION}/credentials`, credentialsRouter);
app.use(`${env.API_PREFIX}/${env.API_VERSION}/storage`, storageRouter);

// Error handling (must be last)
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: {
      message: 'Route not found',
      code: 'NOT_FOUND',
      path: req.path,
    },
  });
});

// Graceful shutdown
const server = app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
      env: env.NODE_ENV,
      apiVersion: env.API_VERSION,
    },
    'Server started'
  );
});

// Graceful shutdown handlers
const shutdown = async (signal: string) => {
  logger.info({ signal }, 'Shutdown signal received');
  
  server.close(async () => {
    logger.info('HTTP server closed');
    
    // Close database connections
    const { closeDatabase } = await import('./db/index.js');
    await closeDatabase();
    
    process.exit(0);
  });

  // Force shutdown after 10 seconds
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Unhandled error handlers
process.on('unhandledRejection', (reason, promise) => {
  logger.error({ reason, promise }, 'Unhandled promise rejection');
});

process.on('uncaughtException', (error) => {
  logger.error({ error }, 'Uncaught exception');
  process.exit(1);
});

export default app;

