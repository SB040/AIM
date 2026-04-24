'use client';

import { PageHeader } from '@/components/layout';
import { Card } from '@/components/ui';

export default function SettingsPage() {
  return (
    <div>
      <PageHeader
        title="Settings"
        description="System-wide configuration"
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Settings' }]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h3 className="text-lg font-semibold text-gray-100 mb-4">Salesforce Integration</h3>
          <dl className="text-sm space-y-3">
            <div className="flex justify-between">
              <dt className="text-gray-400">Webhook Status</dt>
              <dd className="text-success font-medium">Active</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Last Sync</dt>
              <dd className="text-gray-300">—</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <h3 className="text-lg font-semibold text-gray-100 mb-4">Coupa Integration</h3>
          <dl className="text-sm space-y-3">
            <div className="flex justify-between">
              <dt className="text-gray-400">API Status</dt>
              <dd className="text-success font-medium">Connected</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Last Invoice Sync</dt>
              <dd className="text-gray-300">—</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <h3 className="text-lg font-semibold text-gray-100 mb-4">Database</h3>
          <dl className="text-sm space-y-3">
            <div className="flex justify-between">
              <dt className="text-gray-400">Pool Size</dt>
              <dd className="text-gray-300">20</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Migrations</dt>
              <dd className="text-success font-medium">Up to date</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <h3 className="text-lg font-semibold text-gray-100 mb-4">Authentication</h3>
          <dl className="text-sm space-y-3">
            <div className="flex justify-between">
              <dt className="text-gray-400">Okta SSO</dt>
              <dd className="text-success font-medium">Configured</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Token Rotation</dt>
              <dd className="text-success font-medium">Enabled</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
