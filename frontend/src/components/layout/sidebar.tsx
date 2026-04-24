'use client';

import { memo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft, ChevronRight, LogOut } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { SessionUser } from '@/types';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  permission?: string;
  badge?: string | number;
  group?: string;
}

export type PortalTheme = 'internal' | 'vendor' | 'customer';

const THEME: Record<PortalTheme, {
  accent: string; accentBg: string; activeBg: string; dotColor: string;
}> = {
  internal: {
    accent:   'text-[#3B82F6]',
    accentBg: 'bg-[#3B82F6]/10',
    activeBg: 'bg-[#3B82F6]/8',
    dotColor: '#3B82F6',
  },
  vendor: {
    accent:   'text-[#10B981]',
    accentBg: 'bg-[#10B981]/10',
    activeBg: 'bg-[#10B981]/8',
    dotColor: '#10B981',
  },
  customer: {
    accent:   'text-[#8B5CF6]',
    accentBg: 'bg-[#8B5CF6]/10',
    activeBg: 'bg-[#8B5CF6]/8',
    dotColor: '#8B5CF6',
  },
};

interface SidebarProps {
  items: NavItem[];
  brand?: string;
  theme?: PortalTheme;
  user?: SessionUser | null;
  collapsed: boolean;
  onToggle: () => void;
  onLogout: () => void;
}

export const Sidebar = memo(function Sidebar({
  items, theme = 'internal', user, collapsed, onToggle, onLogout,
}: SidebarProps) {
  const pathname = usePathname();
  const t = THEME[theme];

  const groups: Record<string, NavItem[]> = {};
  items.forEach((item) => {
    const g = item.group ?? '';
    if (!groups[g]) groups[g] = [];
    groups[g].push(item);
  });

  return (
    <aside
      className={`
        fixed left-0 top-0 z-[200] flex h-screen flex-col
        transition-[width] duration-200 ease-in-out
        ${collapsed ? 'w-[52px]' : 'w-[220px]'}
      `}
      style={{ background: 'var(--surface-panel)', borderRight: '1px solid var(--border-subtle)' }}
    >
      {/* ── Brand bar ─────────────────────────────────── */}
      <div className={`
        flex h-[48px] items-center flex-shrink-0
        ${collapsed ? 'justify-center px-0' : 'px-3.5 justify-between'}
      `}
        style={{ borderBottom: '1px solid var(--border-subtle)' }}
      >
        <div className={`flex items-center gap-2.5 min-w-0 ${collapsed ? '' : 'flex-1'}`}>
          <div className="w-[28px] h-[28px] rounded-[6px] bg-white flex items-center justify-center flex-shrink-0">
            <svg width="16" height="11" viewBox="-1 3.5 26.5 18" fill="none">
              <path
                d="M14.6003 4.89116H10.0753L3.31154 16.3393H0V19.7259H5.28792L10.8221 10.3504V19.7192H15.2862L20.7945 10.3233V19.7192H24.5823V4.89116H20.037L14.6003 14.0866V4.89116Z"
                fill="black"
              />
            </svg>
          </div>
          {!collapsed && (
            <svg width="62" height="14" viewBox="0 0 86 20" fill="none">
              <path d="M47.0964 16.3398V8.19564H50.4242V4.89571H47.0964V0H43.3087V4.89299H41.1578V8.19293H43.3101V19.7197H50.4242V16.333L47.0964 16.3398Z" fill="#F4F4F5"/>
              <path d="M14.6003 4.89116H10.0753L3.31154 16.3393H0V19.7259H5.28792L10.8221 10.3504V19.7192H15.2862L20.7945 10.3233V19.7192H24.5823V4.89116H20.037L14.6003 14.0866V4.89116Z" fill="#F4F4F5"/>
              <path d="M55.8138 4.89116H52.0261V19.7192H55.8138V4.89116Z" fill="#F4F4F5"/>
              <path d="M55.8099 0H52.0317V3.3785H55.8099V0Z" fill="#F4F4F5"/>
              <path d="M33.4728 4.71886H33.4444C29.3713 4.71886 26.1003 8.10547 26.1003 12.3049C26.1003 16.5043 29.3713 19.8909 33.4444 19.8909H33.4728C37.5473 19.8909 40.7885 16.4718 40.7885 12.3049C40.7885 8.13797 37.5473 4.71886 33.4728 4.71886ZM33.4728 16.0979H33.4444C31.4369 16.0979 29.888 14.4033 29.888 12.3049C29.888 10.2066 31.4369 8.51191 33.4444 8.51191H33.4728C35.4235 8.51191 37.0049 10.235 37.0049 12.3049C37.0022 14.4005 35.4533 16.0952 33.4728 16.0952V16.0979Z" fill="#F4F4F5"/>
              <path d="M79.2198 16.5222C80.7422 16.5222 81.6902 15.6323 81.9482 14.8547H85.7364C85.5928 16.0915 83.9561 19.8885 79.217 19.8885C74.9385 19.8885 71.7773 16.6672 71.7773 12.2944C71.7773 8.00958 75.0238 4.70155 79.1012 4.70155C82.9782 4.70155 86 8.09492 86 12.2375C86 12.6682 85.9715 13.072 85.9431 13.3591H75.6619C75.9178 15.1717 77.0095 16.5222 79.2198 16.5222ZM75.7784 10.6552H82.2721C81.8657 9.16515 80.8649 8.06652 79.113 8.06652C77.2772 8.06652 76.2084 9.13126 75.7826 10.6552H75.7784Z" fill="#F4F4F5"/>
              <path d="M68.4504 4.89543L64.8412 14.5947L61.2321 4.89543H57.1819L62.9109 19.7208H66.7229L72.4856 4.90356H68.4504Z" fill="#F4F4F5"/>
            </svg>
          )}
        </div>

        {!collapsed && (
          <button
            onClick={onToggle}
            aria-label="Collapse sidebar"
            className="btn-icon !w-5 !h-5 flex-shrink-0"
          >
            <ChevronLeft className="w-3 h-3" />
          </button>
        )}
      </div>

      {collapsed && (
        <button
          onClick={onToggle}
          aria-label="Expand sidebar"
          className="btn-icon mx-auto mt-2"
        >
          <ChevronRight className="w-3 h-3" />
        </button>
      )}

      {/* ── Nav ───────────────────────────────────────── */}
      <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
        {Object.entries(groups).map(([group, groupItems]) => (
          <div key={group}>
            {group && !collapsed && (
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] mt-4 mb-1.5 px-2.5"
                style={{ color: 'var(--ink-muted)' }}>
                {group}
              </p>
            )}
            {groupItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className={`
                    flex items-center gap-2.5 px-2.5 py-[7px] rounded-md
                    text-[13px] font-medium transition-all duration-100 relative
                    group
                    ${isActive
                      ? `${t.activeBg} ${t.accent}`
                      : 'hover:bg-[rgba(255,255,255,0.04)]'}
                    ${collapsed ? 'justify-center' : ''}
                  `}
                  style={!isActive ? { color: 'var(--ink-tertiary)' } : undefined}
                >
                  {isActive && !collapsed && (
                    <span
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-r-full"
                      style={{ background: t.dotColor }}
                    />
                  )}

                  <Icon className={`w-[16px] h-[16px] flex-shrink-0 ${isActive ? '' : 'opacity-70'}`} />

                  {!collapsed && (
                    <>
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.badge !== undefined && (
                        <span className={`
                          text-[10px] font-semibold px-1.5 py-0.5 rounded-full
                          ${isActive ? `${t.accentBg} ${t.accent}` : ''}
                        `}
                          style={!isActive ? { background: 'var(--surface-raised)', color: 'var(--ink-muted)' } : undefined}
                        >
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}

                  {collapsed && item.badge !== undefined && Number(item.badge) > 0 && (
                    <span
                      className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full"
                      style={{ background: t.dotColor }}
                    />
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* ── User + Logout ──────────────────────────────── */}
      <div className="p-2 space-y-0.5" style={{ borderTop: '1px solid var(--border-subtle)' }}>
        {user && !collapsed && (
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-md">
            <div className={`
              w-6 h-6 rounded-full flex items-center justify-center
              text-[11px] font-bold flex-shrink-0 ${t.accentBg} ${t.accent}
            `}>
              {user.name?.charAt(0)?.toUpperCase() ?? 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-medium truncate leading-tight" style={{ color: 'var(--ink-secondary)' }}>{user.name}</p>
              <p className="text-[10px] truncate leading-tight" style={{ color: 'var(--ink-muted)' }}>{user.email}</p>
            </div>
          </div>
        )}

        {user && collapsed && (
          <div className={`
            w-6 h-6 mx-auto rounded-full flex items-center justify-center
            text-[11px] font-bold ${t.accentBg} ${t.accent}
          `}>
            {user.name?.charAt(0)?.toUpperCase() ?? 'U'}
          </div>
        )}

        <button
          onClick={onLogout}
          title={collapsed ? 'Sign out' : undefined}
          className={`
            flex items-center gap-2.5 w-full px-2.5 py-[7px] rounded-md
            text-[13px] hover:text-[#EF4444] hover:bg-[rgba(239,68,68,0.06)]
            transition-colors duration-100
            ${collapsed ? 'justify-center' : ''}
          `}
          style={{ color: 'var(--ink-muted)' }}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </aside>
  );
});
