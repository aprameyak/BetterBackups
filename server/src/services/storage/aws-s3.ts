import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import type { StorageAdapterFactory } from './base.js';
import type { CloudCredentials } from '../../types/index.js';
import type { StorageAdapter, UploadOptions, UploadResult, FileInfo } from './base.js';
import { logger } from '../../config/logger.js';
import { Readable } from 'stream';
import fs from 'fs/promises';
import { createWriteStream } from 'fs';
import { pipeline } from 'stream/promises';

export class AwsS3Adapter implements StorageAdapter {
  private client: S3Client;
  private bucket: string;
  private region: string;

  constructor(credentials: CloudCredentials) {
    if (!credentials.accessKeyId || !credentials.secretAccessKey) {
      throw new Error('AWS credentials missing accessKeyId or secretAccessKey');
    }

    this.bucket = credentials.bucket || '';
    this.region = credentials.region || 'us-east-1';

    this.client = new S3Client({
      region: this.region,
      credentials: {
        accessKeyId: credentials.accessKeyId,
        secretAccessKey: credentials.secretAccessKey,
      },
      endpoint: credentials.endpoint, // For S3-compatible services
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
      logger.error({ error: error.message, remotePath }, 'AWS S3 upload failed');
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
      logger.error({ error: error.message, remotePath }, 'AWS S3 download failed');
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
      logger.error({ error: error.message, remotePath }, 'AWS S3 delete failed');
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
      logger.error({ error: error.message, prefix }, 'AWS S3 list failed');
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
      logger.error({ error: error.message, remotePath }, 'AWS S3 get info failed');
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
    // AWS S3 Standard pricing (approximate, varies by region)
    return 0.023; // $0.023 per GB/month
  }

  getProviderName(): string {
    return 'aws';
  }
}

export const awsS3Factory: StorageAdapterFactory = {
  create: (credentials: CloudCredentials) => new AwsS3Adapter(credentials),
  getProviderName: () => 'aws',
};

