'use client';

import { Shield, Users, Key, Building2 } from 'lucide-react';
import Link from 'next/link';
import { PageHeader } from '@/components/layout';
import { Card } from '@/components/ui';

const adminSections = [
  {
    title: 'Roles & Permissions',
    description: 'Manage roles, permissions, and role-permission mappings',
    href: '/admin/rbac',
    icon: Key,
  },
  {
    title: 'Users',
    description: 'Manage user accounts, roles, and access',
    href: '/admin/users',
    icon: Users,
  },
  {
    title: 'Tenants',
    description: 'Manage tenant configurations',
    href: '/admin/tenants',
    icon: Building2,
  },
  {
    title: 'Settings',
    description: 'System-wide configuration and preferences',
    href: '/admin/settings',
    icon: Shield,
  },
];

export default function AdminPage() {
  return (
    <div>
      <PageHeader
        title="Admin"
        description="System administration and configuration"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {adminSections.map((section) => {
          const Icon = section.icon;
          return (
            <Link key={section.href} href={section.href}>
              <Card className="hover:bg-bg-elevated transition-colors cursor-pointer">
                <div className="flex items-start gap-4">
                  <div className="p-2.5 bg-motive-blue/10 rounded-button text-motive-cyan">
                    <Icon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-100">{section.title}</h3>
                    <p className="text-sm text-gray-400 mt-1">{section.description}</p>
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
