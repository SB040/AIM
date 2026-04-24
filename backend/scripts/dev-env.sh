#!/usr/bin/env bash
# =============================================================================
# Development bootstrap — SAFE TO COMMIT. Contains no real secrets.
#
# Purpose: give a new developer a one-command way to run the backend locally
# in DEMO_MODE without installing a secrets CLI (1Password / Doppler / etc).
#
# What it does:
#   - Exports ephemeral JWT_* secrets (regenerated on every source).
#   - Exports local DB + CORS defaults.
#   - Leaves Okta/S3/Coupa/Salesforce vars blank — those integrations are
#     stubbed in DEMO_MODE, and the boot-time secrets-guard will only WARN
#     (not fail) for those when NODE_ENV=development.
#
# Usage:
#   source ./scripts/dev-env.sh
#   npm run start:dev
#
#   ...or use the npm shortcut that does both:
#   npm run start:dev:demo
#
# DO NOT use this in staging or production — secrets must come from a real
# secrets manager there. See ../../SECRETS.md.
# =============================================================================

set -u

# Refuse to run in non-development environments so a real secret manager
# is always used in staging/prod.
case "${NODE_ENV:-development}" in
  development|test)
    export NODE_ENV="${NODE_ENV:-development}"
    ;;
  *)
    echo "refusing to source dev-env.sh with NODE_ENV=$NODE_ENV" >&2
    echo "use a real secrets manager in staging/production." >&2
    return 1 2>/dev/null || exit 1
    ;;
esac

# ── Core app ────────────────────────────────────────────────────────────────
export PORT="${PORT:-5001}"
export CORS_ORIGIN="${CORS_ORIGIN:-http://localhost:3000}"

# ── Database ────────────────────────────────────────────────────────────────
# Override via your shell if your local Postgres is different.
export DATABASE_URL="${DATABASE_URL:-postgresql://motive:motive@localhost:5432/motive_platform}"
export DATABASE_POOL_MIN="${DATABASE_POOL_MIN:-2}"
export DATABASE_POOL_MAX="${DATABASE_POOL_MAX:-10}"

# ── Ephemeral JWT secrets ───────────────────────────────────────────────────
# Regenerated on every source. Cookies/tokens invalidate across restarts.
if [ -z "${JWT_ACCESS_SECRET:-}" ]; then
  export JWT_ACCESS_SECRET="$(node -e 'console.log(require("crypto").randomBytes(48).toString("base64"))')"
fi
if [ -z "${JWT_REFRESH_SECRET:-}" ]; then
  export JWT_REFRESH_SECRET="$(node -e 'console.log(require("crypto").randomBytes(48).toString("base64"))')"
fi
export JWT_ACCESS_EXPIRES_IN="${JWT_ACCESS_EXPIRES_IN:-15m}"
export JWT_REFRESH_EXPIRES_IN="${JWT_REFRESH_EXPIRES_IN:-7d}"

# ── Integration placeholders (DEMO_MODE uses stubs) ─────────────────────────
# These pass the Joi schema (non-empty strings) without holding anything real.
# Replace via shell export or a real secrets manager before enabling the
# corresponding integration.
export OKTA_DOMAIN="${OKTA_DOMAIN:-dev.okta.local}"
export OKTA_CLIENT_ID="${OKTA_CLIENT_ID:-dev-okta-client-id-not-real}"
export OKTA_CLIENT_SECRET="${OKTA_CLIENT_SECRET:-dev-okta-client-secret-not-real}"
export OKTA_CALLBACK_URL="${OKTA_CALLBACK_URL:-http://localhost:5001/api/v1/auth/okta/callback}"

export S3_BUCKET="${S3_BUCKET:-motive-dev-local}"
export S3_REGION="${S3_REGION:-us-east-1}"
export S3_ACCESS_KEY_ID="${S3_ACCESS_KEY_ID:-dev-s3-access-key-not-real}"
export S3_SECRET_ACCESS_KEY="${S3_SECRET_ACCESS_KEY:-dev-s3-secret-key-not-real}"

export COUPA_API_URL="${COUPA_API_URL:-https://dev.coupa.local/api}"
export COUPA_API_KEY="${COUPA_API_KEY:-dev-coupa-key-not-real}"

export SALESFORCE_CLIENT_ID="${SALESFORCE_CLIENT_ID:-dev-sf-client-id-not-real}"
export SALESFORCE_CLIENT_SECRET="${SALESFORCE_CLIENT_SECRET:-dev-sf-client-secret-not-real}"
export SALESFORCE_LOGIN_URL="${SALESFORCE_LOGIN_URL:-https://login.salesforce.com}"
export SALESFORCE_WEBHOOK_SECRET="${SALESFORCE_WEBHOOK_SECRET:-dev-sf-webhook-hmac-not-real}"

echo "dev-env loaded (ephemeral JWT secrets generated for this session)"
