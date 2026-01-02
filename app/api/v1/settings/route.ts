import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { UpdateSettingsRequestSchema } from '@/server/schemas/backup';
import * as userService from '@/server/services/user';
import { handleApiError } from '@/server/utils/api-helpers';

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

    return NextResponse.json({
      data: {
        frequency: user.frequency,
        budgetPreference: user.budgetPreference,
        storageLimitGB: user.storageLimitGB,
        encryptionEnabled: user.encryptionEnabled,
        twoFactorEnabled: user.twoFactorEnabled,
        onboardingCompleted: user.onboardingCompleted,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
        { status: 401 }
      );
    }

    const body = await req.json();
    const validated = UpdateSettingsRequestSchema.parse(body);
    const user = await userService.updateUserSettings(userId, validated);

    return NextResponse.json({
      data: {
        frequency: user.frequency,
        budgetPreference: user.budgetPreference,
        storageLimitGB: user.storageLimitGB,
        encryptionEnabled: user.encryptionEnabled,
        twoFactorEnabled: user.twoFactorEnabled,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

