import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { RateLimitError } from '../utils/errors.js';
import { logger } from '../config/logger.js';

/**
 * Security headers middleware
 */
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
});

/**
 * CORS configuration
 */
export const corsMiddleware = cors({
  origin: (origin, callback) => {
    // In development, allow all origins
    if (env.NODE_ENV === 'development' || !origin) {
      callback(null, true);
      return;
    }

    // In production, validate against allowed origins
    const allowedOrigins = env.ALLOWED_ORIGINS?.split(',').map(o => o.trim()) || [];
    
    if (allowedOrigins.length === 0) {
      logger.warn('No ALLOWED_ORIGINS configured in production - allowing all origins (not recommended)');
      callback(null, true);
      return;
    }

    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn({ origin, allowedOrigins }, 'CORS: Origin not allowed');
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Idempotency-Key'],
});

/**
 * Rate limiting middleware
 */
export const rateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX_REQUESTS,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, _res: Response) => {
    throw new RateLimitError('Rate limit exceeded. Please try again later.');
  },
  // Skip rate limiting for certain paths
  skip: (req: Request) => {
    // Skip health checks
    return req.path === '/health' || req.path === '/api/health';
  },
});

/**
 * Strict rate limiter for sensitive endpoints
 */
export const strictRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per 15 minutes
  message: 'Too many requests to this sensitive endpoint',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, _res: Response) => {
    throw new RateLimitError('Rate limit exceeded for this endpoint.');
  },
});

/**
 * Request ID middleware for tracing
 */
export function requestId(req: Request, res: Response, next: NextFunction): void {
  const requestId = req.headers['x-request-id'] || 
                   req.headers['x-idempotency-key'] || 
                   `req-${Date.now()}-${Math.random().toString(36).substring(7)}`;
  
  req.headers['x-request-id'] = requestId as string;
  res.setHeader('X-Request-ID', requestId as string);
  
  next();
}

/**
 * Validate content type
 * Skips validation for storage routes (which use raw binary data)
 */
export function validateContentType(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Skip validation for storage routes (they use raw body parser)
  if (req.path.startsWith('/api/v1/storage')) {
    return next();
  }

  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    const contentType = req.headers['content-type'];
    if (!contentType || !contentType.includes('application/json')) {
      res.status(400).json({
        error: {
          message: 'Content-Type must be application/json',
          code: 'INVALID_CONTENT_TYPE',
        },
      });
      return;
    }
  }
  next();
}

/**
 * Request size limit (10MB)
 */
export function requestSizeLimit(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const contentLength = req.headers['content-length'];
  const maxSize = 10 * 1024 * 1024; // 10MB
  
  if (contentLength && parseInt(contentLength) > maxSize) {
    res.status(413).json({
      error: {
        message: 'Request payload too large',
        code: 'PAYLOAD_TOO_LARGE',
      },
    });
    return;
  }
  
  next();
}

