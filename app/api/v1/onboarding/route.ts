import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { OnboardingRequestSchema } from '@/server/schemas/backup';
import * as userService from '@/server/services/user';
import { handleApiError } from '@/server/utils/api-helpers';

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
        { status: 401 }
      );
    }

    const body = await req.json();
    const validated = OnboardingRequestSchema.parse(body);

    const user = await userService.completeOnboarding(userId, {
      frequency: validated.frequency,
      budgetPreference: validated.budgetPreference,
      storageLimitGB: 100,
      encryptionEnabled: true,
      twoFactorEnabled: false,
      onboardingCompleted: true,
    });

    return NextResponse.json(
      {
        data: {
          user,
          message: 'Onboarding completed successfully',
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

