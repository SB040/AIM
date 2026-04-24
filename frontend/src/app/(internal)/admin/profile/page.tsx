'use client';

import { User, Mail, Shield, Bell, Key } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Input, Badge } from '@/components/ui';
import { useApi } from '@/lib/hooks/use-api';
import type { SessionUser } from '@/types';

export default function ProfilePage() {
  const { data: user } = useApi<SessionUser>('/auth/me');

  if (!user) return null;

  return (
    <div>
      <PageHeader title="My Profile" description="Manage your account settings" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Info */}
        <Card className="lg:col-span-2">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 text-2xl font-bold">
              {user.name?.charAt(0)?.toUpperCase()}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-100">{user.name}</h3>
              <p className="text-sm text-gray-400">{user.email}</p>
              <div className="flex items-center gap-2 mt-1">
                {user.roles.map((r) => (
                  <Badge key={r} variant="info">{r.replace(/_/g, ' ')}</Badge>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <Input label="Full Name" value={user.name} readOnly />
            <Input label="Email Address" value={user.email} readOnly />
            <Input label="User Type" value={user.user_type} readOnly />
          </div>
        </Card>

        {/* Quick Actions */}
        <div className="space-y-4">
          <Card>
            <h4 className="text-sm font-semibold text-gray-300 mb-3">Notifications</h4>
            <div className="space-y-3">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm text-gray-400">Email notifications</span>
                <input type="checkbox" defaultChecked className="rounded border-bg-border bg-bg-secondary text-blue-500 focus:ring-blue-500" />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm text-gray-400">Task assignments</span>
                <input type="checkbox" defaultChecked className="rounded border-bg-border bg-bg-secondary text-blue-500 focus:ring-blue-500" />
              </label>
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-sm text-gray-400">Billing alerts</span>
                <input type="checkbox" defaultChecked className="rounded border-bg-border bg-bg-secondary text-blue-500 focus:ring-blue-500" />
              </label>
            </div>
          </Card>

          <Card>
            <h4 className="text-sm font-semibold text-gray-300 mb-3">Security</h4>
            <Button variant="secondary" className="w-full" size="sm">
              <Key className="w-4 h-4" /> Change Password
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
