export type BackupFrequency = 'daily' | 'weekly' | 'realtime';
export type BudgetPreference = 'cheapest' | 'balanced' | 'fastest';
export type BackupStatus = 'pending' | 'in_progress' | 'completed' | 'failed';

export type CloudProvider = 'aws' | 'gcp' | 'azure' | 'digitalocean' | 'backblaze' | 'wasabi';

export interface CloudCredentials {
  provider: CloudProvider;
  // AWS S3
  accessKeyId?: string;
  secretAccessKey?: string;
  region?: string;
  bucket?: string;
  // GCP
  serviceAccountKey?: string;
  projectId?: string;
  // Azure
  accountName?: string;
  accountKey?: string;
  containerName?: string;
  // Generic
  endpoint?: string;
  [key: string]: any; // Allow provider-specific fields
}
