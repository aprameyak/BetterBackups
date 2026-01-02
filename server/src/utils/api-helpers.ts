import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError, ValidationError } from './errors';
import { logger } from '../config/logger';

export function handleApiError(error: unknown): NextResponse {
  // Handle Zod validation errors
  if (error instanceof ZodError) {
    const formattedErrors = error.errors.map(err => ({
      path: err.path.join('.'),
      message: err.message,
      code: err.code,
    }));
    
    logger.warn({ errors: formattedErrors }, 'Validation error');
    
    return NextResponse.json(
      {
        error: {
          message: 'Invalid request',
          code: 'VALIDATION_ERROR',
          details: formattedErrors,
        },
      },
      { status: 400 }
    );
  }

  // Handle AppError
  if (error instanceof AppError) {
    if (error.isOperational) {
      logger.warn(
        {
          error: {
            message: error.message,
            code: error.code,
            statusCode: error.statusCode,
          },
        },
        'Operational error'
      );
    } else {
      logger.error(
        {
          error: {
            message: error.message,
            stack: error.stack,
          },
        },
        'Application error'
      );
    }

    return NextResponse.json(
      {
        error: {
          message: error.message,
          code: error.code,
          ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
        },
      },
      { status: error.statusCode }
    );
  }

  // Handle unexpected errors
  logger.error(
    {
      error: {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      },
    },
    'Unexpected error'
  );

  return NextResponse.json(
    {
      error: {
        message:
          process.env.NODE_ENV === 'development' && error instanceof Error
            ? error.message
            : 'Internal server error',
        code: 'INTERNAL_ERROR',
      },
    },
    { status: 500 }
  );
}

