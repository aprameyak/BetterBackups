import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand, ListObjectsV2Command, CopyObjectCommand } from '@aws-sdk/client-s3';
import type { StorageAdapterFactory, StorageAdapter, PutOptions, PutResult, GetOptions, GetResult, ListOptions, ListResult, ObjectMetadata, CopyOptions } from './base.js';
import type { CloudCredentials } from '../../types/index.js';
import { logger } from '../../config/logger.js';
import { Readable } from 'stream';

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
      logger.error({ error: error.message, key }, 'AWS S3 PUT failed');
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

      // Return stream if requested, otherwise buffer
      if (options?.stream) {
        return {
          key,
          body: stream as any, // Convert to ReadableStream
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
      logger.error({ error: error.message, key }, 'AWS S3 GET failed');
      throw new Error(`GET failed: ${error.message}`);
    }
  }

  async list(options?: ListOptions): Promise<ListResult> {
    try {
      const objects: ObjectMetadata[] = [];
      let continuationToken = options?.continuationToken;

      do {
        const command = new ListObjectsV2Command({
          Bucket: this.bucket,
          Prefix: options?.prefix,
          MaxKeys: options?.maxKeys,
          ContinuationToken: continuationToken,
          Delimiter: options?.delimiter,
        });

        const response = await this.client.send(command);

        if (response.Contents) {
          for (const object of response.Contents) {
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

        continuationToken = response.NextContinuationToken;
      } while (continuationToken && (!options?.maxKeys || objects.length < options.maxKeys));

      const finalObjects = options?.maxKeys ? objects.slice(0, options.maxKeys) : objects;

      return {
        objects: finalObjects,
        isTruncated: !!continuationToken,
        nextContinuationToken: continuationToken,
        commonPrefixes: undefined, // Will be populated from last response if needed
      };
    } catch (error: any) {
      logger.error({ error: error.message, prefix: options?.prefix }, 'AWS S3 LIST failed');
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
      logger.error({ error: error.message, key }, 'AWS S3 DELETE failed');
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
      logger.error({ error: error.message, key }, 'AWS S3 HEAD failed');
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
      logger.error({ error: error.message, sourceKey, destKey }, 'AWS S3 COPY failed');
      throw new Error(`COPY failed: ${error.message}`);
    }
  }
}

export const awsS3Factory: StorageAdapterFactory = {
  create: (credentials: CloudCredentials) => new AwsS3Adapter(credentials),
  getProviderName: () => 'aws',
  getSupportedStorageClasses: () => ['STANDARD', 'STANDARD_IA', 'ONEZONE_IA', 'GLACIER', 'DEEP_ARCHIVE'],
  getPricingPerGB: (storageClass: string) => {
    const pricing: Record<string, number> = {
      STANDARD: 0.023,
      STANDARD_IA: 0.0125,
      ONEZONE_IA: 0.01,
      GLACIER: 0.004,
      DEEP_ARCHIVE: 0.00099,
    };
    return pricing[storageClass] || pricing.STANDARD;
  },
};
