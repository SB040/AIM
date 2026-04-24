#!/usr/bin/env bash
# =============================================================================
# Frontend dev bootstrap — SAFE TO COMMIT.
# Sets the minimum env the Next.js app needs in DEMO_MODE.
# See ../../SECRETS.md for staging/production.
# =============================================================================

set -u

case "${NODE_ENV:-development}" in
  development|test) : ;;
  *)
    echo "refusing to source dev-env.sh with NODE_ENV=$NODE_ENV" >&2
    return 1 2>/dev/null || exit 1
    ;;
esac

# Client-visible (safe — bundled to browser)
export NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:5001}"
export NEXT_PUBLIC_DEMO_MODE="${NEXT_PUBLIC_DEMO_MODE:-true}"

# Server-side only (never exposed). Generated per-session when unset.
export NEXTAUTH_URL="${NEXTAUTH_URL:-http://localhost:3000}"
if [ -z "${NEXTAUTH_SECRET:-}" ]; then
  export NEXTAUTH_SECRET="$(node -e 'console.log(require("crypto").randomBytes(48).toString("base64"))')"
fi

# Okta — placeholders; only used when DEMO_MODE is false
export OKTA_DOMAIN="${OKTA_DOMAIN:-dev.okta.local}"
export OKTA_CLIENT_ID="${OKTA_CLIENT_ID:-dev-client-id}"
export OKTA_CLIENT_SECRET="${OKTA_CLIENT_SECRET:-dev-client-secret}"

echo "frontend dev-env loaded (DEMO_MODE=$NEXT_PUBLIC_DEMO_MODE)"
