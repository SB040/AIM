'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar, type NavItem, type PortalTheme } from './sidebar';
import { Header } from './header';
import { SessionProvider } from '@/lib/hooks/use-session';
import type { SessionUser } from '@/types';

interface ShellProps {
  children: React.ReactNode;
  user: SessionUser | null;
  navItems: NavItem[];
  brand?: string;
  theme?: PortalTheme;
}

export function Shell({ children, user, navItems, brand, theme = 'internal' }: ShellProps) {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('sidebar_collapsed');
    if (stored === 'true') setCollapsed(true);
  }, []);

  useEffect(() => {
    localStorage.setItem('sidebar_collapsed', String(collapsed));
  }, [collapsed]);

  const handleLogout = async () => {
    try {
      const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
      await fetch(`${backendUrl}/api/v1/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Proceed with client-side cleanup
    }

    document.cookie = 'imp_session=; path=/; max-age=0; SameSite=Strict';
    router.replace('/login');
  };

  return (
    <SessionProvider user={user}>
      <div className="min-h-screen" style={{ background: 'var(--surface-base)' }}>
        <Sidebar
          items={navItems}
          brand={brand}
          theme={theme}
          user={user}
          collapsed={collapsed}
          onToggle={() => setCollapsed(!collapsed)}
          onLogout={handleLogout}
        />
        <div
          className={`flex flex-col min-h-screen transition-[margin-left] duration-200 ease-in-out ${
            collapsed ? 'ml-[52px]' : 'ml-[220px]'
          }`}
        >
          <Header user={user} theme={theme} />
          <main className="flex-1">{children}</main>
        </div>
      </div>
    </SessionProvider>
  );
}
