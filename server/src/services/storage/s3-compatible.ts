import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand, ListObjectsV2Command, CopyObjectCommand } from '@aws-sdk/client-s3';
import type { CloudCredentials } from '../../types/index.js';
import type { StorageAdapter, StorageAdapterFactory, PutOptions, PutResult, GetOptions, GetResult, ListOptions, ListResult, ObjectMetadata, CopyOptions } from './base.js';
import { logger } from '../../config/logger.js';
import { Readable } from 'stream';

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

  async put(
    key: string,
    body: Buffer | ReadableStream,
    options?: PutOptions
  ): Promise<PutResult> {
    try {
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

      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: bodyBuffer,
        ContentType: options?.contentType,
        Metadata: options?.metadata,
        StorageClass: options?.storageClass as any,
        ServerSideEncryption: options?.encryption ? 'AES256' : undefined,
        CacheControl: options?.cacheControl,
      });

      const response = await this.client.send(command);

      return {
        key,
        size: bodyBuffer.length,
        etag: response.ETag,
        storageClass: options?.storageClass,
      };
    } catch (error: any) {
      logger.error({ error: error.message, key, provider: this.provider }, 'S3-compatible PUT failed');
      throw new Error(`PUT failed: ${error.message}`);
    }
  }

  async get(key: string, options?: GetOptions): Promise<GetResult> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Range: options?.range ? `bytes=${options.range.start}-${options.range.end}` : undefined,
      });

      const response = await this.client.send(command);
      
      if (!response.Body) {
        throw new Error('No object content received');
      }

      const stream = response.Body as Readable;
      const size = parseInt(response.ContentLength?.toString() || '0', 10);

      if (options?.stream) {
        return {
          key,
          body: stream as any,
          size,
          contentType: response.ContentType,
          etag: response.ETag,
          lastModified: response.LastModified || new Date(),
          metadata: response.Metadata,
        };
      }

      // Read stream into buffer
      const chunks: Buffer[] = [];
      for await (const chunk of stream) {
        chunks.push(chunk);
      }
      const buffer = Buffer.concat(chunks);

      return {
        key,
        body: buffer,
        size: buffer.length,
        contentType: response.ContentType,
        etag: response.ETag,
        lastModified: response.LastModified || new Date(),
        metadata: response.Metadata,
      };
    } catch (error: any) {
      logger.error({ error: error.message, key, provider: this.provider }, 'S3-compatible GET failed');
      throw new Error(`GET failed: ${error.message}`);
    }
  }

  async list(options?: ListOptions): Promise<ListResult> {
    try {
      const objects: ObjectMetadata[] = [];
      let continuationToken = options?.continuationToken;
      let lastResponse: any;

      do {
        const command = new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: options?.prefix,
          MaxKeys: options?.maxKeys,
          ContinuationToken: continuationToken,
          Delimiter: options?.delimiter,
        });

        lastResponse = await this.client.send(command);

        if (lastResponse.Contents) {
          for (const object of lastResponse.Contents) {
            if (object.Key && object.Size !== undefined && object.LastModified) {
              objects.push({
                key: object.Key,
                size: object.Size,
                lastModified: object.LastModified,
                etag: object.ETag,
                storageClass: object.StorageClass,
              });
            }
          }
        }

        continuationToken = lastResponse.NextContinuationToken;
      } while (continuationToken && (!options?.maxKeys || objects.length < options.maxKeys));

      return {
        objects: objects.slice(0, options?.maxKeys),
        isTruncated: !!continuationToken,
        nextContinuationToken: continuationToken,
        commonPrefixes: lastResponse?.CommonPrefixes?.map((p: any) => p.Prefix || ''),
      };
    } catch (error: any) {
      logger.error({ error: error.message, prefix: options?.prefix, provider: this.provider }, 'S3-compatible LIST failed');
      throw new Error(`LIST failed: ${error.message}`);
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      await this.client.send(command);
    } catch (error: any) {
      logger.error({ error: error.message, key, provider: this.provider }, 'S3-compatible DELETE failed');
      throw new Error(`DELETE failed: ${error.message}`);
    }
  }

  async head(key: string): Promise<ObjectMetadata> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      const response = await this.client.send(command);

      if (!response.LastModified || response.ContentLength === undefined) {
        throw new Error('Object not found');
      }

      return {
        key,
        size: response.ContentLength,
        lastModified: response.LastModified,
        etag: response.ETag,
        contentType: response.ContentType,
        storageClass: response.StorageClass,
        metadata: response.Metadata,
      };
    } catch (error: any) {
      logger.error({ error: error.message, key, provider: this.provider }, 'S3-compatible HEAD failed');
      throw new Error(`HEAD failed: ${error.message}`);
    }
  }

  async copy(sourceKey: string, destKey: string, options?: CopyOptions): Promise<void> {
    try {
      const command = new CopyObjectCommand({
        Bucket: this.bucket,
        CopySource: `${this.bucket}/${sourceKey}`,
        Key: destKey,
        StorageClass: options?.storageClass as any,
        Metadata: options?.metadata,
        MetadataDirective: options?.metadata ? 'REPLACE' : undefined,
      });

      await this.client.send(command);
    } catch (error: any) {
      logger.error({ error: error.message, sourceKey, destKey, provider: this.provider }, 'S3-compatible COPY failed');
      throw new Error(`COPY failed: ${error.message}`);
    }
  }
}

export const digitalOceanFactory: StorageAdapterFactory = {
  create: (credentials: CloudCredentials) => new S3CompatibleAdapter(credentials, 'digitalocean'),
  getProviderName: () => 'digitalocean',
  getSupportedStorageClasses: () => ['STANDARD'],
  getPricingPerGB: () => 0.020,
};

export const backblazeFactory: StorageAdapterFactory = {
  create: (credentials: CloudCredentials) => new S3CompatibleAdapter(credentials, 'backblaze'),
  getProviderName: () => 'backblaze',
  getSupportedStorageClasses: () => ['STANDARD'],
  getPricingPerGB: () => 0.005,
};

export const wasabiFactory: StorageAdapterFactory = {
  create: (credentials: CloudCredentials) => new S3CompatibleAdapter(credentials, 'wasabi'),
  getProviderName: () => 'wasabi',
  getSupportedStorageClasses: () => ['STANDARD'],
  getPricingPerGB: () => 0.006,
};
