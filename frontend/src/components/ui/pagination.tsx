'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './button';

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  total?: number;
  limit?: number;
}

export function Pagination({ page, totalPages, onPageChange, total, limit }: PaginationProps) {
  if (totalPages <= 1) return null;

  const start = (page - 1) * (limit ?? 0) + 1;
  const end = Math.min(page * (limit ?? 0), total ?? 0);

  return (
    <div className="flex items-center justify-between py-2.5">
      {total !== undefined && limit !== undefined ? (
        <span className="text-[12px] text-[#71717A]">
          Showing {start}–{end} of {total}
        </span>
      ) : (
        <span className="text-[12px] text-[#71717A]">
          Page {page} of {totalPages}
        </span>
      )}

      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="!px-2"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </Button>

        {generatePageNumbers(page, totalPages).map((p, i) =>
          p === '...' ? (
            <span key={`ellipsis-${i}`} className="px-1.5 text-[12px] text-[#52525B]">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onPageChange(p as number)}
              className={`
                min-w-[28px] h-[28px] px-1.5 rounded-md text-[12px] font-medium transition-colors
                ${p === page
                  ? 'bg-[#3B82F6]/15 text-[#3B82F6] border border-[#3B82F6]/30'
                  : 'text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#1E1E23]'}
              `}
            >
              {p}
            </button>
          ),
        )}

        <Button
          variant="ghost"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="!px-2"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}

function generatePageNumbers(current: number, total: number): (number | '...')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const pages: (number | '...')[] = [1];

  if (current > 3) pages.push('...');

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  for (let i = start; i <= end; i++) pages.push(i);

  if (current < total - 2) pages.push('...');

  pages.push(total);

  return pages;
}
