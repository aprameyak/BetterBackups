import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import * as userService from '@/server/services/user';
import * as cloudCredentialsService from '@/server/services/cloud-credentials';
import { createStorageAdapter } from '@/server/services/storage/index';
import { CrudService } from '@/server/services/storage/crud-service';
import { handleApiError } from '@/server/utils/api-helpers';
import type { BudgetPreference, CloudProvider } from '@/server/types';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string; sourceKey: string; destKey: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
        { status: 401 }
      );
    }

    const { provider, sourceKey, destKey } = await params;
    z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']).parse(provider);
    z.string().min(1).parse(sourceKey);
    z.string().min(1).parse(destKey);

    const user = await userService.getUserByClerkId(userId);
    const credentials = await cloudCredentialsService.getCloudCredentials(user.id, provider as CloudProvider);
    const adapter = createStorageAdapter(credentials);
    const crud = new CrudService(adapter, provider as CloudProvider, user.budgetPreference as BudgetPreference);

    const body = await req.json().catch(() => ({}));
    await crud.copy(sourceKey, destKey, body);

    return NextResponse.json({
      data: {
        message: 'Copy completed',
        sourceKey,
        destKey,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

