import { auth } from './auth';
import { AppError } from './api-errors';
import { connectToDatabase } from './db';
import { isSessionVersionCurrent } from './session-version';
import { User } from '@/models/User';

export interface AuthenticatedAdmin {
  id: string;
  name: string;
  email: string;
  role: 'admin';
}

export async function requireAdmin(): Promise<AuthenticatedAdmin> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
  }

  await connectToDatabase();
  const user = await User.findById(session.user.id).lean();
  if (!user || !user.isActive || user.role !== 'admin') {
    throw new AppError(403, 'FORBIDDEN', 'Administrator account is inactive or unauthorized');
  }
  if (!isSessionVersionCurrent(session.user.sessionVersion, user.sessionVersion)) {
    throw new AppError(401, 'SESSION_INVALIDATED', 'Session expired. Please sign in again.');
  }

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: 'admin',
  };
}
