import { BlobServiceClient, StorageSharedKeyCredential } from '@azure/storage-blob';
import type { CloudCredentials } from '../../types/index.js';
import type { StorageAdapter, StorageAdapterFactory, PutOptions, PutResult, GetOptions, GetResult, ListOptions, ListResult, ObjectMetadata, CopyOptions } from './base.js';
import { logger } from '../../config/logger.js';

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

  async put(
    key: string,
    body: Buffer | ReadableStream,
    options?: PutOptions
  ): Promise<PutResult> {
    try {
      const containerClient = this.client.getContainerClient(this.containerName);
      await containerClient.createIfNotExists();

      const blockBlobClient = containerClient.getBlockBlobClient(key);

      // Convert ReadableStream to Buffer if needed
      let bodyBuffer: Buffer;
      if (body instanceof Buffer) {
        bodyBuffer = body;
      } else {
        const chunks: Uint8Array[] = [];
        const stream = body as ReadableStream<Uint8Array>;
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
        const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
        bodyBuffer = Buffer.concat(chunks.map(c => Buffer.from(c)), totalLength);
      }

      await blockBlobClient.upload(bodyBuffer, bodyBuffer.length, {
        blobHTTPHeaders: {
          blobContentType: options?.contentType,
        },
        metadata: options?.metadata,
        tier: options?.storageClass as any, // Hot, Cool, Archive
      });

      return {
        key,
        size: bodyBuffer.length,
        storageClass: options?.storageClass,
      };
    } catch (error: any) {
      logger.error({ error: error.message, key }, 'Azure PUT failed');
      throw new Error(`PUT failed: ${error.message}`);
    }
  }

  async get(key: string, options?: GetOptions): Promise<GetResult> {
    try {
      const containerClient = this.client.getContainerClient(this.containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(key);
      
      const properties = await blockBlobClient.getProperties();
      const size = properties.contentLength || 0;

      if (options?.stream) {
        const downloadResponse = await blockBlobClient.download(
          options.range?.start,
          options.range ? options.range.end - options.range.start : undefined
        );

        if (!downloadResponse.readableStreamBody) {
          throw new Error('No stream content received');
        }

        return {
          key,
          body: downloadResponse.readableStreamBody as any,
          size,
          contentType: properties.contentType,
          lastModified: properties.lastModified || new Date(),
          metadata: properties.metadata,
        };
      }

      // Download as buffer
      const downloadResponse = await blockBlobClient.download(
        options?.range?.start,
        options?.range ? options.range.end - options.range.start : undefined
      );

      if (!downloadResponse.readableStreamBody) {
        throw new Error('No content received');
      }

      const chunks: Buffer[] = [];
      for await (const chunk of downloadResponse.readableStreamBody) {
        chunks.push(Buffer.from(chunk));
      }
      const buffer = Buffer.concat(chunks);

      return {
        key,
        body: buffer,
        size: buffer.length,
        contentType: properties.contentType,
        lastModified: properties.lastModified || new Date(),
        metadata: properties.metadata,
      };
    } catch (error: any) {
      logger.error({ error: error.message, key }, 'Azure GET failed');
      throw new Error(`GET failed: ${error.message}`);
    }
  }

  async list(options?: ListOptions): Promise<ListResult> {
    try {
      const containerClient = this.client.getContainerClient(this.containerName);
      const objects: ObjectMetadata[] = [];

      for await (const blob of containerClient.listBlobsFlat({
        prefix: options?.prefix,
      })) {
        if (blob.properties.contentLength !== undefined && blob.properties.lastModified) {
          objects.push({
            key: blob.name,
            size: blob.properties.contentLength,
            lastModified: blob.properties.lastModified,
            contentType: blob.properties.contentType,
            storageClass: blob.properties.accessTier,
            metadata: blob.metadata,
          });
        }

        if (options?.maxKeys && objects.length >= options.maxKeys) {
          break;
        }
      }

      return {
        objects,
        isTruncated: false, // Azure handles pagination differently
        commonPrefixes: undefined,
      };
    } catch (error: any) {
      logger.error({ error: error.message, prefix: options?.prefix }, 'Azure LIST failed');
      throw new Error(`LIST failed: ${error.message}`);
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const containerClient = this.client.getContainerClient(this.containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(key);
      await blockBlobClient.delete();
    } catch (error: any) {
      logger.error({ error: error.message, key }, 'Azure DELETE failed');
      throw new Error(`DELETE failed: ${error.message}`);
    }
  }

  async head(key: string): Promise<ObjectMetadata> {
    try {
      const containerClient = this.client.getContainerClient(this.containerName);
      const blockBlobClient = containerClient.getBlockBlobClient(key);
      const properties = await blockBlobClient.getProperties();

      return {
        key,
        size: properties.contentLength || 0,
        lastModified: properties.lastModified || new Date(),
        contentType: properties.contentType,
        storageClass: properties.accessTier,
        metadata: properties.metadata,
      };
    } catch (error: any) {
      logger.error({ error: error.message, key }, 'Azure HEAD failed');
      throw new Error(`HEAD failed: ${error.message}`);
    }
  }

  async copy(sourceKey: string, destKey: string, options?: CopyOptions): Promise<void> {
    try {
      const containerClient = this.client.getContainerClient(this.containerName);
      const sourceBlob = containerClient.getBlockBlobClient(sourceKey);
      const destBlob = containerClient.getBlockBlobClient(destKey);

      const sourceUrl = sourceBlob.url;
      const copyOperation = await destBlob.beginCopyFromURL(sourceUrl, {
        tier: options?.storageClass as any,
      });

      // Wait for copy to complete
      await copyOperation.pollUntilDone();

      // Update metadata separately if provided
      if (options?.metadata) {
        await destBlob.setMetadata(options.metadata);
      }
    } catch (error: any) {
      logger.error({ error: error.message, sourceKey, destKey }, 'Azure COPY failed');
      throw new Error(`COPY failed: ${error.message}`);
    }
  }
}

export const azureBlobFactory: StorageAdapterFactory = {
  create: (credentials: CloudCredentials) => new AzureBlobAdapter(credentials),
  getProviderName: () => 'azure',
  getSupportedStorageClasses: () => ['Hot', 'Cool', 'Archive'],
  getPricingPerGB: (storageClass: string) => {
    const pricing: Record<string, number> = {
      Hot: 0.018,
      Cool: 0.010,
      Archive: 0.002,
    };
    return pricing[storageClass] || pricing.Hot;
  },
};
