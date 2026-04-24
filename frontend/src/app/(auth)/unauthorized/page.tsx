import Link from 'next/link';

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-primary">
      <div className="text-center max-w-md">
        <div className="text-6xl font-bold text-gradient mb-4">403</div>
        <h1 className="text-xl font-semibold text-gray-100 mb-2">
          Access Denied
        </h1>
        <p className="text-gray-400 mb-8">
          You don&apos;t have permission to access this area. Contact your administrator if you believe this is an error.
        </p>
        <Link href="/login" className="btn-primary inline-block">
          Back to Sign In
        </Link>
      </div>
    </div>
  );
}
