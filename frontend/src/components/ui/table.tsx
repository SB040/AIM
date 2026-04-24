'use client';

import { useState, useMemo, useCallback, type ReactNode } from 'react';
import { ChevronUp, ChevronDown, ChevronsUpDown, Search } from 'lucide-react';

// ─── Types ──────────────────────────────────────────────────

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  className?: string;
  sortable?: boolean;
  sortKey?: string;
  filterValue?: (row: T) => string;
}

export interface SortState {
  key: string;
  order: 'asc' | 'desc';
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyField: keyof T;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  emptyMessage?: string;
  selectable?: boolean;
  selectedKeys?: Set<string>;
  onSelectionChange?: (keys: Set<string>) => void;
  sortState?: SortState | null;
  onSortChange?: (sort: SortState | null) => void;
  globalFilter?: boolean;
  toolbar?: (selectedKeys: Set<string>) => ReactNode;
}

// ─── Component ──────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function DataTable<T extends Record<string, any>>({
  columns,
  data,
  keyField,
  onRowClick,
  loading,
  emptyMessage = 'No data found',
  selectable = false,
  selectedKeys: controlledSelectedKeys,
  onSelectionChange,
  sortState: controlledSortState,
  onSortChange,
  globalFilter = false,
  toolbar,
}: DataTableProps<T>) {
  const [internalSortState, setInternalSortState] = useState<SortState | null>(null);
  const [internalSelectedKeys, setInternalSelectedKeys] = useState<Set<string>>(new Set());
  const [filterText, setFilterText] = useState('');

  const sortState = controlledSortState !== undefined ? controlledSortState : internalSortState;
  const selectedKeys = controlledSelectedKeys ?? internalSelectedKeys;

  const setSelectedKeys = useCallback((keys: Set<string>) => {
    if (onSelectionChange) onSelectionChange(keys);
    else setInternalSelectedKeys(keys);
  }, [onSelectionChange]);

  const setSortState = useCallback((sort: SortState | null) => {
    if (onSortChange) onSortChange(sort);
    else setInternalSortState(sort);
  }, [onSortChange]);

  const filtered = useMemo(() => {
    if (!filterText.trim()) return data;
    const q = filterText.toLowerCase();
    return data.filter((row) =>
      columns.some((col) => {
        const val = col.filterValue ? col.filterValue(row) : String(row[col.key] ?? '');
        return val.toLowerCase().includes(q);
      }),
    );
  }, [data, filterText, columns]);

  const sorted = useMemo(() => {
    if (!sortState) return filtered;
    const { key, order } = sortState;
    return [...filtered].sort((a, b) => {
      const aVal = a[key]; const bVal = b[key];
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;
      const cmp = typeof aVal === 'number' && typeof bVal === 'number'
        ? aVal - bVal
        : String(aVal).localeCompare(String(bVal));
      return order === 'asc' ? cmp : -cmp;
    });
  }, [filtered, sortState]);

  const handleSort = (col: Column<T>) => {
    if (!col.sortable) return;
    const key = col.sortKey ?? col.key;
    if (sortState?.key === key) {
      if (sortState.order === 'asc') setSortState({ key, order: 'desc' });
      else setSortState(null);
    } else {
      setSortState({ key, order: 'asc' });
    }
  };

  const allVisibleKeys = useMemo(() => new Set(sorted.map((r) => String(r[keyField]))), [sorted, keyField]);
  const allSelected = allVisibleKeys.size > 0 && [...allVisibleKeys].every((k) => selectedKeys.has(k));
  const someSelected = [...allVisibleKeys].some((k) => selectedKeys.has(k));

  const handleSelectAll = () => {
    setSelectedKeys(allSelected ? new Set() : new Set(allVisibleKeys));
  };

  const handleSelectRow = (key: string) => {
    const next = new Set(selectedKeys);
    if (next.has(key)) next.delete(key); else next.add(key);
    setSelectedKeys(next);
  };

  if (loading) {
    return (
      <div className="card p-0 overflow-hidden">
        <div className="table-wrap">
          <table className="table-root">
            <thead>
              <tr className="table-header-row">
                {columns.map((col) => (
                  <th key={col.key} className="table-th">{col.header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...Array(5)].map((_, i) => (
                <tr key={i} className="table-row-item">
                  {columns.map((col) => (
                    <td key={col.key} className="table-td">
                      <div className="skeleton h-4 rounded w-3/4" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="card p-0 overflow-hidden">
      {/* Toolbar */}
      {(globalFilter || (selectable && selectedKeys.size > 0 && toolbar)) && (
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#1F1F24] bg-[#111114]/50">
          {globalFilter && (
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#52525B]" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Search…"
                className="input-base pl-8 h-[30px] text-[12px]"
              />
            </div>
          )}
          {selectable && selectedKeys.size > 0 && toolbar && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#71717A]">{selectedKeys.size} selected</span>
              {toolbar(selectedKeys)}
            </div>
          )}
        </div>
      )}

      <div className="table-wrap">
        <table className="table-root">
          <thead>
            <tr className="table-header-row">
              {selectable && (
                <th className="table-th w-10">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(el) => { if (el) el.indeterminate = someSelected && !allSelected; }}
                    onChange={handleSelectAll}
                    className="rounded border-[#3A3A44] bg-[#1E1E23] text-[#3B82F6] focus:ring-[#3B82F6] cursor-pointer w-3.5 h-3.5"
                  />
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`table-th ${col.sortable ? 'cursor-pointer select-none hover:text-[#A1A1AA]' : ''} ${col.className ?? ''}`}
                  onClick={() => handleSort(col)}
                >
                  <div className="flex items-center gap-1.5">
                    <span>{col.header}</span>
                    {col.sortable && (
                      <SortIcon
                        active={sortState?.key === (col.sortKey ?? col.key)}
                        order={sortState?.key === (col.sortKey ?? col.key) ? sortState!.order : undefined}
                      />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (selectable ? 1 : 0)}
                  className="px-4 py-14 text-center text-[13px] text-[#52525B]"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              sorted.map((row) => {
                const rowKey = String(row[keyField]);
                const isSelected = selectedKeys.has(rowKey);
                return (
                  <tr
                    key={rowKey}
                    className={`table-row-item ${onRowClick ? 'clickable' : ''} ${isSelected ? 'selected' : ''}`}
                    onClick={() => onRowClick?.(row)}
                  >
                    {selectable && (
                      <td className="table-td w-10" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectRow(rowKey)}
                          className="rounded border-[#3A3A44] bg-[#1E1E23] text-[#3B82F6] focus:ring-[#3B82F6] cursor-pointer w-3.5 h-3.5"
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td key={col.key} className={`table-td ${col.className ?? ''}`}>
                        {col.render ? col.render(row) : (row[col.key] as ReactNode) ?? '—'}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="px-4 py-1.5" style={{ borderTop: '1px solid var(--border-subtle)', background: 'var(--surface-panel)' }}>
        <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          {sorted.length} of {data.length} row{data.length !== 1 ? 's' : ''}
          {filterText && ' (filtered)'}
        </span>
      </div>
    </div>
  );
}

function SortIcon({ active, order }: { active: boolean; order?: 'asc' | 'desc' }) {
  if (!active) return <ChevronsUpDown className="w-3 h-3 text-[#3A3A44]" />;
  if (order === 'asc') return <ChevronUp className="w-3 h-3 text-[#3B82F6]" />;
  return <ChevronDown className="w-3 h-3 text-[#3B82F6]" />;
}
