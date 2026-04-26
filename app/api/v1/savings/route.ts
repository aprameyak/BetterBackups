import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getSavingsStats } from '@/lib/services/savings';
import { handleApiError } from '@/lib/utils/api-helpers';

export async function GET(req: NextRequest) {
    try {
        const { userId } = await auth();
        if (!userId) {
            return NextResponse.json(
                { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
                { status: 401 }
            );
        }

        const data = await getSavingsStats(userId);

        return NextResponse.json({ data });
    } catch (error) {
        return handleApiError(error);
    }
}
