import { logger } from '../config/logger.js';
import { env } from '../config/env.js';

export interface RetryOptions {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  backoffMultiplier?: number;
  retryableErrors?: (error: any) => boolean;
}

/**
 * Retry a function with exponential backoff
 */
export async function retry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxAttempts = env.EXTERNAL_API_RETRY_ATTEMPTS + 1,
    initialDelayMs = 1000,
    maxDelayMs = 30000,
    backoffMultiplier = 2,
    retryableErrors = (error: any) => {
      // Retry on network errors, timeouts, and 5xx errors
      if (error.code === 'ECONNRESET' || 
          error.code === 'ETIMEDOUT' || 
          error.code === 'ENOTFOUND' ||
          error.statusCode >= 500) {
        return true;
      }
      return false;
    },
  } = options;

  let lastError: any;
  let delay = initialDelayMs;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;

      // Don't retry if it's the last attempt or error is not retryable
      if (attempt === maxAttempts || !retryableErrors(error)) {
        logger.warn(
          { attempt, maxAttempts, error: error.message },
          'Retry failed, not retrying'
        );
        throw error;
      }

      logger.warn(
        { attempt, maxAttempts, delay, error: error.message },
        'Retry attempt failed, retrying'
      );

      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, delay));

      // Exponential backoff
      delay = Math.min(delay * backoffMultiplier, maxDelayMs);
    }
  }

  throw lastError;
}

/**
 * Timeout wrapper for promises
 */
export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number = env.EXTERNAL_API_TIMEOUT_MS,
  errorMessage: string = 'Operation timed out'
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`${errorMessage} (${timeoutMs}ms)`));
      }, timeoutMs);
    }),
  ]);
}

/**
 * Retry with timeout
 */
export async function retryWithTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number = env.EXTERNAL_API_TIMEOUT_MS,
  retryOptions: RetryOptions = {}
): Promise<T> {
  return retry(
    () => withTimeout(fn(), timeoutMs),
    retryOptions
  );
}

