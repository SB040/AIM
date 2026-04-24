'use client';

import { createContext, useContext } from 'react';
import type { SessionUser } from '@/types';

const SessionContext = createContext<SessionUser | null>(null);

export function SessionProvider({ user, children }: { user: SessionUser | null; children: React.ReactNode }) {
  return <SessionContext.Provider value={user}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionUser | null {
  return useContext(SessionContext);
}

export function useHasPermission(permission: string): boolean {
  const user = useSession();
  return user?.permissions?.includes(permission) ?? false;
}
