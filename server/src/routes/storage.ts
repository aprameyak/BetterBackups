import { Router } from 'express';
import { clerkAuth } from '../middleware/auth.js';
import { validateBody, validateParams, validateQuery } from '../middleware/validation.js';
import { z } from 'zod';
import * as userService from '../services/user.js';
import * as cloudCredentialsService from '../services/cloud-credentials.js';
import { createStorageAdapter } from '../services/storage/index.js';
import { CrudService } from '../services/storage/crud-service.js';
import { Readable } from 'stream';
import type { BudgetPreference } from '../types/index.js';

const router = Router();

/**
 * PUT /api/v1/storage/:provider/:key
 * Store an object
 */
router.put(
  '/:provider/:key(*)',
  clerkAuth,
  validateParams(z.object({
    provider: z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']),
    key: z.string().min(1),
  })),
  validateQuery(z.object({
    contentType: z.string().optional(),
    accessFrequency: z.enum(['frequent', 'occasional', 'rare', 'archive']).optional(),
  })),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      const provider = req.params.provider as any;
      const key = req.params.key;

      // Get user's credentials for this provider
      const credentials = await cloudCredentialsService.getCloudCredentials(user.id, provider);
      const adapter = createStorageAdapter(credentials);
      const crud = new CrudService(adapter, provider, user.budgetPreference as BudgetPreference);

      // Get body as buffer (Express raw parser provides Buffer)
      const body = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');

      const result = await crud.put(key, body, {
        contentType: req.query.contentType as string,
        accessFrequency: (req.query.accessFrequency as any) || 'frequent',
        size: body.length,
      });

      res.status(200).json({
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/v1/storage/:provider/:key
 * Retrieve an object
 */
router.get(
  '/:provider/:key(*)',
  clerkAuth,
  validateParams(z.object({
    provider: z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']),
    key: z.string().min(1),
  })),
  validateQuery(z.object({
    range: z.string().optional(), // Format: "bytes=start-end"
    stream: z.string().optional(),
  }) as any),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      const provider = req.params.provider as any;
      const key = req.params.key;

      const credentials = await cloudCredentialsService.getCloudCredentials(user.id, provider);
      const adapter = createStorageAdapter(credentials);
      const crud = new CrudService(adapter, provider, user.budgetPreference as BudgetPreference);

      // Parse range header
      let range: { start: number; end: number } | undefined;
      if (req.query.range) {
        const match = (req.query.range as string).match(/bytes=(\d+)-(\d+)/);
        if (match) {
          range = { start: parseInt(match[1], 10), end: parseInt(match[2], 10) };
        }
      }

      const streamParam = req.query.stream;
      const shouldStream = streamParam === 'true' || String(streamParam) === 'true' || streamParam === '1';

      const result = await crud.get(key, {
        range,
        stream: shouldStream,
      });

      // Set headers
      res.setHeader('Content-Type', result.contentType || 'application/octet-stream');
      res.setHeader('Content-Length', result.size.toString());
      if (result.etag) {
        res.setHeader('ETag', result.etag);
      }
      res.setHeader('Last-Modified', result.lastModified.toUTCString());

      // Send response
      if (result.body instanceof Readable) {
        result.body.pipe(res);
      } else {
        res.send(result.body);
      }
    } catch (error) {
      next(error);
    }
  }
);

/**
 * LIST /api/v1/storage/:provider
 * List objects
 */
router.get(
  '/:provider',
  clerkAuth,
  validateParams(z.object({
    provider: z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']),
  })),
  validateQuery(z.object({
    prefix: z.string().optional(),
    maxKeys: z.string().transform(Number).pipe(z.number().int().positive().max(1000)).optional(),
    continuationToken: z.string().optional(),
    delimiter: z.string().optional(),
  }) as any),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      const provider = req.params.provider as any;

      const credentials = await cloudCredentialsService.getCloudCredentials(user.id, provider);
      const adapter = createStorageAdapter(credentials);
      const crud = new CrudService(adapter, provider, user.budgetPreference as BudgetPreference);

      const query = req.query as unknown as {
        prefix?: string;
        maxKeys?: number;
        continuationToken?: string;
        delimiter?: string;
      };

      const result = await crud.list({
        prefix: query.prefix,
        maxKeys: query.maxKeys,
        continuationToken: query.continuationToken,
        delimiter: query.delimiter,
      });

      res.json({
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /api/v1/storage/:provider/:key
 * Delete an object
 */
router.delete(
  '/:provider/:key(*)',
  clerkAuth,
  validateParams(z.object({
    provider: z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']),
    key: z.string().min(1),
  })),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      const provider = req.params.provider as any;
      const key = req.params.key;

      const credentials = await cloudCredentialsService.getCloudCredentials(user.id, provider);
      const adapter = createStorageAdapter(credentials);
      const crud = new CrudService(adapter, provider, user.budgetPreference as BudgetPreference);

      await crud.delete(key);

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

/**
 * HEAD /api/v1/storage/:provider/:key
 * Get object metadata
 */
router.head(
  '/:provider/:key(*)',
  clerkAuth,
  validateParams(z.object({
    provider: z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']),
    key: z.string().min(1),
  })),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      const provider = req.params.provider as any;
      const key = req.params.key;

      const credentials = await cloudCredentialsService.getCloudCredentials(user.id, provider);
      const adapter = createStorageAdapter(credentials);
      const crud = new CrudService(adapter, provider, user.budgetPreference as BudgetPreference);

      const metadata = await crud.head(key);

      res.setHeader('Content-Length', metadata.size.toString());
      res.setHeader('Last-Modified', metadata.lastModified.toUTCString());
      if (metadata.etag) {
        res.setHeader('ETag', metadata.etag);
      }
      if (metadata.contentType) {
        res.setHeader('Content-Type', metadata.contentType);
      }

      res.status(200).end();
    } catch (error) {
      next(error);
    }
  }
);

/**
 * COPY /api/v1/storage/:provider/:sourceKey/copy/:destKey
 * Server-side copy
 */
router.post(
  '/:provider/:sourceKey(*)/copy/:destKey(*)',
  clerkAuth,
  validateParams(z.object({
    provider: z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']),
    sourceKey: z.string().min(1),
    destKey: z.string().min(1),
  })),
  validateBody(z.object({
    storageClass: z.string().optional(),
    metadata: z.record(z.string()).optional(),
  }).optional()),
  async (req, res, next) => {
    try {
      const userId = req.auth!.userId;
      const user = await userService.getUserByClerkId(userId);
      const provider = req.params.provider as any;
      const sourceKey = req.params.sourceKey;
      const destKey = req.params.destKey;

      const credentials = await cloudCredentialsService.getCloudCredentials(user.id, provider);
      const adapter = createStorageAdapter(credentials);
      const crud = new CrudService(adapter, provider, user.budgetPreference as BudgetPreference);

      await crud.copy(sourceKey, destKey, req.body);

      res.status(200).json({
        data: {
          message: 'Copy completed',
          sourceKey,
          destKey,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

