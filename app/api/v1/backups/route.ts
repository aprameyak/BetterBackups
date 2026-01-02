import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { CreateBackupRequestSchema, ListBackupsQuerySchema } from '@/server/schemas/backup';
import * as backupService from '@/server/services/backup';
import * as userService from '@/server/services/user';
import { handleApiError } from '@/server/utils/api-helpers';
import { getIdempotencyKeyFromRequest } from '@/server/utils/idempotency';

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
    const searchParams = req.nextUrl.searchParams;
    
    const query = {
      page: searchParams.get('page') ? parseInt(searchParams.get('page')!, 10) : 1,
      limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : 20,
      status: searchParams.get('status') || undefined,
      folderName: searchParams.get('folderName') || undefined,
    };

    const validated = ListBackupsQuerySchema.parse(query);
    const result = await backupService.listBackups(user.id, validated);

    return NextResponse.json({
      data: result.backups,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: Math.ceil(result.total / result.limit),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
        { status: 401 }
      );
    }

    const user = await userService.getUserByClerkId(userId);
    const body = await req.json();
    const validated = CreateBackupRequestSchema.parse(body);
    const idempotencyKey = getIdempotencyKeyFromRequest(req);

    const backup = await backupService.createBackup(
      user.id,
      validated.folderName,
      validated.folderPath,
      idempotencyKey
    );

    return NextResponse.json({ data: backup }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

