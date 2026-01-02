import { BlobServiceClient, StorageSharedKeyCredential } from '@azure/storage-blob';
import type { CloudCredentials } from '../../types/index.js';
import type { StorageAdapter, UploadOptions, UploadResult, FileInfo, StorageAdapterFactory } from './base.js';
import { logger } from '../../config/logger.js';
import fs from 'fs/promises';
import { createWriteStream } from 'fs';

export class AzureBlobAdapter implements StorageAdapter {
  private client: BlobServiceClient;
  private containerName: string;

  constructor(credentials: CloudCredentials) {
    if (!credentials.accountName || !credentials.accountKey) {
      throw new Error('Azure credentials missing accountName or accountKey');
    }

    this.containerName = credentials.containerName || 'backups';

    const sharedKeyCredential = new StorageSharedKeyCredential(
      credentials.accountName,
      credentials.accountKey
    );

    const accountUrl = `https://${credentials.accountName}.blob.core.windows.net`;
    this.client = new BlobServiceClient(accountUrl, sharedKeyCredential);
  }

  async uploadFile(
    filePath: string,
    remotePath: string,
    options?: UploadOptions
  ): Promise<UploadResult> {
    try {
      const containerClient = this.client.getContainerClient(this.containerName);
      await containerClient.createIfNotExists();

      const blockBlobClient = containerClient.getBlockBlobClient(remotePath);
      const fileContent = await fs.readFile(filePath);
      const stats = await fs.stat(filePath);

      await blockBlobClient.upload(fileContent, fileContent.length, {
        blobHTTPHeaders: {
          blobContentType: options?.contentType,
        },
        metadata: options?.metadata,
      });

      return {
        remotePath,
        size: stats.size,
      };
    } catch (error: any) {
      logger.error({ error: error.message, remotePath }, 'Azure upload failed');
      throw new Error(`Upload failed: ${error.message}`);
    }
  }

  async downloadFile(remotePath: string, localPath: string): Promise<void> {
    try {
      const containerClient = this.client.getContainerClient(this.containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(remotePath);
      const writeStream = createWriteStream(localPath);

      const downloadResponse = await blockBlobClient.download();
      if (!downloadResponse.readableStreamBody) {
        throw new Error('No file content received');
      }

      await new Promise((resolve, reject) => {
        downloadResponse.readableStreamBody!
          .on('error', reject)
          .on('end', resolve)
          .pipe(writeStream);
      });
    } catch (error: any) {
      logger.error({ error: error.message, remotePath }, 'Azure download failed');
      throw new Error(`Download failed: ${error.message}`);
    }
  }

  async deleteFile(remotePath: string): Promise<void> {
    try {
      const containerClient = this.client.getContainerClient(this.containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(remotePath);
      await blockBlobClient.delete();
    } catch (error: any) {
      logger.error({ error: error.message, remotePath }, 'Azure delete failed');
      throw new Error(`Delete failed: ${error.message}`);
    }
  }

  async listFiles(prefix: string): Promise<FileInfo[]> {
    try {
      const containerClient = this.client.getContainerClient(this.containerName);
      const files: FileInfo[] = [];

      for await (const blob of containerClient.listBlobsFlat({ prefix })) {
        if (blob.properties.contentLength !== undefined && blob.properties.lastModified) {
          files.push({
            path: blob.name,
            size: blob.properties.contentLength,
            lastModified: blob.properties.lastModified,
            contentType: blob.properties.contentType,
            etag: blob.properties.etag,
          });
        }
      }

      return files;
    } catch (error: any) {
      logger.error({ error: error.message, prefix }, 'Azure list failed');
      throw new Error(`List failed: ${error.message}`);
    }
  }

  async getFileInfo(remotePath: string): Promise<FileInfo> {
    try {
      const containerClient = this.client.getContainerClient(this.containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(remotePath);
      const properties = await blockBlobClient.getProperties();

      return {
        path: remotePath,
        size: properties.contentLength || 0,
        lastModified: properties.lastModified || new Date(),
        contentType: properties.contentType,
        etag: properties.etag,
      };
    } catch (error: any) {
      logger.error({ error: error.message, remotePath }, 'Azure get info failed');
      throw new Error(`Get file info failed: ${error.message}`);
    }
  }

  async fileExists(remotePath: string): Promise<boolean> {
    try {
      const containerClient = this.client.getContainerClient(this.containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(remotePath);
      return await blockBlobClient.exists();
    } catch {
      return false;
    }
  }

  getPricingPerGB(): number {
    // Azure Blob Storage Hot tier pricing (approximate)
    return 0.018; // $0.018 per GB/month
  }

  getProviderName(): string {
    return 'azure';
  }
}

export const azureBlobFactory: StorageAdapterFactory = {
  create: (credentials: CloudCredentials) => new AzureBlobAdapter(credentials),
  getProviderName: () => 'azure',
};

