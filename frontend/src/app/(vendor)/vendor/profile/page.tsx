'use client';

import { Key } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Input, Badge } from '@/components/ui';
import { useApi } from '@/lib/hooks/use-api';
import type { SessionUser } from '@/types';

export default function VendorProfilePage() {
  const { data: user } = useApi<SessionUser>('/auth/me');
  if (!user) return null;

  return (
    <div>
      <PageHeader title="Profile" description="Your account settings" />
      <div className="max-w-2xl">
        <Card>
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 text-2xl font-bold">
              {user.name?.charAt(0)?.toUpperCase()}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-100">{user.name}</h3>
              <p className="text-sm text-gray-400">{user.email}</p>
              <div className="flex items-center gap-2 mt-1">
                {user.roles.map((r) => <Badge key={r} variant="success">{r.replace(/_/g, ' ')}</Badge>)}
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <Input label="Full Name" value={user.name} readOnly />
            <Input label="Email Address" value={user.email} readOnly />
            <Button variant="secondary" size="sm"><Key className="w-4 h-4" /> Change Password</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
