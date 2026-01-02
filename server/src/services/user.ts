import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { logger } from '../config/logger.js';
import { NotFoundError } from '../utils/errors.js';
import { v4 as uuidv4 } from 'uuid';
import type { BackupFrequency, BudgetPreference } from '../types/index.js';

export interface UserSettings {
  frequency: BackupFrequency;
  budgetPreference: BudgetPreference;
  storageLimitGB: number;
  encryptionEnabled: boolean;
  twoFactorEnabled: boolean;
  onboardingCompleted: boolean;
}

/**
 * Get or create user by Clerk user ID
 */
export async function getOrCreateUser(clerkUserId: string): Promise<typeof users.$inferSelect> {
  const existing = await db.select().from(users).where(eq(users.clerkUserId, clerkUserId)).limit(1);
  
  if (existing.length > 0) {
    return existing[0];
  }

  // Create new user
  const newUser = {
    id: uuidv4(),
    clerkUserId,
    frequency: 'daily' as const,
    budgetPreference: 'balanced' as const,
    storageLimitGB: 100,
    encryptionEnabled: true,
    twoFactorEnabled: false,
    onboardingCompleted: false,
  };

  const [created] = await db.insert(users).values(newUser).returning();
  logger.info({ userId: created.id, clerkUserId }, 'Created new user');
  
  return created;
}

/**
 * Get user by Clerk user ID
 */
export async function getUserByClerkId(clerkUserId: string): Promise<typeof users.$inferSelect> {
  const [user] = await db.select().from(users).where(eq(users.clerkUserId, clerkUserId)).limit(1);
  
  if (!user) {
    throw new NotFoundError('User', clerkUserId);
  }

  return user;
}

/**
 * Update user settings
 */
export async function updateUserSettings(
  clerkUserId: string,
  updates: Partial<UserSettings>
): Promise<typeof users.$inferSelect> {
  const user = await getUserByClerkId(clerkUserId);

  const [updated] = await db
    .update(users)
    .set({
      ...updates,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning();

  logger.info({ userId: user.id, updates }, 'Updated user settings');
  return updated;
}

/**
 * Complete onboarding
 */
export async function completeOnboarding(
  clerkUserId: string,
  settings: UserSettings
): Promise<typeof users.$inferSelect> {
  const user = await getOrCreateUser(clerkUserId);

  const [updated] = await db
    .update(users)
    .set({
      ...settings,
      onboardingCompleted: true,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning();

  logger.info({ userId: user.id }, 'User completed onboarding');
  return updated;
}

