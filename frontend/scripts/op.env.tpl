# =============================================================================
# 1Password CLI template for the Next.js frontend — SAFE TO COMMIT.
# See ../../SECRETS.md.
# =============================================================================

# Client-visible (safe)
NEXT_PUBLIC_API_URL=http://localhost:5001
NEXT_PUBLIC_DEMO_MODE=false

# Server-side only
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=op://Motive-Dev/Frontend/nextauth-secret

# Okta OIDC (next-auth)
OKTA_DOMAIN=op://Motive-Dev/Okta/domain
OKTA_CLIENT_ID=op://Motive-Dev/Okta/client-id
OKTA_CLIENT_SECRET=op://Motive-Dev/Okta/client-secret
