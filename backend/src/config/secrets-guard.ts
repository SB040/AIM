/**
 * Refuse to boot when any sensitive env var still holds a placeholder.
 *
 * Why: Joi only checks presence + type. It will happily accept
 * `CHANGE_ME_minimum_32_characters_long_access_secret` or
 * `dev-okta-client-secret-not-real` as valid strings. Those are the
 * defaults in scripts/dev-env.sh and are fine for DEMO_MODE but must
 * never reach a real environment. This guard closes that gap.
 *
 * Behaviour:
 *   - In `development` or `test`, warns (not throws) for stubbed-integration
 *     placeholders so devs can iterate locally.
 *   - In `production`/`staging`, throws on any matched placeholder.
 *   - Throws in every non-test env for the core three (JWT_*, DATABASE_URL).
 */

import { Logger } from '@nestjs/common';

const logger = new Logger('SecretsGuard');

// ── Patterns that indicate a value was never replaced ─────────────────────────
const PLACEHOLDER_PATTERNS: RegExp[] = [
  /^CHANGE_?ME/i,
  /^your[-_].*[-_](secret|key|id|password|token|client)/i,
  /^your[-_]org\.okta\.com$/i,
  /^your[-_]webhook[-_]hmac/i,
  /^placeholder/i,
  /^xxxxxxxx/i,
  /not[-_]real$/i,                          // dev-env.sh placeholders
  /^dev\.okta\.local$/i,                    // dev-env.sh Okta default
  /^dev\.coupa\.local/i,                    // dev-env.sh Coupa default
  /^op:\/\//,                               // unresolved 1Password reference
];

// Vars that MUST be set to a non-placeholder value in any env (incl. dev).
const ALWAYS_REQUIRED = [
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'DATABASE_URL',
];

// Vars only required in non-development envs.
const PROD_ONLY_REQUIRED = [
  'OKTA_DOMAIN', 'OKTA_CLIENT_ID', 'OKTA_CLIENT_SECRET', 'OKTA_CALLBACK_URL',
  'S3_BUCKET', 'S3_REGION', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY',
  'COUPA_API_URL', 'COUPA_API_KEY',
  'SALESFORCE_CLIENT_ID', 'SALESFORCE_CLIENT_SECRET', 'SALESFORCE_WEBHOOK_SECRET',
];

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return false;
  return PLACEHOLDER_PATTERNS.some((p) => p.test(value));
}

export function assertNoPlaceholderSecrets(env: NodeJS.ProcessEnv = process.env): void {
  const nodeEnv = env['NODE_ENV'] ?? 'development';
  if (nodeEnv === 'test') return;

  const isProd = nodeEnv === 'production' || nodeEnv === 'staging';

  const hardFails: string[] = [];
  const warns: string[] = [];

  for (const key of ALWAYS_REQUIRED) {
    if (!env[key] || isPlaceholder(env[key])) hardFails.push(key);
  }
  for (const key of PROD_ONLY_REQUIRED) {
    const missingOrPlaceholder = !env[key] || isPlaceholder(env[key]);
    if (missingOrPlaceholder) (isProd ? hardFails : warns).push(key);
  }

  if (warns.length > 0) {
    logger.warn(
      `Placeholder values detected for ${warns.length} env var(s) — ` +
      `integrations using these will fail at runtime: ${warns.join(', ')}`,
    );
  }

  if (hardFails.length > 0) {
    const msg =
      `Refusing to start: ${hardFails.length} required env var(s) are missing ` +
      `or still hold placeholder values: ${hardFails.join(', ')}. ` +
      `Inject real secrets via your chosen mechanism — see SECRETS.md.`;
    logger.error(msg);
    throw new Error(msg);
  }
}
