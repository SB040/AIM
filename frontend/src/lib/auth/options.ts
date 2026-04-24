import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import type { SessionUser } from '@/types';

/**
 * NextAuth configuration.
 *
 * We do NOT use NextAuth's built-in Okta provider because our backend already
 * handles the full Okta OIDC flow (discovery, code exchange, user upsert, RBAC
 * loading, JWT issuance). Instead, NextAuth acts as a thin session layer:
 *
 * 1. Frontend redirects to backend /api/v1/auth/okta/authorize
 * 2. Backend handles Okta callback, issues its own JWT + refresh token (HttpOnly cookie)
 * 3. NextAuth CredentialsProvider calls backend /api/v1/auth/me to hydrate the session
 *
 * This keeps auth logic centralized in the backend and avoids double token management.
 */
export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      id: 'motive-backend',
      name: 'Motive',
      credentials: {},
      async authorize() {
        // The actual auth flow is handled by the backend via cookies.
        // After Okta callback, the backend sets an HttpOnly cookie with the JWT.
        // The frontend calls /api/v1/auth/me to get the user session.
        // This provider exists so NextAuth can track session state client-side.
        // The real session hydration happens in the session callback below.
        return { id: 'pending' };
      },
    }),
  ],
  callbacks: {
    async jwt({ token }) {
      // On every request, fetch the real user from the backend
      // The backend JWT is in an HttpOnly cookie, so it's sent automatically
      try {
        const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000';
        const res = await fetch(`${backendUrl}/api/v1/auth/me`, {
          credentials: 'include',
          headers: {
            cookie: '', // Server-side: cookies forwarded via middleware
          },
        });

        if (res.ok) {
          const { data } = await res.json();
          token.user = data as SessionUser;
        }
      } catch {
        // Backend unreachable — keep existing token
      }

      return token;
    },
    async session({ session, token }) {
      if (token.user) {
        session.user = token.user as SessionUser;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: {
    strategy: 'jwt',
    maxAge: 8 * 60 * 60, // 8 hours
  },
};
