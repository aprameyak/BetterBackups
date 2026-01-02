import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import { RestoreRequestSchema } from '@/server/schemas/backup';
import * as backupService from '@/server/services/backup';
import * as userService from '@/server/services/user';
import { handleApiError } from '@/server/utils/api-helpers';
import { getIdempotencyKeyFromRequest } from '@/server/utils/idempotency';
import { logger } from '@/server/config/logger';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
        { status: 401 }
      );
    }

    const { id: backupId } = await params;
    z.string().uuid().parse(backupId);
    
    const user = await userService.getUserByClerkId(userId);
    const backup = await backupService.getBackupById(backupId, user.id);
    
    if (backup.status !== 'completed') {
      return NextResponse.json(
        {
          error: {
            message: 'Backup is not completed and cannot be restored',
            code: 'INVALID_BACKUP_STATUS',
          },
        },
        { status: 400 }
      );
    }

    const body = await req.json();
    const validated = RestoreRequestSchema.parse({ ...body, backupId });
    const idempotencyKey = getIdempotencyKeyFromRequest(req);
    
    logger.info({ userId: user.id, backupId, idempotencyKey }, 'Restore initiated');

    return NextResponse.json(
      {
        data: {
          restoreId: `restore-${Date.now()}`,
          backupId,
          status: 'pending',
          message: 'Restore operation initiated',
        },
      },
      { status: 202 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

