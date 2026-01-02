import { Storage } from '@google-cloud/storage';
import type { CloudCredentials } from '../../types/index.js';
import type { StorageAdapter, UploadOptions, UploadResult, FileInfo, StorageAdapterFactory } from './base.js';
import { logger } from '../../config/logger.js';
import fs from 'fs/promises';
import { createWriteStream } from 'fs';

export class GcpStorageAdapter implements StorageAdapter {
  private storage: Storage;
  private bucket: string;

  constructor(credentials: CloudCredentials) {
    if (!credentials.serviceAccountKey) {
      throw new Error('GCP credentials missing serviceAccountKey');
    }

    const serviceAccount = JSON.parse(credentials.serviceAccountKey);
    this.bucket = credentials.bucket || serviceAccount.project_id || '';

    this.storage = new Storage({
      projectId: credentials.projectId || serviceAccount.project_id,
      credentials: serviceAccount,
    });
  }

  async uploadFile(
    filePath: string,
    remotePath: string,
    options?: UploadOptions
  ): Promise<UploadResult> {
    try {
      const bucket = this.storage.bucket(this.bucket);
      const stats = await fs.stat(filePath);

      await bucket.upload(filePath, {
        destination: remotePath,
        metadata: {
          contentType: options?.contentType,
          metadata: options?.metadata,
        },
      });

      return {
        remotePath,
        size: stats.size,
      };
    } catch (error: any) {
      logger.error({ error: error.message, remotePath }, 'GCP upload failed');
      throw new Error(`Upload failed: ${error.message}`);
    }
  }

  async downloadFile(remotePath: string, localPath: string): Promise<void> {
    try {
      const bucket = this.storage.bucket(this.bucket);
      const file = bucket.file(remotePath);
      const writeStream = createWriteStream(localPath);

      await new Promise((resolve, reject) => {
        file.createReadStream()
          .on('error', reject)
          .on('end', resolve)
          .pipe(writeStream);
      });
    } catch (error: any) {
      logger.error({ error: error.message, remotePath }, 'GCP download failed');
      throw new Error(`Download failed: ${error.message}`);
    }
  }

  async deleteFile(remotePath: string): Promise<void> {
    try {
      const bucket = this.storage.bucket(this.bucket);
      await bucket.file(remotePath).delete();
    } catch (error: any) {
      logger.error({ error: error.message, remotePath }, 'GCP delete failed');
      throw new Error(`Delete failed: ${error.message}`);
    }
  }

  async listFiles(prefix: string): Promise<FileInfo[]> {
    try {
      const bucket = this.storage.bucket(this.bucket);
      const [files] = await bucket.getFiles({ prefix });

      return files.map((file: any) => ({
        path: file.name,
        size: parseInt(String(file.metadata.size || '0'), 10),
        lastModified: new Date(file.metadata.updated || file.metadata.timeCreated || ''),
        contentType: file.metadata.contentType,
      }));
    } catch (error: any) {
      logger.error({ error: error.message, prefix }, 'GCP list failed');
      throw new Error(`List failed: ${error.message}`);
    }
  }

  async getFileInfo(remotePath: string): Promise<FileInfo> {
    try {
      const bucket = this.storage.bucket(this.bucket);
      const [metadata] = await bucket.file(remotePath).getMetadata();

      return {
        path: remotePath,
        size: parseInt(String(metadata.size || '0'), 10),
        lastModified: new Date(metadata.updated || metadata.timeCreated || ''),
        contentType: metadata.contentType,
      };
    } catch (error: any) {
      logger.error({ error: error.message, remotePath }, 'GCP get info failed');
      throw new Error(`Get file info failed: ${error.message}`);
    }
  }

  async fileExists(remotePath: string): Promise<boolean> {
    try {
      const bucket = this.storage.bucket(this.bucket);
      const [exists] = await bucket.file(remotePath).exists();
      return exists;
    } catch {
      return false;
    }
  }

  getPricingPerGB(): number {
    // Google Cloud Storage Standard pricing (approximate)
    return 0.020; // $0.020 per GB/month
  }

  getProviderName(): string {
    return 'gcp';
  }
}

export const gcpStorageFactory: StorageAdapterFactory = {
  create: (credentials: CloudCredentials) => new GcpStorageAdapter(credentials),
  getProviderName: () => 'gcp',
};

