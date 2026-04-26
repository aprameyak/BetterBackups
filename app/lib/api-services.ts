import { apiClient } from './api';
import { v4 as uuidv4 } from 'uuid';

export interface Folder {
  name: string;
  path: string;
  size?: string;
}

export interface OnboardingData {
  folders: Folder[];
  frequency: 'daily' | 'weekly' | 'realtime';
  budgetPreference: 'cheapest' | 'balanced' | 'fastest';
}

export interface Backup {
  id: string;
  folderName: string;
  folderPath: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  fileCount: number;
  sizeBytes: number;
  lastBackupAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  storage: {
    used: number;
    limit: number;
    usedGB: string;
    limitGB: string;
    percentage: number;
  };
  files: {
    total: number;
  };
  backups: {
    total: number;
    lastBackupAt: string | null;
  };
  recentBackups: Backup[];
}

export interface UserSettings {
  frequency: 'daily' | 'weekly' | 'realtime';
  budgetPreference: 'cheapest' | 'balanced' | 'fastest';
  storageLimitGB: number;
  encryptionEnabled: boolean;
  twoFactorEnabled: boolean;
  onboardingCompleted: boolean;
}

export const onboardingService = {
  async complete(data: OnboardingData) {
    const response = await apiClient.post<{ data: { user: any; message: string } }>(
      '/onboarding',
      data
    );
    return response.data;
  },
};

export const dashboardService = {
  async getStats(): Promise<DashboardStats> {
    const response = await apiClient.get<{ data: DashboardStats }>('/dashboard');
    return response.data;
  },
};

export const backupsService = {
  async list(options?: {
    page?: number;
    limit?: number;
    status?: string;
    folderName?: string;
  }): Promise<{ data: Backup[]; pagination: any }> {
    const params = new URLSearchParams();
    if (options?.page) params.append('page', options.page.toString());
    if (options?.limit) params.append('limit', options.limit.toString());
    if (options?.status) params.append('status', options.status);
    if (options?.folderName) params.append('folderName', options.folderName);

    const query = params.toString();
    const response = await apiClient.get<{ data: Backup[]; pagination: any }>(
      `/backups${query ? `?${query}` : ''}`
    );
    return response;
  },

  async getById(id: string): Promise<Backup> {
    const response = await apiClient.get<{ data: Backup }>(`/backups/${id}`);
    return response.data;
  },

  async create(folderName: string, folderPath: string): Promise<Backup> {
    const idempotencyKey = uuidv4();
    const response = await apiClient.post<{ data: Backup }>(
      '/backups',
      { folderName, folderPath },
      idempotencyKey
    );
    return response.data;
  },

  async restore(backupId: string, destinationPath?: string): Promise<any> {
    const idempotencyKey = uuidv4();
    const response = await apiClient.post<{ data: any }>(
      `/backups/${backupId}/restore`,
      { backupId, destinationPath },
      idempotencyKey
    );
    return response.data;
  },
};

export const settingsService = {
  async get(): Promise<UserSettings> {
    const response = await apiClient.get<{ data: UserSettings }>('/settings');
    return response.data;
  },

  async update(updates: Partial<UserSettings>): Promise<UserSettings> {
    const response = await apiClient.patch<{ data: UserSettings }>('/settings', updates);
    return response.data;
  },
};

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

export const savingsService = {
  async get(): Promise<SavingsData> {
    const response = await apiClient.get<{ data: SavingsData }>('/savings');
    return response.data;
  },
};

