import { Request, Response, NextFunction } from 'express';
import { clerkClient } from '@clerk/clerk-sdk-node';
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
export async function clerkAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Missing or invalid authorization header', 401);
    }

    const token = authHeader.substring(7);

    // Verify token with Clerk
    let session;
    try {
      session = await clerkClient.verifyToken(token, {
        secretKey: env.CLERK_SECRET_KEY,
      });
    } catch (error: any) {
      logger.warn({ error: error.message }, 'Invalid Clerk token');
      throw new AppError('Invalid or expired token', 401);
    }

    if (!session || !session.sub) {
      throw new AppError('Invalid session', 401);
    }

    // Attach user context to request
    req.auth = {
      userId: session.sub,
      sessionId: session.sid || '',
      orgId: session.org_id,
      orgRole: session.org_role,
    };

    logger.debug({ userId: session.sub }, 'Authenticated request');
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
    } else {
      logger.error({ error }, 'Authentication error');
      next(new AppError('Authentication failed', 401));
    }
  }
}

/**
 * Optional authentication - doesn't fail if no token provided
 */
export async function optionalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      
      try {
        const session = await clerkClient.verifyToken(token, {
          secretKey: env.CLERK_SECRET_KEY,
        });

        if (session && session.sub) {
          req.auth = {
            userId: session.sub,
            sessionId: session.sid || '',
            orgId: session.org_id,
            orgRole: session.org_role,
          };
        }
      } catch (error) {
        // Token invalid, but continue without auth
        logger.debug('Optional auth token invalid, continuing without auth');
      }
    }
    
    next();
  } catch (error) {
    // Continue without auth on any error
    next();
  }
}

/**
 * Require specific organization role
 */
export function requireOrgRole(role: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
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
export function requireOrg(req: Request, res: Response, next: NextFunction): void {
  if (!req.auth) {
    throw new AppError('Authentication required', 401);
  }

  if (!req.auth.orgId) {
    throw new AppError('Organization membership required', 403);
  }

  next();
}

