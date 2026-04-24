'use client';

import { useEffect, useState } from 'react';
import {
  BarChart3,
  FolderKanban,
  Upload,
  AlertTriangle,
  MessageSquare,
  UserCog,
  Truck,
  FileText,
  Receipt,
  Link2,
} from 'lucide-react';
import { Shell } from '@/components/layout';
import type { NavItem } from '@/components/layout';
import type { SessionUser } from '@/types';
import { api } from '@/lib/api/client';

const navItems: NavItem[] = [
  { label: 'Overview', href: '/portal/overview', icon: BarChart3 },
  { label: 'My Projects', href: '/portal/projects', icon: FolderKanban },
  { label: 'My Vehicles', href: '/portal/vehicles', icon: Truck },
  { label: 'Upload Vehicles', href: '/portal/upload', icon: Upload },
  { label: 'Link from My Fleet', href: '/portal/fleet-link', icon: Link2 },
  { label: 'Documents', href: '/portal/documents', icon: FileText },
  { label: 'Invoices', href: '/portal/invoices', icon: Receipt },
  { label: 'Service Requests', href: '/portal/service-requests', icon: AlertTriangle },
  { label: 'Messages', href: '/portal/messages', icon: MessageSquare },
  { label: 'Profile', href: '/portal/profile', icon: UserCog },
];

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let mounted = true;
    api.get<SessionUser>('/auth/me')
      .then(({ data }) => { if (mounted) setUser(data); })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  return (
    <Shell user={user} navItems={navItems} brand="Customer Portal" theme="customer">
      {children}
    </Shell>
  );
}
