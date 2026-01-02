import { z } from 'zod';

/**
 * Backup frequency options
 */
export const BackupFrequencySchema = z.enum(['daily', 'weekly', 'realtime']);

/**
 * Budget preference options
 */
export const BudgetPreferenceSchema = z.enum(['cheapest', 'balanced', 'fastest']);

/**
 * Cloud provider options
 */
export const CloudProviderSchema = z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']);

/**
 * Folder selection schema
 */
export const FolderSchema = z.object({
  name: z.string().min(1).max(255),
  path: z.string().min(1),
  size: z.string().optional(),
});

/**
 * Onboarding request schema
 */
export const OnboardingRequestSchema = z.object({
  folders: z.array(FolderSchema).min(1, 'At least one folder is required'),
  frequency: BackupFrequencySchema,
  budgetPreference: BudgetPreferenceSchema,
});

/**
 * Cloud credentials schema - flexible for different providers
 */
export const CloudCredentialsSchema = z.object({
  provider: CloudProviderSchema,
  // AWS S3
  accessKeyId: z.string().optional(),
  secretAccessKey: z.string().optional(),
  region: z.string().optional(),
  bucket: z.string().optional(),
  // GCP
  serviceAccountKey: z.string().optional(),
  projectId: z.string().optional(),
  // Azure
  accountName: z.string().optional(),
  accountKey: z.string().optional(),
  containerName: z.string().optional(),
  // Generic
  endpoint: z.string().optional(),
}).passthrough(); // Allow additional provider-specific fields

/**
 * Backup status schema
 */
export const BackupStatusSchema = z.enum(['pending', 'in_progress', 'completed', 'failed']);

/**
 * Backup record schema
 */
export const BackupRecordSchema = z.object({
  id: z.string().uuid(),
  userId: z.string(),
  folderName: z.string(),
  folderPath: z.string(),
  status: BackupStatusSchema,
  fileCount: z.number().int().nonnegative(),
  sizeBytes: z.number().int().nonnegative(),
  lastBackupAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

/**
 * Create backup request schema
 */
export const CreateBackupRequestSchema = z.object({
  folderName: z.string().min(1).max(255),
  folderPath: z.string().min(1),
  idempotencyKey: z.string().uuid().optional(),
});

/**
 * Restore request schema
 */
export const RestoreRequestSchema = z.object({
  backupId: z.string().uuid(),
  destinationPath: z.string().optional(),
  idempotencyKey: z.string().uuid().optional(),
});

/**
 * Update settings request schema
 */
export const UpdateSettingsRequestSchema = z.object({
  frequency: BackupFrequencySchema.optional(),
  budgetPreference: BudgetPreferenceSchema.optional(),
  storageLimitGB: z.number().int().positive().max(10000).optional(),
  encryptionEnabled: z.boolean().optional(),
  twoFactorEnabled: z.boolean().optional(),
});

/**
 * Pagination schema
 */
export const PaginationSchema = z.object({
  page: z.string().transform(Number).pipe(z.number().int().positive()).default('1'),
  limit: z.string().transform(Number).pipe(z.number().int().positive().max(100)).default('20'),
});

/**
 * Query parameters for backups list
 */
export const ListBackupsQuerySchema = PaginationSchema.extend({
  status: BackupStatusSchema.optional(),
  folderName: z.string().optional(),
});
