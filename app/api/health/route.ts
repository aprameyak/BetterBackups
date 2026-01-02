import { NextResponse } from 'next/server';
import { checkDatabaseHealth } from '@/server/src/db/index';

export async function GET() {
  const dbHealthy = await checkDatabaseHealth();

  const status = dbHealthy ? 200 : 503;
  const health = {
    status: dbHealthy ? 'healthy' : 'unhealthy',
    timestamp: new Date().toISOString(),
    services: {
      database: dbHealthy ? 'up' : 'down',
    },
  };

  return NextResponse.json(health, { status });
}

