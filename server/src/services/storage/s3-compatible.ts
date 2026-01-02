import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import type { CloudCredentials } from '../../types/index.js';
import type { StorageAdapter, UploadOptions, UploadResult, FileInfo, StorageAdapterFactory } from './base.js';
import { logger } from '../../config/logger.js';
import { Readable } from 'stream';
import fs from 'fs/promises';
import { createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';

/**
 * S3-compatible storage adapter for DigitalOcean Spaces, Backblaze B2, Wasabi, etc.
 */
export class S3CompatibleAdapter implements StorageAdapter {
  private client: S3Client;
  private bucket: string;
  private provider: string;

  constructor(credentials: CloudCredentials, provider: 'digitalocean' | 'backblaze' | 'wasabi') {
    if (!credentials.accessKeyId || !credentials.secretAccessKey) {
      throw new Error(`${provider} credentials missing accessKeyId or secretAccessKey`);
    }

    if (!credentials.endpoint) {
      throw new Error(`${provider} credentials missing endpoint`);
    }

    this.bucket = credentials.bucket || '';
    this.provider = provider;

    this.client = new S3Client({
      region: credentials.region || 'us-east-1',
      credentials: {
        accessKeyId: credentials.accessKeyId,
        secretAccessKey: credentials.secretAccessKey,
      },
      endpoint: credentials.endpoint,
      forcePathStyle: provider === 'backblaze', // Backblaze requires path-style
    });
  }

  async uploadFile(
    filePath: string,
    remotePath: string,
    options?: UploadOptions
  ): Promise<UploadResult> {
    try {
      const fileContent = await fs.readFile(filePath);
      const stats = await fs.stat(filePath);

      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: remotePath,
        Body: fileContent,
        ContentType: options?.contentType,
        Metadata: options?.metadata,
        ServerSideEncryption: options?.encryption ? 'AES256' : undefined,
      });

      const response = await this.client.send(command);

      return {
        remotePath,
        size: stats.size,
        etag: response.ETag,
      };
    } catch (error: any) {
      logger.error({ error: error.message, remotePath, provider: this.provider }, 'S3-compatible upload failed');
      throw new Error(`Upload failed: ${error.message}`);
    }
  }

  async downloadFile(remotePath: string, localPath: string): Promise<void> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: remotePath,
      });

      const response = await this.client.send(command);
      
      if (!response.Body) {
        throw new Error('No file content received');
      }

      const stream = response.Body as Readable;
      const writeStream = createWriteStream(localPath);

      await pipeline(stream, writeStream);
    } catch (error: any) {
      logger.error({ error: error.message, remotePath, provider: this.provider }, 'S3-compatible download failed');
      throw new Error(`Download failed: ${error.message}`);
    }
  }

  async deleteFile(remotePath: string): Promise<void> {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: remotePath,
      });

      await this.client.send(command);
    } catch (error: any) {
      logger.error({ error: error.message, remotePath, provider: this.provider }, 'S3-compatible delete failed');
      throw new Error(`Delete failed: ${error.message}`);
    }
  }

  async listFiles(prefix: string): Promise<FileInfo[]> {
    try {
      const files: FileInfo[] = [];
      let continuationToken: string | undefined;

      do {
        const command = new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: prefix,
          ContinuationToken: continuationToken,
        });

        const response = await this.client.send(command);

        if (response.Contents) {
          for (const object of response.Contents) {
            if (object.Key && object.Size !== undefined && object.LastModified) {
              files.push({
                path: object.Key,
                size: object.Size,
                lastModified: object.LastModified,
                etag: object.ETag,
              });
            }
          }
        }

        continuationToken = response.NextContinuationToken;
      } while (continuationToken);

      return files;
    } catch (error: any) {
      logger.error({ error: error.message, prefix, provider: this.provider }, 'S3-compatible list failed');
      throw new Error(`List failed: ${error.message}`);
    }
  }

  async getFileInfo(remotePath: string): Promise<FileInfo> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: remotePath,
      });

      const response = await this.client.send(command);

      if (!response.LastModified || response.ContentLength === undefined) {
        throw new Error('File not found');
      }

      return {
        path: remotePath,
        size: response.ContentLength,
        lastModified: response.LastModified,
        etag: response.ETag,
        contentType: response.ContentType,
      };
    } catch (error: any) {
      logger.error({ error: error.message, remotePath, provider: this.provider }, 'S3-compatible get info failed');
      throw new Error(`Get file info failed: ${error.message}`);
    }
  }

  async fileExists(remotePath: string): Promise<boolean> {
    try {
      await this.getFileInfo(remotePath);
      return true;
    } catch {
      return false;
    }
  }

  getPricingPerGB(): number {
    const pricing: Record<string, number> = {
      digitalocean: 0.020,
      backblaze: 0.005,
      wasabi: 0.006,
    };
    return pricing[this.provider] || 0.020;
  }

  getProviderName(): string {
    return this.provider;
  }
}

export const digitalOceanFactory: StorageAdapterFactory = {
  create: (credentials: CloudCredentials) => new S3CompatibleAdapter(credentials, 'digitalocean'),
  getProviderName: () => 'digitalocean',
};

export const backblazeFactory: StorageAdapterFactory = {
  create: (credentials: CloudCredentials) => new S3CompatibleAdapter(credentials, 'backblaze'),
  getProviderName: () => 'backblaze',
};

export const wasabiFactory: StorageAdapterFactory = {
  create: (credentials: CloudCredentials) => new S3CompatibleAdapter(credentials, 'wasabi'),
  getProviderName: () => 'wasabi',
};

