import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Edge middleware enforces platform access:
 * - Internal users (/dashboard, /admin) — user_type = internal
 * - Vendor users (/vendor) — user_type = vendor
 * - Customer users (/portal) — user_type = customer
 *
 * Auth state comes from the backend JWT stored in an HttpOnly cookie.
 * Since we can't verify the JWT at the edge (no crypto), we read a
 * companion `imp_session` cookie set by the auth callback that contains
 * minimal routing metadata (user_type, platform).
 */

const PUBLIC_PATHS = ['/login', '/auth', '/api/auth', '/_next', '/favicon.ico', '/robots.txt'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Demo mode — bypass all auth, allow free navigation
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
    return NextResponse.next();
  }

  // Allow public paths
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Check for session cookie
  const sessionCookie = request.cookies.get('imp_session');

  if (!sessionCookie?.value) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Parse and validate session metadata
  let session: { user_type: string } | null = null;
  try {
    session = JSON.parse(atob(sessionCookie.value));
  } catch {
    const loginUrl = new URL('/login', request.url);
    return NextResponse.redirect(loginUrl);
  }

  const validUserTypes = ['internal', 'vendor', 'customer'];
  if (!session || !validUserTypes.includes(session.user_type)) {
    const loginUrl = new URL('/login', request.url);
    return NextResponse.redirect(loginUrl);
  }

  // Platform enforcement
  const userType = session.user_type;

  if (pathname.startsWith('/dashboard') || pathname.startsWith('/admin')) {
    if (userType !== 'internal') {
      return NextResponse.redirect(new URL('/unauthorized', request.url));
    }
  } else if (pathname.startsWith('/vendor')) {
    if (userType !== 'vendor') {
      return NextResponse.redirect(new URL('/unauthorized', request.url));
    }
  } else if (pathname.startsWith('/portal')) {
    if (userType !== 'customer') {
      return NextResponse.redirect(new URL('/unauthorized', request.url));
    }
  }

  // Add user context headers for server components
  const response = NextResponse.next();
  response.headers.set('x-user-type', userType);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
