import * as Joi from 'joi';

/**
 * Joi validation schema for all environment variables.
 * The application will throw on startup if any required variable
 * is missing or fails type/format validation.
 */
export const configValidationSchema = Joi.object({
  // ── Application ──────────────────────────────────────────────────────────
  NODE_ENV: Joi.string()
    .valid('development', 'staging', 'production', 'test')
    .default('development'),
  PORT: Joi.number().integer().min(1024).max(65535).default(5000),

  // ── Database ─────────────────────────────────────────────────────────────
  DATABASE_URL: Joi.string().uri({ scheme: ['postgresql', 'postgres'] }).required(),
  DATABASE_POOL_MIN: Joi.number().integer().min(1).default(2),
  DATABASE_POOL_MAX: Joi.number().integer().min(2).max(50).default(10),

  // ── JWT ──────────────────────────────────────────────────────────────────
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),

  // ── Okta OIDC ────────────────────────────────────────────────────────────
  OKTA_DOMAIN: Joi.string().hostname().required(),
  OKTA_CLIENT_ID: Joi.string().required(),
  OKTA_CLIENT_SECRET: Joi.string().required(),
  OKTA_CALLBACK_URL: Joi.string().uri().required(),

  // ── CORS ─────────────────────────────────────────────────────────────────
  CORS_ORIGIN: Joi.string().default('http://localhost:3000'),

  // ── S3 File Storage ───────────────────────────────────────────────────────
  S3_BUCKET: Joi.string().required(),
  S3_REGION: Joi.string().required(),
  S3_ACCESS_KEY_ID: Joi.string().required(),
  S3_SECRET_ACCESS_KEY: Joi.string().required(),

  // ── Coupa ────────────────────────────────────────────────────────────────
  COUPA_API_URL: Joi.string().uri().required(),
  COUPA_API_KEY: Joi.string().required(),

  // ── Salesforce ───────────────────────────────────────────────────────────
  SALESFORCE_CLIENT_ID: Joi.string().required(),
  SALESFORCE_CLIENT_SECRET: Joi.string().required(),
  SALESFORCE_LOGIN_URL: Joi.string()
    .uri()
    .default('https://login.salesforce.com'),
  SALESFORCE_WEBHOOK_SECRET: Joi.string().required(),
}).options({ allowUnknown: true, abortEarly: false });
