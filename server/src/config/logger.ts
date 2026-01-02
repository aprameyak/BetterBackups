import pino from 'pino';
import { env } from './env.js';

// List of keys that should never be logged (secrets, tokens, etc.)
const SENSITIVE_KEYS = [
  'password',
  'secret',
  'token',
  'key',
  'apiKey',
  'apikey',
  'auth',
  'authorization',
  'credential',
  'credentials',
  'accessKey',
  'secretKey',
  'privateKey',
  'private_key',
  'session',
  'cookie',
];

/**
 * Recursively sanitizes an object by redacting sensitive keys
 */
function sanitizeObject(obj: any, depth = 0): any {
  if (depth > 10) return '[Max Depth Reached]'; // Prevent infinite recursion
  
  if (obj === null || obj === undefined) return obj;
  
  if (typeof obj !== 'object') return obj;
  
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item, depth + 1));
  }
  
  const sanitized: Record<string, any> = {};
  
  for (const [key, value] of Object.entries(obj)) {
    const lowerKey = key.toLowerCase();
    const isSensitive = SENSITIVE_KEYS.some(sensitive => lowerKey.includes(sensitive));
    
    if (isSensitive) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeObject(value, depth + 1);
    } else {
      sanitized[key] = value;
    }
  }
  
  return sanitized;
}

/**
 * Custom serializer to sanitize logs
 */
const serializers = {
  req: (req: any) => {
    const sanitized = {
      method: req.method,
      url: req.url,
      headers: sanitizeObject(req.headers),
      query: sanitizeObject(req.query),
      params: sanitizeObject(req.params),
    };
    return sanitized;
  },
  res: (res: any) => ({
    statusCode: res.statusCode,
  }),
  err: (err: any) => ({
    type: err.constructor.name,
    message: err.message,
    stack: err.stack,
    code: err.code,
    statusCode: err.statusCode,
  }),
};

export const logger = pino({
  level: env.LOG_LEVEL,
  transport: env.NODE_ENV === 'development' ? {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'HH:MM:ss Z',
      ignore: 'pid,hostname',
    },
  } : undefined,
  serializers,
  formatters: {
    level: (label) => {
      return { level: label };
    },
  },
  redact: {
    paths: SENSITIVE_KEYS,
    remove: true,
  },
});

/**
 * Helper to safely log objects with automatic sanitization
 */
export function safeLog(data: any): any {
  return sanitizeObject(data);
}

