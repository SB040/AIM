'use client';

import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  FolderKanban,
  Building2,
  Users,
  DollarSign,
  FileText,
  Shield,
  UserCog,
  MessageSquare,
  Truck,
  ClipboardList,
  AlertTriangle,
  ShieldAlert,
  Eye,
  KeyRound,
  GitMerge,
  Camera,
} from 'lucide-react';
import { Shell } from '@/components/layout';
import type { NavItem } from '@/components/layout';
import type { SessionUser } from '@/types';
import { api } from '@/lib/api/client';

const pmNavItems: NavItem[] = [
  { label: 'Dashboard',         href: '/dashboard',                 icon: LayoutDashboard, group: '' },
  { label: 'My Team',           href: '/dashboard/team',            icon: Users,           group: '' },
  { label: 'Projects',          href: '/dashboard/projects',        icon: FolderKanban,    group: 'Operations' },
  { label: 'Work Orders',       href: '/dashboard/work-orders',     icon: ClipboardList,   group: 'Operations' },
  { label: 'Vendors',           href: '/dashboard/vendors',         icon: Building2,       group: 'Operations' },
  { label: 'Billing & POs',     href: '/dashboard/billing',         icon: DollarSign,      group: 'Operations' },
  { label: 'Escalations',       href: '/dashboard/escalations',     icon: AlertTriangle,   group: 'Operations' },
  { label: 'Scope Amendments',  href: '/dashboard/scope-amendments',icon: GitMerge,        group: 'Operations' },
  { label: 'Service Requests',  href: '/dashboard/service-requests',icon: ShieldAlert,     group: 'Operations' },
  { label: 'Messages',          href: '/dashboard/messages',        icon: MessageSquare,   group: 'Operations' },
  { label: 'My Profile',        href: '/admin/profile',             icon: UserCog,         group: 'Account' },
];

const adminNavItems: NavItem[] = [
  { label: 'Dashboard',         href: '/dashboard',                 icon: LayoutDashboard, group: '' },
  { label: 'My Team',           href: '/dashboard/team',            icon: Users,           group: '' },
  { label: 'Projects',          href: '/dashboard/projects',        icon: FolderKanban,    group: 'Operations' },
  { label: 'Work Orders',       href: '/dashboard/work-orders',     icon: ClipboardList,   group: 'Operations' },
  { label: 'Vendors',           href: '/dashboard/vendors',         icon: Building2,       group: 'Operations' },
  { label: 'Vehicles',          href: '/dashboard/vehicles',        icon: Truck,           group: 'Operations' },
  { label: 'Technicians',       href: '/dashboard/technicians',     icon: Users,           group: 'Operations' },
  { label: 'Billing & POs',     href: '/dashboard/billing',         icon: DollarSign,      group: 'Operations' },
  { label: 'Escalations',       href: '/dashboard/escalations',     icon: AlertTriangle,   group: 'Operations' },
  { label: 'Scope Amendments',  href: '/dashboard/scope-amendments',icon: GitMerge,        group: 'Operations' },
  { label: 'Service Requests',  href: '/dashboard/service-requests',icon: ShieldAlert,     group: 'Operations' },
  { label: 'Messages',          href: '/dashboard/messages',        icon: MessageSquare,   group: 'Operations' },
  { label: 'Audit Log',         href: '/dashboard/audit',           icon: FileText,        group: 'System' },
  { label: 'Admin',             href: '/admin',                     icon: Shield,          group: 'System' },
  { label: 'View As',           href: '/admin/view-as',             icon: Eye,             group: 'System' },
  { label: 'Permission Grants', href: '/admin/permission-grants',   icon: KeyRound,        group: 'System' },
  { label: 'Snapshots',         href: '/admin/snapshots',           icon: Camera,          group: 'System' },
  { label: 'My Profile',        href: '/admin/profile',             icon: UserCog,         group: 'Account' },
];

function getNavItems(user: SessionUser | null): NavItem[] {
  if (!user) return pmNavItems;
  const isAdmin = user.roles.some((r) => r === 'super_admin' || r === 'admin');
  return isAdmin ? adminNavItems : pmNavItems;
}

export default function InternalLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let mounted = true;
    api.get<SessionUser>('/auth/me')
      .then(({ data }) => { if (mounted) setUser(data); })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  return (
    <Shell user={user} navItems={getNavItems(user)} brand="Motive IMP" theme="internal">
      {children}
    </Shell>
  );
}
