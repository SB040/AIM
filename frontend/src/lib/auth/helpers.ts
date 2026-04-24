import type { Platform, SessionUser } from '@/types';

/** Map user_type to the platform they should access */
export function getUserPlatform(user: SessionUser): Platform {
  switch (user.user_type) {
    case 'vendor':
      return 'vendor';
    case 'customer':
      return 'customer';
    default:
      return 'internal';
  }
}

/** Get the default landing route for a user */
export function getDefaultRoute(user: SessionUser): string {
  switch (user.user_type) {
    case 'vendor':
      return '/vendor/projects';
    case 'customer':
      return '/portal/overview';
    default:
      return '/dashboard';
  }
}

/** Check if user has a specific permission */
export function hasPermission(user: SessionUser, permission: string): boolean {
  return user.permissions.includes(permission);
}

/** Check if user has ALL specified permissions */
export function hasAllPermissions(user: SessionUser, permissions: string[]): boolean {
  return permissions.every((p) => user.permissions.includes(p));
}

/** Check if user has ANY of the specified permissions */
export function hasAnyPermission(user: SessionUser, permissions: string[]): boolean {
  return permissions.some((p) => user.permissions.includes(p));
}

/** Check if user has a specific role */
export function hasRole(user: SessionUser, role: string): boolean {
  return user.roles.includes(role);
}

/** Route-to-platform mapping for middleware */
export function platformForRoute(pathname: string): Platform | null {
  if (pathname.startsWith('/dashboard') || pathname.startsWith('/admin')) return 'internal';
  if (pathname.startsWith('/vendor')) return 'vendor';
  if (pathname.startsWith('/portal')) return 'customer';
  return null;
}

/** Format cents to dollar display */
export function formatCents(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
}
