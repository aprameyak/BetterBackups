import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import * as userService from '@/server/services/user';
import * as cloudCredentialsService from '@/server/services/cloud-credentials';
import { createStorageAdapter } from '@/server/services/storage/index';
import { CrudService } from '@/server/services/storage/crud-service';
import { handleApiError } from '@/server/utils/api-helpers';
import type { BudgetPreference, CloudProvider } from '@/server/types';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
        { status: 401 }
      );
    }

    const { provider } = await params;
    z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']).parse(provider);
    
    const user = await userService.getUserByClerkId(userId);
    const credentials = await cloudCredentialsService.getCloudCredentials(user.id, provider as CloudProvider);
    const adapter = createStorageAdapter(credentials);
    const crud = new CrudService(adapter, provider as CloudProvider, user.budgetPreference as BudgetPreference);

    const searchParams = req.nextUrl.searchParams;
    const query = {
      prefix: searchParams.get('prefix') || undefined,
      maxKeys: searchParams.get('maxKeys') ? parseInt(searchParams.get('maxKeys')!, 10) : undefined,
      continuationToken: searchParams.get('continuationToken') || undefined,
      delimiter: searchParams.get('delimiter') || undefined,
    };

    const result = await crud.list(query);

    return NextResponse.json({ data: result });
  } catch (error) {
    return handleApiError(error);
  }
}

