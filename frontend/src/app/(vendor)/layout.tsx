'use client';

import { useEffect, useState } from 'react';
import {
  FolderKanban,
  ClipboardCheck,
  Users,
  DollarSign,
  MessageSquare,
  UserCog,
} from 'lucide-react';
import { Shell } from '@/components/layout';
import type { NavItem } from '@/components/layout';
import type { SessionUser } from '@/types';
import { api } from '@/lib/api/client';

const navItems: NavItem[] = [
  { label: 'Projects & Tasks', href: '/vendor/projects', icon: FolderKanban },
  { label: 'My Tasks', href: '/vendor/tasks', icon: ClipboardCheck },
  { label: 'Technicians', href: '/vendor/technicians', icon: Users },
  { label: 'Billing', href: '/vendor/billing', icon: DollarSign },
  { label: 'Messages', href: '/vendor/messages', icon: MessageSquare },
  { label: 'Profile', href: '/vendor/profile', icon: UserCog },
];

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let mounted = true;
    api.get<SessionUser>('/auth/me')
      .then(({ data }) => { if (mounted) setUser(data); })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  return (
    <Shell user={user} navItems={navItems} brand="Vendor Portal" theme="vendor">
      {children}
    </Shell>
  );
}
