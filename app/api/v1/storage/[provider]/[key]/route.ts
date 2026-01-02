import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { z } from 'zod';
import * as userService from '@/server/services/user';
import * as cloudCredentialsService from '@/server/services/cloud-credentials';
import { createStorageAdapter } from '@/server/services/storage/index';
import { CrudService } from '@/server/services/storage/crud-service';
import { handleApiError } from '@/server/utils/api-helpers';
import type { BudgetPreference, CloudProvider } from '@/server/types';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string; key: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
        { status: 401 }
      );
    }

    const { provider, key } = await params;
    z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']).parse(provider);
    z.string().min(1).parse(key);

    const user = await userService.getUserByClerkId(userId);
    const credentials = await cloudCredentialsService.getCloudCredentials(user.id, provider as CloudProvider);
    const adapter = createStorageAdapter(credentials);
    const crud = new CrudService(adapter, provider as CloudProvider, user.budgetPreference as BudgetPreference);

    const searchParams = req.nextUrl.searchParams;
    const body = await req.arrayBuffer();
    const bodyBuffer = Buffer.from(body);

    const result = await crud.put(key, bodyBuffer, {
      contentType: searchParams.get('contentType') || undefined,
      accessFrequency: (searchParams.get('accessFrequency') as any) || 'frequent',
      size: bodyBuffer.length,
    });

    return NextResponse.json({ data: result });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string; key: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
        { status: 401 }
      );
    }

    const { provider, key } = await params;
    z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']).parse(provider);
    z.string().min(1).parse(key);

    const user = await userService.getUserByClerkId(userId);
    const credentials = await cloudCredentialsService.getCloudCredentials(user.id, provider as CloudProvider);
    const adapter = createStorageAdapter(credentials);
    const crud = new CrudService(adapter, provider as CloudProvider, user.budgetPreference as BudgetPreference);

    const searchParams = req.nextUrl.searchParams;
    const rangeHeader = req.headers.get('range') || searchParams.get('range') || undefined;
    
    let range: { start: number; end: number } | undefined;
    if (rangeHeader) {
      const match = rangeHeader.match(/bytes=(\d+)-(\d+)/);
      if (match) {
        range = { start: parseInt(match[1], 10), end: parseInt(match[2], 10) };
      }
    }

    const shouldStream = searchParams.get('stream') === 'true';
    const result = await crud.get(key, { range, stream: shouldStream });

    const headers = new Headers();
    headers.set('Content-Type', result.contentType || 'application/octet-stream');
    headers.set('Content-Length', result.size.toString());
    if (result.etag) headers.set('ETag', result.etag);
    headers.set('Last-Modified', result.lastModified.toUTCString());

    if (result.body instanceof ReadableStream) {
      return new NextResponse(result.body, { headers });
    }

    // Convert Buffer to ArrayBuffer for NextResponse
    const body = result.body instanceof Buffer 
      ? result.body.buffer.slice(result.body.byteOffset, result.body.byteOffset + result.body.byteLength)
      : result.body;

    return new NextResponse(body, { headers });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string; key: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
        { status: 401 }
      );
    }

    const { provider, key } = await params;
    z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']).parse(provider);
    z.string().min(1).parse(key);

    const user = await userService.getUserByClerkId(userId);
    const credentials = await cloudCredentialsService.getCloudCredentials(user.id, provider as CloudProvider);
    const adapter = createStorageAdapter(credentials);
    const crud = new CrudService(adapter, provider as CloudProvider, user.budgetPreference as BudgetPreference);

    await crud.delete(key);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function HEAD(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string; key: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json(
        { error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } },
        { status: 401 }
      );
    }

    const { provider, key } = await params;
    z.enum(['aws', 'gcp', 'azure', 'digitalocean', 'backblaze', 'wasabi']).parse(provider);
    z.string().min(1).parse(key);

    const user = await userService.getUserByClerkId(userId);
    const credentials = await cloudCredentialsService.getCloudCredentials(user.id, provider as CloudProvider);
    const adapter = createStorageAdapter(credentials);
    const crud = new CrudService(adapter, provider as CloudProvider, user.budgetPreference as BudgetPreference);

    const metadata = await crud.head(key);

    const headers = new Headers();
    headers.set('Content-Length', metadata.size.toString());
    headers.set('Last-Modified', metadata.lastModified.toUTCString());
    if (metadata.etag) headers.set('ETag', metadata.etag);
    if (metadata.contentType) headers.set('Content-Type', metadata.contentType);

    return new NextResponse(null, { status: 200, headers });
  } catch (error) {
    return handleApiError(error);
  }
}

