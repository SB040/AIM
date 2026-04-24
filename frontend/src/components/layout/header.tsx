'use client';

import { memo, useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Bell, Search, ChevronDown, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import type { SessionUser } from '@/types';
import type { PortalTheme } from './sidebar';

interface HeaderProps {
  user: SessionUser | null;
  theme?: PortalTheme;
}

const PORTAL_LABEL: Record<PortalTheme, string> = {
  internal: 'Operations',
  vendor:   'Vendor Portal',
  customer: 'Customer Portal',
};

const MOCK_NOTIFICATIONS = [
  {
    id: 'n1', icon: AlertCircle, iconColor: 'text-[#EF4444]',
    title: '3 failed installations', desc: 'Acme Logistics · Needs review',
    time: '2m ago', unread: true, href: '/dashboard/tasks?status=failed',
  },
  {
    id: 'n2', icon: Clock, iconColor: 'text-[#F59E0B]',
    title: '12 tasks unassigned', desc: 'Requires vendor assignment',
    time: '18m ago', unread: true, href: '/dashboard/tasks?status=pending',
  },
  {
    id: 'n3', icon: CheckCircle2, iconColor: 'text-[#10B981]',
    title: 'PO-2025-0042 approved', desc: 'FleetInstalls Pro · $18,750',
    time: '1h ago', unread: false, href: '/dashboard/billing',
  },
];

export const Header = memo(function Header({ user, theme = 'internal' }: HeaderProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const unreadCount = MOCK_NOTIFICATIONS.filter((n) => n.unread).length;

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header
      className="sticky top-0 z-[200] h-[48px] flex items-center justify-between px-5 backdrop-blur-md"
      style={{
        background: 'rgba(9,9,11,0.85)',
        borderBottom: '1px solid var(--border-subtle)',
      }}
    >
      {/* Left */}
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em]" style={{ color: 'var(--ink-muted)' }}>
          {PORTAL_LABEL[theme]}
        </span>
      </div>

      {/* Right */}
      <div className="flex items-center gap-1">
        {/* Search */}
        <button
          className="hidden md:flex items-center gap-2 h-[28px] px-2.5 rounded-md text-[11px] transition-all duration-150"
          style={{
            color: 'var(--ink-muted)',
            background: 'var(--surface-panel)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <Search className="w-3 h-3" />
          <span>Search</span>
          <kbd className="ml-0.5 text-[9px] px-1 py-0.5 rounded" style={{ background: 'var(--surface-raised)', border: '1px solid var(--border-default)', color: 'var(--ink-muted)' }}>
            ⌘K
          </kbd>
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            aria-label="Notifications"
            className="btn-icon relative"
          >
            <Bell className="w-[15px] h-[15px]" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-[6px] h-[6px] rounded-full bg-[#EF4444]" />
            )}
          </button>

          {showNotifications && (
            <div
              className="absolute right-0 top-full mt-1.5 w-[300px] rounded-xl shadow-overlay animate-fade-up z-[300]"
              style={{ background: 'var(--surface-overlay)', border: '1px solid var(--border-default)' }}
            >
              <div className="flex items-center justify-between px-4 py-2.5" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                <span className="text-[12px] font-semibold" style={{ color: 'var(--ink-primary)' }}>Notifications</span>
                {unreadCount > 0 && (
                  <span className="badge-info">{unreadCount} new</span>
                )}
              </div>
              <div>
                {MOCK_NOTIFICATIONS.map((n) => {
                  const Icon = n.icon;
                  return (
                    <Link
                      key={n.id}
                      href={n.href}
                      onClick={() => setShowNotifications(false)}
                      className="flex items-start gap-3 px-4 py-3 transition-colors duration-80"
                      style={{ borderBottom: '1px solid var(--border-subtle)' }}
                      onMouseOver={(e) => e.currentTarget.style.background = 'var(--surface-raised)'}
                      onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
                    >
                      <Icon className={`w-[14px] h-[14px] mt-0.5 flex-shrink-0 ${n.iconColor}`} />
                      <div className="flex-1 min-w-0">
                        <p className={`text-[12px] font-medium truncate`}
                          style={{ color: n.unread ? 'var(--ink-primary)' : 'var(--ink-secondary)' }}>
                          {n.title}
                        </p>
                        <p className="text-[11px] truncate" style={{ color: 'var(--ink-tertiary)' }}>{n.desc}</p>
                      </div>
                      <span className="text-[10px] flex-shrink-0 mt-0.5" style={{ color: 'var(--ink-muted)' }}>{n.time}</span>
                    </Link>
                  );
                })}
              </div>
              <div className="px-4 py-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                <button className="text-[11px] text-[#3B82F6] hover:text-[#60A5FA] transition-colors">Mark all as read</button>
              </div>
            </div>
          )}
        </div>

        {/* Profile */}
        <button className="flex items-center gap-1.5 h-[28px] px-2 rounded-md transition-colors duration-150 ml-0.5 hover:bg-[rgba(255,255,255,0.04)]">
          <div className="w-[20px] h-[20px] rounded-full bg-[#005BE2]/20 flex items-center justify-center text-[10px] font-bold text-[#3B82F6]">
            {user?.name?.charAt(0)?.toUpperCase() ?? 'U'}
          </div>
          <span className="hidden md:block text-[12px] max-w-[100px] truncate" style={{ color: 'var(--ink-secondary)' }}>{user?.name}</span>
          <ChevronDown className="w-3 h-3" style={{ color: 'var(--ink-muted)' }} />
        </button>
      </div>
    </header>
  );
});
