# =============================================================================
# 1Password CLI env-file template — SAFE TO COMMIT.
#
# Each right-hand value is an `op://vault/item/field` reference, not a secret.
# At runtime the 1Password CLI substitutes these with actual values from your
# vault and passes them as process environment variables.
#
# Usage:
#   1. Install the CLI: https://developer.1password.com/docs/cli/get-started/
#   2. Sign in once:    eval "$(op signin)"
#   3. Create a vault + items in 1Password named as below. Adjust the vault
#      name ("Motive-Dev") to whatever you use.
#   4. Run:             npm run start:dev:op
#                       npm run migrate:op
#
# Adjust vault/item/field names to match your 1Password layout. The left-hand
# side (env var name) is what the app reads; it must not change.
# =============================================================================

# ── Core app ────────────────────────────────────────────────────────────────
NODE_ENV=development
PORT=5001
CORS_ORIGIN=http://localhost:3000

# ── Database ────────────────────────────────────────────────────────────────
DATABASE_URL=op://Motive-Dev/Postgres/connection-string
DATABASE_POOL_MIN=2
DATABASE_POOL_MAX=10

# ── JWT ─────────────────────────────────────────────────────────────────────
JWT_ACCESS_SECRET=op://Motive-Dev/JWT/access-secret
JWT_REFRESH_SECRET=op://Motive-Dev/JWT/refresh-secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# ── Okta ────────────────────────────────────────────────────────────────────
OKTA_DOMAIN=op://Motive-Dev/Okta/domain
OKTA_CLIENT_ID=op://Motive-Dev/Okta/client-id
OKTA_CLIENT_SECRET=op://Motive-Dev/Okta/client-secret
OKTA_CALLBACK_URL=http://localhost:5001/api/v1/auth/okta/callback

# ── S3 ──────────────────────────────────────────────────────────────────────
S3_BUCKET=op://Motive-Dev/S3/bucket
S3_REGION=op://Motive-Dev/S3/region
S3_ACCESS_KEY_ID=op://Motive-Dev/S3/access-key-id
S3_SECRET_ACCESS_KEY=op://Motive-Dev/S3/secret-access-key

# ── Coupa ───────────────────────────────────────────────────────────────────
COUPA_API_URL=op://Motive-Dev/Coupa/api-url
COUPA_API_KEY=op://Motive-Dev/Coupa/api-key

# ── Salesforce ──────────────────────────────────────────────────────────────
SALESFORCE_CLIENT_ID=op://Motive-Dev/Salesforce/client-id
SALESFORCE_CLIENT_SECRET=op://Motive-Dev/Salesforce/client-secret
SALESFORCE_LOGIN_URL=https://login.salesforce.com
SALESFORCE_WEBHOOK_SECRET=op://Motive-Dev/Salesforce/webhook-hmac-secret
