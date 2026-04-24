'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    async function handleCallback() {
      const code = searchParams.get('code');
      const state = searchParams.get('state');

      if (!code) {
        router.replace('/login?error=NoCode');
        return;
      }

      try {
        // Exchange code via backend
        const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
        const res = await fetch(`${backendUrl}/api/v1/auth/okta/callback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            code,
            state,
            redirect_uri: window.location.origin + '/auth/callback',
          }),
        });

        if (!res.ok) {
          router.replace('/login?error=AuthFailed');
          return;
        }

        const { data } = await res.json();

        // Set companion cookie for middleware (edge-readable routing metadata)
        const validTypes = ['internal', 'vendor', 'customer'];
        const userType = validTypes.includes(data.user.user_type) ? data.user.user_type : 'internal';
        const sessionMeta = btoa(JSON.stringify({ user_type: userType }));
        const isSecure = window.location.protocol === 'https:';
        document.cookie = `imp_session=${sessionMeta}; path=/; max-age=${8 * 60 * 60}; SameSite=Strict${isSecure ? '; Secure' : ''}`;

        // Route based on user type
        switch (data.user.user_type) {
          case 'vendor':
            router.replace('/vendor/projects');
            break;
          case 'customer':
            router.replace('/portal/overview');
            break;
          default:
            router.replace('/dashboard');
        }
      } catch {
        router.replace('/login?error=AuthFailed');
      }
    }

    handleCallback();
  }, [router, searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-primary">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-motive-blue border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-gray-400 text-sm">Completing sign in...</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense>
      <CallbackContent />
    </Suspense>
  );
}
