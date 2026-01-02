import type { CloudCredentials } from '../../types/index.js';

/**
 * Storage adapter interface for cloud storage providers
 */
export interface StorageAdapter {
  /**
   * Upload a file to cloud storage
   */
  uploadFile(
    filePath: string,
    remotePath: string,
    options?: UploadOptions
  ): Promise<UploadResult>;

  /**
   * Download a file from cloud storage
   */
  downloadFile(
    remotePath: string,
    localPath: string
  ): Promise<void>;

  /**
   * Delete a file from cloud storage
   */
  deleteFile(remotePath: string): Promise<void>;

  /**
   * List files in a directory/prefix
   */
  listFiles(prefix: string): Promise<FileInfo[]>;

  /**
   * Get file metadata
   */
  getFileInfo(remotePath: string): Promise<FileInfo>;

  /**
   * Check if file exists
   */
  fileExists(remotePath: string): Promise<boolean>;

  /**
   * Get storage pricing per GB/month
   */
  getPricingPerGB(): number;

  /**
   * Get provider name
   */
  getProviderName(): string;
}

export interface UploadOptions {
  contentType?: string;
  metadata?: Record<string, string>;
  encryption?: boolean;
}

export interface UploadResult {
  remotePath: string;
  size: number;
  etag?: string;
  url?: string;
}

export interface FileInfo {
  path: string;
  size: number;
  lastModified: Date;
  etag?: string;
  contentType?: string;
}

/**
 * Storage adapter factory
 */
export interface StorageAdapterFactory {
  create(credentials: CloudCredentials): StorageAdapter;
  getProviderName(): string;
}

