import type { CloudCredentials } from '../../types/index.js';

/**
 * Core CRUD abstraction for cloud object storage
 * All cloud operations reduce to these four primitives
 */
export interface StorageAdapter {
  /**
   * PUT - Upload/Store an object
   */
  put(
    key: string,
    body: Buffer | ReadableStream,
    options?: PutOptions
  ): Promise<PutResult>;

  /**
   * GET - Retrieve an object
   */
  get(key: string, options?: GetOptions): Promise<GetResult>;

  /**
   * LIST - List objects with optional prefix/filter
   */
  list(options?: ListOptions): Promise<ListResult>;

  /**
   * DELETE - Remove an object
   */
  delete(key: string): Promise<void>;

  /**
   * HEAD - Get object metadata without downloading
   */
  head(key: string): Promise<ObjectMetadata>;

  /**
   * COPY - Server-side copy (when supported)
   */
  copy(sourceKey: string, destKey: string, options?: CopyOptions): Promise<void>;
}

export interface PutOptions {
  contentType?: string;
  metadata?: Record<string, string>;
  storageClass?: string; // e.g., 'STANDARD', 'STANDARD_IA', 'GLACIER', etc.
  encryption?: boolean;
  cacheControl?: string;
}

export interface PutResult {
  key: string;
  size: number;
  etag?: string;
  storageClass?: string;
}

export interface GetOptions {
  range?: { start: number; end: number }; // For partial downloads
  stream?: boolean; // Return stream instead of buffer
}

export interface GetResult {
  key: string;
  body: Buffer | ReadableStream;
  size: number;
  contentType?: string;
  etag?: string;
  lastModified: Date;
  metadata?: Record<string, string>;
}

export interface ListOptions {
  prefix?: string;
  maxKeys?: number;
  continuationToken?: string;
  delimiter?: string;
}

export interface ListResult {
  objects: ObjectMetadata[];
  isTruncated: boolean;
  nextContinuationToken?: string;
  commonPrefixes?: string[];
}

export interface ObjectMetadata {
  key: string;
  size: number;
  lastModified: Date;
  etag?: string;
  contentType?: string;
  storageClass?: string;
  metadata?: Record<string, string>;
}

export interface CopyOptions {
  storageClass?: string;
  metadata?: Record<string, string>;
}

/**
 * Storage adapter factory
 */
export interface StorageAdapterFactory {
  create(credentials: CloudCredentials): StorageAdapter;
  getProviderName(): string;
  getSupportedStorageClasses(): string[];
  getPricingPerGB(storageClass: string): number;
}
