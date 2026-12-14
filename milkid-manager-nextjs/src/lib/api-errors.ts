import { ZodError } from 'zod';
import { apiError } from './api-response';

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export function handleApiError(err: unknown) {
  if (err instanceof AppError) {
    return apiError(err.message, err.status, err.code);
  }
  if (err instanceof ZodError) {
    return apiError('Validation failed', 422, 'VALIDATION_ERROR', err.flatten().fieldErrors);
  }
  if (err instanceof Error && err.message.startsWith('Database connection failed')) {
    console.error('[api] Database connection failed:', err.message);
    return apiError('Database unavailable', 503, 'SERVICE_UNAVAILABLE');
  }
  const message = err instanceof Error ? err.message : String(err);
  console.error('[api] Unhandled request error:', message.replace(/\/\/[^@]+@/g, '//***@'));
  return apiError('Internal server error', 500, 'INTERNAL_ERROR');
}
