import mongoose from 'mongoose';
import { apiError, apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await connectToDatabase();
    const isConnected = mongoose.connection.readyState === 1;
    if (!isConnected) {
      return apiError('Database unavailable', 503, 'SERVICE_UNAVAILABLE');
    }
    return apiSuccess({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch {
    return apiError('Database unavailable', 503, 'SERVICE_UNAVAILABLE');
  }
}
