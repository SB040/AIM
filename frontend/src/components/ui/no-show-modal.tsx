'use client';

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal, Button, Select } from '@/components/ui';
import { useMutation, useApi } from '@/lib/hooks/use-api';
import type { Task, VendorPricing } from '@/types';

const REASON_OPTIONS = [
  { value: '', label: 'Select a reason...' },
  { value: 'vehicle_not_at_location', label: 'Vehicle not at location' },
  { value: 'no_site_access', label: 'Gate locked / no site access' },
  { value: 'driver_refused', label: 'Driver refused installation' },
  { value: 'incorrect_address', label: 'Incorrect address provided' },
  { value: 'vehicle_not_accessible', label: 'Vehicle not accessible / in use' },
  { value: 'technician_could_not_reach', label: 'Technician unable to reach site' },
  { value: 'other', label: 'Other' },
];

interface NoShowModalProps {
  task: Task;
  onClose: () => void;
  onMarked: () => void;
}

export function NoShowModal({ task, onClose, onMarked }: NoShowModalProps) {
  const [reasonCategory, setReasonCategory] = useState('');
  const [reasonDetails, setReasonDetails] = useState('');
  const { mutate, loading, error } = useMutation('post', `/tasks/${task.id}/no-show`);
  const { data: pricing } = useApi<VendorPricing[]>('/vendor/pricing');

  const noShowCost = pricing?.find((p) => p.device_type_code === task.device_type_code)?.no_show_cost_cents;
  const costDisplay = noShowCost != null
    ? `$${(noShowCost / 100).toFixed(2)}`
    : null;

  const isOther = reasonCategory === 'other';
  const canSubmit = reasonCategory !== '' && (!isOther || reasonDetails.trim().length > 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    const result = await mutate({ reason_category: reasonCategory, reason_details: reasonDetails || undefined });
    if (result) onMarked();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Mark No-Show"
      description={`${task.type} · ${task.device_type_code} · ${task.vehicle_vin}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            variant="danger"
            loading={loading}
            disabled={!canSubmit}
            onClick={() => (document.getElementById('noshow-form') as HTMLFormElement)?.requestSubmit()}
          >
            <AlertTriangle className="w-4 h-4" /> Mark No-Show
          </Button>
        </>
      }
    >
      <form id="noshow-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-button bg-error-muted border border-error/30 text-error text-sm">{error}</div>
        )}

        <div className="p-3 bg-warning-muted rounded-button text-warning text-sm">
          {costDisplay
            ? `A no-show charge of ${costDisplay} will be applied based on your current pricing agreement.`
            : 'A no-show charge will be applied based on your current pricing agreement.'}
        </div>

        <Select
          label="Reason Category"
          required
          options={REASON_OPTIONS}
          value={reasonCategory}
          onChange={(e) => setReasonCategory(e.target.value)}
        />

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-gray-300">
            Additional Details{isOther && <span className="text-error ml-1">*</span>}
          </label>
          <textarea
            className="input-base w-full h-20 resize-none"
            required={isOther}
            value={reasonDetails}
            onChange={(e) => setReasonDetails(e.target.value)}
            placeholder={isOther ? 'Please describe the reason (required)...' : 'Optional additional context...'}
          />
        </div>
      </form>
    </Modal>
  );
}
