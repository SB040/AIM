import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      {icon && (
        <div className="w-10 h-10 rounded-xl bg-[#18181C] border border-[#2A2A31] flex items-center justify-center text-[#52525B] mb-4">
          {icon}
        </div>
      )}
      <h3 className="text-[14px] font-medium text-[#A1A1AA]">{title}</h3>
      {description && (
        <p className="text-[12px] text-[#52525B] mt-1 max-w-xs">{description}</p>
      )}
      {action && (
        <button onClick={action.onClick} className="btn-secondary mt-5">
          {action.label}
        </button>
      )}
    </div>
  );
}
