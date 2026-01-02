import { logger } from '../config/logger.js';

/**
 * Custom application error class
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly code?: string;

  constructor(
    message: string,
    statusCode: number = 500,
    code?: string,
    isOperational: boolean = true
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Validation error
 */
export class ValidationError extends AppError {
  constructor(message: string, public readonly errors?: any[]) {
    super(message, 400, 'VALIDATION_ERROR');
  }
}

/**
 * Not found error
 */
export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    const message = id ? `${resource} with id ${id} not found` : `${resource} not found`;
    super(message, 404, 'NOT_FOUND');
  }
}

/**
 * Unauthorized error
 */
export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

/**
 * Forbidden error
 */
export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(message, 403, 'FORBIDDEN');
  }
}

/**
 * Rate limit error
 */
export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
  }
}

/**
 * External API error
 */
export class ExternalAPIError extends AppError {
  constructor(
    message: string,
    public readonly service: string,
    public readonly originalError?: Error
  ) {
    super(message, 502, 'EXTERNAL_API_ERROR');
  }
}

/**
 * Error handler middleware
 */
export function errorHandler(
  error: Error,
  req: any,
  res: any,
  _next: any
): void {
  // Log error
  if (error instanceof AppError && error.isOperational) {
    logger.warn(
      {
        error: {
          message: error.message,
          code: error.code,
          statusCode: error.statusCode,
        },
        path: req.path,
        method: req.method,
        userId: req.auth?.userId,
      },
      'Operational error'
    );
  } else {
    logger.error(
      {
        error: {
          message: error.message,
          stack: error.stack,
          name: error.constructor.name,
        },
        path: req.path,
        method: req.method,
        userId: req.auth?.userId,
      },
      'Unexpected error'
    );
  }

  // Send error response
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: {
        message: error.message,
        code: error.code,
        ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
      },
    });
  } else {
    // Don't leak internal error details in production
    res.status(500).json({
      error: {
        message: process.env.NODE_ENV === 'development' 
          ? error.message 
          : 'Internal server error',
        code: 'INTERNAL_ERROR',
      },
    });
  }
}

