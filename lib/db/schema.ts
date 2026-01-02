import { pgTable, uuid, varchar, text, integer, bigint, boolean, timestamp, jsonb, index } from 'drizzle-orm/pg-core';

/**
 * Users table - stores user settings and preferences
 */
export const users = pgTable('users', {
  id: uuid('id').primaryKey(),
  clerkUserId: varchar('clerk_user_id', { length: 255 }).notNull().unique(),
  frequency: varchar('frequency', { length: 20 }).notNull().default('daily'),
  budgetPreference: varchar('budget_preference', { length: 20 }).notNull().default('balanced'),
  storageLimitGB: integer('storage_limit_gb').notNull().default(100),
  encryptionEnabled: boolean('encryption_enabled').notNull().default(true),
  twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => ({
  clerkUserIdIdx: index('clerk_user_id_idx').on(table.clerkUserId),
}));

/**
 * Backups table - stores backup records
 */
export const backups = pgTable('backups', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  folderName: varchar('folder_name', { length: 255 }).notNull(),
  folderPath: text('folder_path').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  fileCount: integer('file_count').notNull().default(0),
  sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull().default(0),
  lastBackupAt: timestamp('last_backup_at'),
  cloudProvider: varchar('cloud_provider', { length: 50 }),
  cloudLocation: text('cloud_location'),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index('backups_user_id_idx').on(table.userId),
  statusIdx: index('backups_status_idx').on(table.status),
  folderNameIdx: index('backups_folder_name_idx').on(table.folderName),
}));

/**
 * Restore operations table
 */
export const restores = pgTable('restores', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  backupId: uuid('backup_id').notNull().references(() => backups.id, { onDelete: 'cascade' }),
  status: varchar('status', { length: 20 }).notNull().default('pending'),
  destinationPath: text('destination_path'),
  idempotencyKey: varchar('idempotency_key', { length: 255 }).unique(),
  errorMessage: text('error_message'),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index('restores_user_id_idx').on(table.userId),
  backupIdIdx: index('restores_backup_id_idx').on(table.backupId),
  idempotencyKeyIdx: index('restores_idempotency_key_idx').on(table.idempotencyKey),
}));

/**
 * User secrets table - stores encrypted API keys and secrets
 * Encrypted values are stored here (encrypted with system KMS)
 * User-provided AWS credentials are stored here encrypted
 */
export const userSecrets = pgTable('user_secrets', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  secretName: varchar('secret_name', { length: 255 }).notNull(),
  secretType: varchar('secret_type', { length: 50 }).notNull(), // e.g., 'aws_credentials', 'cloud_provider_api_key'
  encryptedValue: text('encrypted_value').notNull(), // Encrypted with system KMS
  cloudProvider: varchar('cloud_provider', { length: 50 }),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => ({
  userIdIdx: index('user_secrets_user_id_idx').on(table.userId),
  secretNameIdx: index('user_secrets_secret_name_idx').on(table.secretName),
  uniqueUserSecret: index('user_secrets_user_secret_unique').on(table.userId, table.secretName),
}));

/**
 * Idempotency keys table - prevents duplicate operations
 */
export const idempotencyKeys = pgTable('idempotency_keys', {
  id: uuid('id').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  idempotencyKey: varchar('idempotency_key', { length: 255 }).notNull(),
  operation: varchar('operation', { length: 50 }).notNull(), // e.g., 'create_backup', 'restore'
  responseData: jsonb('response_data'),
  statusCode: integer('status_code'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  expiresAt: timestamp('expires_at').notNull(),
}, (table) => ({
  userIdIdx: index('idempotency_keys_user_id_idx').on(table.userId),
  operationIdx: index('idempotency_keys_operation_idx').on(table.operation),
  idempotencyKeyIdx: index('idempotency_keys_key_idx').on(table.idempotencyKey),
}));

