import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import * as userService from '@/server/services/user';
import * as backupService from '@/server/services/backup';
import { handleApiError } from '@/server/utils/api-helpers';

export async function GET(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
        { status: 401 }
      );
    }

    const user = await userService.getUserByClerkId(userId);
    const stats = await backupService.getDashboardStats(user.id);

    // Get recent backups
    const { backups } = await backupService.listBackups(user.id, {
      page: 1,
      limit: 5,
    });

    return NextResponse.json({
      data: {
        storage: {
          used: stats.totalStorageBytes,
          limit: stats.storageLimitBytes,
          usedGB: (stats.totalStorageBytes / (1024 * 1024 * 1024)).toFixed(1),
          limitGB: (stats.storageLimitBytes / (1024 * 1024 * 1024)).toFixed(0),
          percentage: stats.storageLimitBytes > 0
            ? Math.round((stats.totalStorageBytes / stats.storageLimitBytes) * 100)
            : 0,
        },
        files: {
          total: stats.fileCount,
        },
        backups: {
          total: stats.backupCount,
          lastBackupAt: stats.lastBackupAt,
        },
        recentBackups: backups,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

