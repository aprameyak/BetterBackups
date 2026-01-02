import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import * as backupService from '@/server/services/backup';
import * as userService from '@/server/services/user';
import { handleApiError } from '@/server/utils/api-helpers';

export async function GET(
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

    const { id } = await params;
    z.string().uuid().parse(id);
    
    const user = await userService.getUserByClerkId(userId);
    const backup = await backupService.getBackupById(id, user.id);

    return NextResponse.json({ data: backup });
  } catch (error) {
    return handleApiError(error);
  }
}

