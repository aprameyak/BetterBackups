import { Storage } from '@google-cloud/storage';
import type { CloudCredentials } from '../../types/index.js';
import type { StorageAdapter, StorageAdapterFactory, PutOptions, PutResult, GetOptions, GetResult, ListOptions, ListResult, ObjectMetadata, CopyOptions } from './base.js';
import { logger } from '../../config/logger.js';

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

  async put(
    key: string,
    body: Buffer | ReadableStream,
    options?: PutOptions
  ): Promise<PutResult> {
    try {
      const bucket = this.storage.bucket(this.bucket);
      const file = bucket.file(key);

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

      await file.save(bodyBuffer, {
        metadata: {
          contentType: options?.contentType,
          metadata: options?.metadata,
          storageClass: options?.storageClass,
        },
      });

      return {
        key,
        size: bodyBuffer.length,
        storageClass: options?.storageClass,
      };
    } catch (error: any) {
      logger.error({ error: error.message, key }, 'GCP PUT failed');
      throw new Error(`PUT failed: ${error.message}`);
    }
  }

  async get(key: string, options?: GetOptions): Promise<GetResult> {
    try {
      const bucket = this.storage.bucket(this.bucket);
      const file = bucket.file(key);
      const [metadata] = await file.getMetadata();

      const size = parseInt(String(metadata.size || '0'), 10);

      if (options?.stream) {
        const stream = file.createReadStream({
          start: options.range?.start,
          end: options.range?.end,
        });

      // Convert metadata to Record<string, string>
      const cleanMetadata: Record<string, string> | undefined = metadata.metadata 
        ? Object.fromEntries(
            Object.entries(metadata.metadata)
              .filter(([_, v]) => v != null)
              .map(([k, v]) => [k, String(v)])
          )
        : undefined;

      return {
        key,
        body: stream as any,
        size,
        contentType: metadata.contentType,
        lastModified: new Date(metadata.updated || metadata.timeCreated || ''),
        metadata: cleanMetadata,
      };
      }

      // Download as buffer
      const [buffer] = await file.download({
        start: options?.range?.start,
        end: options?.range?.end,
      });

      // Convert metadata to Record<string, string>
      const cleanMetadata2: Record<string, string> | undefined = metadata.metadata 
        ? Object.fromEntries(
            Object.entries(metadata.metadata)
              .filter(([_, v]) => v != null)
              .map(([k, v]) => [k, String(v)])
          )
        : undefined;

      return {
        key,
        body: buffer,
        size: buffer.length,
        contentType: metadata.contentType,
        lastModified: new Date(metadata.updated || metadata.timeCreated || ''),
        metadata: cleanMetadata2,
      };
    } catch (error: any) {
      logger.error({ error: error.message, key }, 'GCP GET failed');
      throw new Error(`GET failed: ${error.message}`);
    }
  }

  async list(options?: ListOptions): Promise<ListResult> {
    try {
      const bucket = this.storage.bucket(this.bucket);
      const [files] = await bucket.getFiles({
        prefix: options?.prefix,
        maxResults: options?.maxKeys,
        delimiter: options?.delimiter,
      });

      const objects: ObjectMetadata[] = files.map((file: any) => ({
        key: file.name,
        size: parseInt(String(file.metadata.size || '0'), 10),
        lastModified: new Date(file.metadata.updated || file.metadata.timeCreated || ''),
        contentType: file.metadata.contentType,
        storageClass: file.metadata.storageClass,
      }));

      return {
        objects: objects.slice(0, options?.maxKeys),
        isTruncated: false, // GCP handles pagination differently
        commonPrefixes: undefined,
      };
    } catch (error: any) {
      logger.error({ error: error.message, prefix: options?.prefix }, 'GCP LIST failed');
      throw new Error(`LIST failed: ${error.message}`);
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const bucket = this.storage.bucket(this.bucket);
      await bucket.file(key).delete();
    } catch (error: any) {
      logger.error({ error: error.message, key }, 'GCP DELETE failed');
      throw new Error(`DELETE failed: ${error.message}`);
    }
  }

  async head(key: string): Promise<ObjectMetadata> {
    try {
      const bucket = this.storage.bucket(this.bucket);
      const file = bucket.file(key);
      const [metadata] = await file.getMetadata();

      // Convert metadata to Record<string, string>
      const cleanMetadata: Record<string, string> | undefined = metadata.metadata 
        ? Object.fromEntries(
            Object.entries(metadata.metadata)
              .filter(([_, v]) => v != null)
              .map(([k, v]) => [k, String(v)])
          )
        : undefined;

      return {
        key,
        size: parseInt(String(metadata.size || '0'), 10),
        lastModified: new Date(metadata.updated || metadata.timeCreated || ''),
        contentType: metadata.contentType,
        storageClass: metadata.storageClass,
        metadata: cleanMetadata,
      };
    } catch (error: any) {
      logger.error({ error: error.message, key }, 'GCP HEAD failed');
      throw new Error(`HEAD failed: ${error.message}`);
    }
  }

  async copy(sourceKey: string, destKey: string, options?: CopyOptions): Promise<void> {
    try {
      const bucket = this.storage.bucket(this.bucket);
      const sourceFile = bucket.file(sourceKey);
      const destFile = bucket.file(destKey);

      // Copy the file
      await sourceFile.copy(destFile);

      // Update metadata separately if provided
      if (options?.storageClass || options?.metadata) {
        const fileMetadata: any = {};
        if (options.storageClass) {
          fileMetadata.storageClass = options.storageClass;
        }
        if (options.metadata) {
          // Filter out null values and convert to strings
          const cleanMetadata: Record<string, string> = {};
          for (const [key, value] of Object.entries(options.metadata)) {
            if (value != null) {
              cleanMetadata[key] = String(value);
            }
          }
          if (Object.keys(cleanMetadata).length > 0) {
            fileMetadata.metadata = cleanMetadata;
          }
        }
        if (Object.keys(fileMetadata).length > 0) {
          await destFile.setMetadata(fileMetadata);
        }
      }
    } catch (error: any) {
      logger.error({ error: error.message, sourceKey, destKey }, 'GCP COPY failed');
      throw new Error(`COPY failed: ${error.message}`);
    }
  }
}

export const gcpStorageFactory: StorageAdapterFactory = {
  create: (credentials: CloudCredentials) => new GcpStorageAdapter(credentials),
  getProviderName: () => 'gcp',
  getSupportedStorageClasses: () => ['STANDARD', 'NEARLINE', 'COLDLINE', 'ARCHIVE'],
  getPricingPerGB: (storageClass: string) => {
    const pricing: Record<string, number> = {
      STANDARD: 0.020,
      NEARLINE: 0.010,
      COLDLINE: 0.004,
      ARCHIVE: 0.0012,
    };
    return pricing[storageClass] || pricing.STANDARD;
  },
};
