# Multi-Cloud Storage Support

BetterBackups supports multiple cloud storage platforms, allowing users to choose their preferred provider or configure multiple providers for cost optimization.

## Supported Providers

### Currently Implemented

1. **AWS S3** - Amazon Simple Storage Service
   - Pricing: ~$0.023/GB/month
   - Credentials: `accessKeyId`, `secretAccessKey`, `region`, `bucket`

2. **Google Cloud Storage** - GCP Cloud Storage
   - Pricing: ~$0.020/GB/month
   - Credentials: `serviceAccountKey` (JSON), `projectId`, `bucket`

3. **Azure Blob Storage** - Microsoft Azure Storage
   - Pricing: ~$0.018/GB/month
   - Credentials: `accountName`, `accountKey`, `containerName`

4. **DigitalOcean Spaces** - S3-compatible object storage
   - Pricing: ~$0.020/GB/month
   - Credentials: `accessKeyId`, `secretAccessKey`, `endpoint`, `bucket`

5. **Backblaze B2** - S3-compatible cloud storage
   - Pricing: ~$0.005/GB/month (cheapest!)
   - Credentials: `accessKeyId`, `secretAccessKey`, `endpoint`, `bucket`

6. **Wasabi** - S3-compatible hot cloud storage
   - Pricing: ~$0.006/GB/month
   - Credentials: `accessKeyId`, `secretAccessKey`, `endpoint`, `bucket`

## Architecture

### Storage Adapter Pattern

Each cloud provider has a storage adapter that implements a common interface:

```typescript
interface StorageAdapter {
  uploadFile(filePath, remotePath, options): Promise<UploadResult>
  downloadFile(remotePath, localPath): Promise<void>
  deleteFile(remotePath): Promise<void>
  listFiles(prefix): Promise<FileInfo[]>
  getFileInfo(remotePath): Promise<FileInfo>
  fileExists(remotePath): Promise<boolean>
  getPricingPerGB(): number
  getProviderName(): string
}
```

### Storage Manager

The `StorageManager` class:
- Selects the best provider based on user's budget preference
- Manages multiple configured providers per user
- Automatically routes backups to the cheapest provider (if configured)

## API Endpoints

### Configure Cloud Credentials

```http
POST /api/v1/credentials/cloud
Content-Type: application/json
Authorization: Bearer <token>

{
  "provider": "aws",
  "accessKeyId": "AKIA...",
  "secretAccessKey": "...",
  "region": "us-east-1",
  "bucket": "my-backups"
}
```

### List Configured Providers

```http
GET /api/v1/credentials/cloud
Authorization: Bearer <token>
```

### List Available Providers with Pricing

```http
GET /api/v1/credentials/providers
Authorization: Bearer <token>
```

### Remove Provider Credentials

```http
DELETE /api/v1/credentials/cloud/:provider
Authorization: Bearer <token>
```

## How It Works

1. **User Configuration**: Users provide credentials for one or more cloud providers via the API
2. **Encryption**: Credentials are encrypted with a master key and stored in the database
3. **Provider Selection**: Based on user's budget preference:
   - `cheapest`: Uses the lowest-cost provider (e.g., Backblaze B2)
   - `balanced`: Uses a middle-ground provider
   - `fastest`: Uses providers with best performance (AWS, GCP)
4. **Backup Routing**: Backups are automatically routed to the selected provider
5. **Multi-Provider**: Users can configure multiple providers and the system will use the best one

## Adding New Providers

To add a new cloud storage provider:

1. Create a new adapter file: `server/src/services/storage/new-provider.ts`
2. Implement the `StorageAdapter` interface
3. Create a factory function
4. Register it in `server/src/services/storage/index.ts`

Example:

```typescript
export class NewProviderAdapter implements StorageAdapter {
  // Implement all required methods
}

export const newProviderFactory: StorageAdapterFactory = {
  create: (credentials) => new NewProviderAdapter(credentials),
  getProviderName: () => 'newprovider',
};

// In index.ts:
adapterFactories.set('newprovider', newProviderFactory);
```

## Security

- All user credentials are encrypted with AES-256-GCM
- Master encryption key stored in `ENCRYPTION_KEY` environment variable
- Credentials never appear in logs
- Each user's credentials are isolated

## Cost Optimization

The system automatically:
- Tracks pricing for each provider
- Selects cheapest provider when `budgetPreference: 'cheapest'`
- Allows users to configure multiple providers for redundancy
- Can route different backups to different providers based on cost

## Example: Multi-Provider Setup

A user can configure:
- Backblaze B2 (cheapest, $0.005/GB) for long-term storage
- AWS S3 (fast, $0.023/GB) for frequently accessed backups
- The system will use Backblaze for most backups, AWS for critical/fast restores

