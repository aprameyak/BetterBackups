import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import * as cloudCredentialsService from '@/server/services/cloud-credentials';
import * as userService from '@/server/services/user';
import { handleApiError } from '@/server/utils/api-helpers';
import { logger } from '@/server/config/logger';
import type { CloudProvider } from '@/server/types';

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
    const user = await userService.getUserByClerkId(userId);
    
    try {
      await cloudCredentialsService.getCloudCredentials(user.id, provider as CloudProvider);
      return NextResponse.json({
        data: {
          configured: true,
          provider,
        },
      });
    } catch (error: any) {
      if (error.message.includes('not configured')) {
        return NextResponse.json({
          data: {
            configured: false,
            provider,
          },
        });
      }
      throw error;
    }
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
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
    const user = await userService.getUserByClerkId(userId);
    
    await cloudCredentialsService.deleteCloudCredentials(user.id, provider as CloudProvider);
    
    logger.info({ userId: user.id, provider }, 'User cloud credentials removed');

    return NextResponse.json({
      data: {
        message: 'Cloud credentials removed successfully',
        provider,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

