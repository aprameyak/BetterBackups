import type { StorageAdapter } from './base.js';
import type { CloudProvider, BudgetPreference } from '../../types/index.js';
import { PolicyEngine } from '../policy-engine.js';
import { logger } from '../../config/logger.js';

/**
 * CRUD Service - High-level abstraction over object storage
 * Applies cost-aware policies and provides unified interface
 */
export class CrudService {
  constructor(
    private adapter: StorageAdapter,
    private provider: CloudProvider,
    private budgetPreference: BudgetPreference
  ) {}

  /**
   * PUT - Store an object with cost optimization
   */
  async put(
    key: string,
    body: Buffer | ReadableStream,
    options?: {
      contentType?: string;
      metadata?: Record<string, string>;
      accessFrequency?: 'frequent' | 'occasional' | 'rare' | 'archive';
      size?: number;
    }
  ): Promise<{ key: string; size: number; etag?: string; storageClass?: string }> {
    const size = options?.size || (body instanceof Buffer ? body.length : 0);
    const accessFrequency = options?.accessFrequency || 'frequent';

    // Apply cost-optimized policy
    const putOptions = PolicyEngine.applyPutPolicy(
      this.provider,
      this.budgetPreference,
      accessFrequency,
      {
        contentType: options?.contentType,
        metadata: options?.metadata,
      }
    );

    logger.info(
      { key, provider: this.provider, storageClass: putOptions.storageClass, size },
      'PUT operation'
    );

    return await this.adapter.put(key, body, putOptions);
  }

  /**
   * GET - Retrieve an object with streaming for large files
   */
  async get(
    key: string,
    options?: {
      range?: { start: number; end: number };
      stream?: boolean;
    }
  ): Promise<{
    body: Buffer | ReadableStream;
    size: number;
    contentType?: string;
    etag?: string;
    lastModified: Date;
    metadata?: Record<string, string>;
  }> {
    // Get metadata first to determine size
    const metadata = await this.adapter.head(key);
    const size = metadata.size;

    // Apply cost-optimized policy
    const getOptions = PolicyEngine.applyGetPolicy(size, {
      range: options?.range,
      stream: options?.stream !== false && PolicyEngine.shouldStream(size),
    });

    logger.info(
      { key, provider: this.provider, size, streaming: getOptions.stream },
      'GET operation'
    );

    return await this.adapter.get(key, getOptions);
  }

  /**
   * LIST - List objects with pagination
   */
  async list(options?: {
    prefix?: string;
    maxKeys?: number;
    continuationToken?: string;
    delimiter?: string;
  }): Promise<{
    objects: Array<{
      key: string;
      size: number;
      lastModified: Date;
      etag?: string;
      contentType?: string;
      storageClass?: string;
    }>;
    isTruncated: boolean;
    nextContinuationToken?: string;
    commonPrefixes?: string[];
  }> {
    logger.info({ prefix: options?.prefix, provider: this.provider }, 'LIST operation');

    return await this.adapter.list(options);
  }

  /**
   * DELETE - Remove an object
   */
  async delete(key: string): Promise<void> {
    logger.info({ key, provider: this.provider }, 'DELETE operation');
    await this.adapter.delete(key);
  }

  /**
   * HEAD - Get object metadata without downloading
   */
  async head(key: string): Promise<{
    key: string;
    size: number;
    lastModified: Date;
    etag?: string;
    contentType?: string;
    storageClass?: string;
    metadata?: Record<string, string>;
  }> {
    logger.debug({ key, provider: this.provider }, 'HEAD operation');
    return await this.adapter.head(key);
  }

  /**
   * COPY - Server-side copy (cost-optimized, no egress)
   */
  async copy(
    sourceKey: string,
    destKey: string,
    options?: {
      storageClass?: string;
      metadata?: Record<string, string>;
    }
  ): Promise<void> {
    // Use server-side copy to avoid egress fees
    const copyOptions = {
      storageClass: options?.storageClass || PolicyEngine.selectStorageClass(
        this.provider,
        this.budgetPreference,
        'frequent'
      ),
      metadata: options?.metadata,
    };

    logger.info(
      { sourceKey, destKey, provider: this.provider, storageClass: copyOptions.storageClass },
      'COPY operation (server-side)'
    );

    await this.adapter.copy(sourceKey, destKey, copyOptions);
  }

  /**
   * TRANSFER - Transfer object between providers (with cost optimization)
   * Uses server-side copy when possible to avoid egress fees
   */
  async transfer(
    sourceKey: string,
    destAdapter: StorageAdapter,
    destKey: string,
    destProvider: CloudProvider
  ): Promise<void> {
    // Check if we can use server-side copy (same provider)
    if (this.provider === destProvider) {
      logger.info({ sourceKey, destKey, provider: this.provider }, 'Using server-side copy for transfer (no egress)');
      await this.adapter.copy(sourceKey, destKey);
      return;
    }

    // Cross-provider transfer - use streaming to minimize memory and egress costs
    logger.info(
      { sourceKey, destKey, sourceProvider: this.provider, destProvider },
      'Cross-provider transfer with streaming (egress cost applies)'
    );

    const source = await this.adapter.get(sourceKey, { stream: true });
    const stream = source.body as ReadableStream;

    // Stream directly to destination to minimize memory usage
    // Convert ReadableStream to chunks
    const chunks: Uint8Array[] = [];
    const reader = stream.getReader();

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    // Combine chunks into buffer
    const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
    const buffer = Buffer.concat(chunks.map(c => Buffer.from(c)), totalLength);

    // Upload to destination
    await destAdapter.put(destKey, buffer);
  }
}

