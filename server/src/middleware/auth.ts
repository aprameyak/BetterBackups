import { Request, Response, NextFunction } from 'express';
import { requireAuth } from '@clerk/express';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/errors.js';

/**
 * Extend Express Request to include authenticated user
 */
declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        sessionId: string;
        orgId?: string;
        orgRole?: string;
      };
    }
  }
}

/**
 * Clerk authentication middleware
 * Validates Clerk session token and attaches user context to request
 */
export const clerkAuth = requireAuth({
  secretKey: env.CLERK_SECRET_KEY,
});

/**
 * Optional authentication - doesn't fail if no token provided
 */
export async function optionalAuth(
  _req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  // For optional auth, just pass through
  // In production, you might want to use Clerk's optional auth middleware
  next();
}

/**
 * Require specific organization role
 */
export function requireOrgRole(role: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      throw new AppError('Authentication required', 401);
    }

    if (req.auth.orgRole !== role) {
      throw new AppError(`Requires organization role: ${role}`, 403);
    }

    next();
  };
}

/**
 * Require organization membership
 */
export function requireOrg(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    throw new AppError('Authentication required', 401);
  }

  if (!req.auth.orgId) {
    throw new AppError('Organization membership required', 403);
  }

  next();
}
