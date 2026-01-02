import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { CloudCredentialsSchema } from '@/server/schemas/backup';
import * as cloudCredentialsService from '@/server/services/cloud-credentials';
import * as userService from '@/server/services/user';
import { handleApiError } from '@/server/utils/api-helpers';
import { logger } from '@/server/config/logger';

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
    const validated = CloudCredentialsSchema.parse(body);
    
    await cloudCredentialsService.storeCloudCredentials(user.id, validated);

    logger.info({ userId: user.id, provider: validated.provider }, 'User cloud credentials stored');

    return NextResponse.json(
      {
        data: {
          message: 'Cloud credentials stored successfully',
          provider: validated.provider,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET() {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
        { status: 401 }
      );
    }

    const user = await userService.getUserByClerkId(userId);
    const providers = await cloudCredentialsService.listUserCloudProviders(user.id);

    return NextResponse.json({
      data: {
        providers,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

