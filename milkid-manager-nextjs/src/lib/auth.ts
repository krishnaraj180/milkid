import bcrypt from 'bcryptjs';
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { connectToDatabase } from './db';
import { checkRateLimit, resetRateLimit } from './rate-limit';
import { User } from '@/models/User';
import { loginSchema } from '@/validators/auth.validator';

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: {
    strategy: 'jwt',
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  pages: {
    signIn: '/login',
  },
  providers: [
    Credentials({
      name: 'Administrator Login',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;
        const rate = checkRateLimit(`login:${email}`, 25);
        if (!rate.allowed) {
          throw new Error('TOO_MANY_REQUESTS');
        }

        await connectToDatabase();
        const user = await User.findOne({ email }).select('+passwordHash');
        if (!user || !user.isActive || user.role !== 'admin') {
          if (process.env.NODE_ENV === 'development') {
            console.warn('[auth] User not found or inactive');
          }
          return null;
        }

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) {
          if (process.env.NODE_ENV === 'development') {
            console.warn('[auth] Password mismatch');
          }
          return null;
        }

        resetRateLimit(`login:${email}`);
        await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

        return {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          sessionVersion: user.sessionVersion ?? 0,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role;
        token.sessionVersion = user.sessionVersion ?? 0;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.sessionVersion =
          typeof token.sessionVersion === 'number' ? token.sessionVersion : 0;
      }
      return session;
    },
  },
});
