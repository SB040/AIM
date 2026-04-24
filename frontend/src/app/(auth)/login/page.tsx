'use client';

import { useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense } from 'react';
import { ChevronRight, Shield, Truck, BarChart3, Zap } from 'lucide-react';

const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

const HERO_FEATURES = [
  { icon: Truck, text: 'End-to-end fleet installation lifecycle management' },
  { icon: BarChart3, text: 'Real-time project tracking and completion analytics' },
  { icon: Shield, text: 'Vendor management with built-in RBAC and compliance' },
  { icon: Zap, text: 'Automated billing, Coupa sync, and audit trail' },
];

const DEMO_PERSONAS = [
  {
    key: 'internal' as const,
    label: 'Project Manager',
    sublabel: 'Sarah Johnson',
    role: 'Operations Manager',
    route: '/dashboard',
    description: 'Manage projects, assign vendors, raise POs, track installs',
  },
  {
    key: 'admin' as const,
    label: 'System Admin',
    sublabel: 'Alex Rivera',
    role: 'Super Admin',
    route: '/dashboard',
    description: 'Full platform access — RBAC, users, settings, integrations',
  },
  {
    key: 'vendor' as const,
    label: 'Vendor Manager',
    sublabel: 'Jordan Patel',
    role: 'FleetInstalls Pro',
    route: '/vendor/projects',
    description: 'Execute tasks, manage technicians, submit billing',
  },
  {
    key: 'customer' as const,
    label: 'Customer / Fleet Owner',
    sublabel: 'Sam Chen',
    role: 'Acme Logistics',
    route: '/portal/overview',
    description: 'Track installation progress, upload vehicles, raise service requests',
  },
];

function LoginContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const error = searchParams.get('error');
  const [hoveredPersona, setHoveredPersona] = useState<string | null>(null);

  const handleLogin = () => {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
    const authorizeUrl = `${backendUrl}/api/v1/auth/okta/authorize?redirect_uri=${encodeURIComponent(
      window.location.origin + '/auth/callback',
    )}`;
    window.location.href = authorizeUrl;
  };

  const handleDemoLogin = (platform: string) => {
    const validPersonas = ['internal', 'admin', 'vendor', 'customer'];
    const routes: Record<string, string> = { internal: '/dashboard', admin: '/dashboard', vendor: '/vendor/projects', customer: '/portal/overview' };
    if (!validPersonas.includes(platform)) return;
    // Store selected persona for mock handler
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('demo_persona', platform);
    }
    router.push(routes[platform] ?? '/dashboard');
  };

  return (
    <div className="min-h-screen flex">
      {/* ─── Left Panel: Login Form ─── */}
      <div className="flex-1 flex flex-col justify-between px-6 py-8 lg:px-16 lg:py-12 bg-bg-primary">
        {/* Logo */}
        <div>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center">
              <svg width="20" height="14" viewBox="-1 3.5 26.5 18" fill="none">
                <path d="M14.6003 4.89116H10.0753L3.31154 16.3393H0V19.7259H5.28792L10.8221 10.3504V19.7192H15.2862L20.7945 10.3233V19.7192H24.5823V4.89116H20.037L14.6003 14.0866V4.89116Z" fill="black"/>
              </svg>
            </div>
            <svg width="86" height="20" viewBox="0 0 86 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M47.0964 16.3398V8.19564H50.4242V4.89571H47.0964V0H43.3087V4.89299H41.1578V8.19293H43.3101V19.7197H50.4242V16.333L47.0964 16.3398Z" fill="white"/>
              <path d="M14.6003 4.89116H10.0753L3.31154 16.3393H0V19.7259H5.28792L10.8221 10.3504V19.7192H15.2862L20.7945 10.3233V19.7192H24.5823V4.89116H20.037L14.6003 14.0866V4.89116Z" fill="white"/>
              <path d="M55.8138 4.89116H52.0261V19.7192H55.8138V4.89251V4.89116Z" fill="white"/>
              <path d="M55.8099 0H52.0317V3.3785H55.8099V0Z" fill="white"/>
              <path d="M33.4728 4.71886H33.4444C29.3713 4.71886 26.1003 8.10547 26.1003 12.3049C26.1003 16.5043 29.3713 19.8909 33.4444 19.8909H33.4728C37.5473 19.8909 40.7885 16.4718 40.7885 12.3049C40.7885 8.13797 37.5473 4.71886 33.4728 4.71886ZM33.4728 16.0979H33.4444C31.4369 16.0979 29.888 14.4033 29.888 12.3049C29.888 10.2066 31.4369 8.51191 33.4444 8.51191H33.4728C35.4235 8.51191 37.0049 10.235 37.0049 12.3049C37.0022 14.4005 35.4533 16.0952 33.4728 16.0952V16.0979Z" fill="white"/>
              <path d="M79.2198 16.5222C80.7422 16.5222 81.6902 15.6323 81.9482 14.8547H85.7364C85.5928 16.0915 83.9561 19.8885 79.217 19.8885C74.9385 19.8885 71.7773 16.6672 71.7773 12.2944C71.7773 8.00958 75.0238 4.70155 79.1012 4.70155C82.9782 4.70155 86 8.09492 86 12.2375C86 12.6682 85.9715 13.072 85.9431 13.3591H75.6619C75.9178 15.1717 77.0095 16.5222 79.2198 16.5222ZM75.7784 10.6552H82.2721C81.8657 9.16515 80.8649 8.06652 79.113 8.06652C77.2772 8.06652 76.2084 9.13126 75.7826 10.6552H75.7784Z" fill="white"/>
              <path d="M68.4504 4.89543L64.8412 14.5947L61.2321 4.89543H57.1819L62.9109 19.7208H66.7229L72.4856 4.90356H68.4504C68.4504 4.90356 68.4504 4.89407 68.4504 4.89543Z" fill="white"/>
            </svg>
          </div>
        </div>

        {/* Form */}
        <div className="w-full max-w-sm mx-auto lg:mx-0">
          <h1 className="text-2xl font-semibold text-gray-100 mb-1.5">
            Log in to your account
          </h1>
          <p className="text-sm text-gray-400 mb-8">
            {DEMO_MODE
              ? 'Welcome to Motive IMP. Select a persona to explore.'
              : 'Welcome to the Installation Management Platform.'}
          </p>

          {error && (
            <div className="mb-6 p-3 rounded-input bg-error-muted border border-error/30 text-error text-sm">
              {error === 'SessionExpired'
                ? 'Your session has expired. Please sign in again.'
                : 'An error occurred during sign in. Please try again.'}
            </div>
          )}

          <div className="space-y-4">
            <button
              onClick={handleLogin}
              className="btn-primary w-full flex items-center justify-center gap-3 py-3 text-sm font-semibold"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.9984 2a10 10 0 1 0 10 10 9.995 9.995 0 0 0-10-10zm0 15.01A5.01 5.01 0 1 1 17.008 12a5.014 5.014 0 0 1-5.01 5.01z" fill="currentColor"/>
              </svg>
              Log in with Okta SSO
            </button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-bg-border" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-bg-primary px-3 text-xs text-gray-500">or</span>
              </div>
            </div>

            <button
              disabled
              className="btn-secondary w-full py-3 text-sm opacity-50 cursor-not-allowed"
            >
              Log in with email
            </button>

            <p className="text-center text-xs text-gray-500">
              Protected by enterprise SSO. Contact your admin for access.
            </p>
          </div>

          {/* Demo Accounts */}
          {DEMO_MODE && (
            <div className="mt-8 pt-6 border-t border-bg-border">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Demo Accounts</p>
              <div className="space-y-2">
                {DEMO_PERSONAS.map((persona) => (
                  <button
                    key={persona.key}
                    onClick={() => handleDemoLogin(persona.key)}
                    onMouseEnter={() => setHoveredPersona(persona.key)}
                    onMouseLeave={() => setHoveredPersona(null)}
                    className={`w-full text-left px-3.5 py-3 rounded-button border transition-all duration-200 group ${
                      persona.key === 'internal'
                        ? 'bg-motive-blue/10 border-motive-blue/40 hover:bg-motive-blue/20'
                        : 'bg-bg-card border-bg-border hover:border-gray-500 hover:bg-bg-elevated'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-gray-100">{persona.label}</span>
                          {persona.key === 'internal' && (
                            <span className="text-[10px] font-medium uppercase tracking-wider bg-motive-blue/30 text-motive-cyan px-1.5 py-0.5 rounded">
                              Recommended
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {persona.sublabel} &middot; {persona.role}
                        </p>
                        {hoveredPersona === persona.key && (
                          <p className="text-xs text-gray-500 mt-1 animate-fade-in">
                            {persona.description}
                          </p>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-gray-300 transition-colors flex-shrink-0 ml-3" />
                    </div>
                  </button>
                ))}
                <p className="text-xs text-gray-600 text-center pt-2">
                  Demo mode &mdash; seed data, no backend required
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between text-xs text-gray-600">
          <span>&copy; {new Date().getFullYear()} Motive Technologies Inc.</span>
          <span>Need help? Contact support</span>
        </div>
      </div>

      {/* ─── Right Panel: Hero ─── */}
      <div className="hidden lg:flex lg:w-[480px] xl:w-[540px] flex-col justify-center relative overflow-hidden">
        {/* Background gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-motive-navy via-motive-blue/80 to-motive-cyan/30" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_70%,rgba(0,180,255,0.15),transparent_60%)]" />
        {/* Subtle grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.1) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative z-10 px-12 xl:px-16">
          <h2 className="text-2xl font-bold text-white mb-3 leading-snug">
            Installation Management Platform
          </h2>
          <p className="text-sm text-blue-100/80 mb-10 leading-relaxed max-w-sm">
            Build safer, more productive, and more profitable operations with end-to-end fleet device management.
          </p>

          <div className="space-y-5">
            {HERO_FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.text} className="flex items-start gap-3.5">
                  <div className="w-8 h-8 rounded-lg bg-white/10 backdrop-blur-sm flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Icon className="w-4 h-4 text-motive-cyan" />
                  </div>
                  <span className="text-sm text-blue-50/90 leading-relaxed">{feature.text}</span>
                </div>
              );
            })}
          </div>

          {/* Stats row */}
          <div className="flex items-center gap-8 mt-12 pt-8 border-t border-white/10">
            <div>
              <div className="text-2xl font-bold text-white">540+</div>
              <div className="text-xs text-blue-200/60">Vehicles managed</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-white">62%</div>
              <div className="text-xs text-blue-200/60">Completion rate</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-white">5</div>
              <div className="text-xs text-blue-200/60">Active vendors</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}
