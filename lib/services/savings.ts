import { getDashboardStats } from './backup';

export interface SavingsData {
  current: {
    monthly: string;
    storageGB: string;
  };
  typical: {
    monthly: string;
  };
  savings: {
    monthly: string;
    total: string;
    percentage: number;
  };
}

const TYPICAL_COST_PER_GB = 0.023; // Standard S3 Standard
const BETTER_BACKUPS_COST_PER_GB = 0.012; // Optimized Tier

export async function getSavingsStats(userId: string): Promise<SavingsData> {
  const stats = await getDashboardStats(userId);
  const storageGB = stats.totalStorageBytes / (1024 * 1024 * 1024);
  
  // Use a minimum of 10GB for calculation to show potential savings even if empty
  const calcStorageGB = Math.max(storageGB, 10);

  const typicalMonthly = calcStorageGB * TYPICAL_COST_PER_GB;
  const currentMonthly = calcStorageGB * BETTER_BACKUPS_COST_PER_GB;
  const monthlySavings = typicalMonthly - currentMonthly;
  
  // Projected yearly savings or total historical savings?
  // For simplicity, let's project yearly based on current usage
  const totalSavings = monthlySavings * 12; 
  const percentage = Math.round(((typicalMonthly - currentMonthly) / typicalMonthly) * 100);

  return {
    current: {
      monthly: currentMonthly.toFixed(2),
      storageGB: storageGB.toFixed(2),
    },
    typical: {
      monthly: typicalMonthly.toFixed(2),
    },
    savings: {
      monthly: monthlySavings.toFixed(2),
      total: totalSavings.toFixed(2),
      percentage,
    },
  };
}
