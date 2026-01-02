import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { StorageManager } from '@/server/services/storage-manager';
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

    const providers = StorageManager.getAvailableProviders();

    return NextResponse.json({
      data: {
        providers: providers.map(p => ({
          provider: p.provider,
          pricingPerGB: p.pricing,
          pricingDisplay: `$${p.pricing.toFixed(3)}/GB/month`,
        })),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

