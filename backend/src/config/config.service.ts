import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Typed wrapper around NestJS ConfigService.
 * All environment variable access goes through this service —
 * never use process.env directly in business code.
 */
@Injectable()
export class AppConfigService {
  constructor(private readonly config: ConfigService) {}

  // ── Application ──────────────────────────────────────────────────────────

  get nodeEnv(): string {
    return this.config.get<string>('NODE_ENV', 'development');
  }

  get port(): number {
    return this.config.get<number>('PORT', 5000);
  }

  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  }

  get isDevelopment(): boolean {
    return this.nodeEnv === 'development';
  }

  // ── Database ─────────────────────────────────────────────────────────────

  get database() {
    return {
      url: this.config.getOrThrow<string>('DATABASE_URL'),
      poolMin: this.config.get<number>('DATABASE_POOL_MIN', 2),
      poolMax: this.config.get<number>('DATABASE_POOL_MAX', 10),
    };
  }

  // ── JWT ──────────────────────────────────────────────────────────────────

  get jwt() {
    return {
      accessSecret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      accessExpiresIn: this.config.get<string>('JWT_ACCESS_EXPIRES_IN', '15m'),
      refreshSecret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      refreshExpiresIn: this.config.get<string>('JWT_REFRESH_EXPIRES_IN', '7d'),
    };
  }

  // ── Okta OIDC ────────────────────────────────────────────────────────────

  get okta() {
    return {
      domain: this.config.getOrThrow<string>('OKTA_DOMAIN'),
      clientId: this.config.getOrThrow<string>('OKTA_CLIENT_ID'),
      clientSecret: this.config.getOrThrow<string>('OKTA_CLIENT_SECRET'),
      callbackUrl: this.config.getOrThrow<string>('OKTA_CALLBACK_URL'),
      issuer: `https://${this.config.getOrThrow<string>('OKTA_DOMAIN')}/oauth2/default`,
      jwksUri: `https://${this.config.getOrThrow<string>('OKTA_DOMAIN')}/oauth2/default/v1/keys`,
    };
  }

  // ── CORS ─────────────────────────────────────────────────────────────────

  get cors() {
    return {
      origin: this.config.get<string>('CORS_ORIGIN', 'http://localhost:3000'),
    };
  }

  // ── S3 File Storage ───────────────────────────────────────────────────────

  get s3() {
    return {
      bucket: this.config.getOrThrow<string>('S3_BUCKET'),
      region: this.config.getOrThrow<string>('S3_REGION'),
      accessKeyId: this.config.getOrThrow<string>('S3_ACCESS_KEY_ID'),
      secretAccessKey: this.config.getOrThrow<string>('S3_SECRET_ACCESS_KEY'),
    };
  }

  // ── Coupa ────────────────────────────────────────────────────────────────

  get coupa() {
    return {
      apiUrl: this.config.getOrThrow<string>('COUPA_API_URL'),
      apiKey: this.config.getOrThrow<string>('COUPA_API_KEY'),
    };
  }

  // ── Salesforce ───────────────────────────────────────────────────────────

  get salesforce() {
    return {
      clientId: this.config.getOrThrow<string>('SALESFORCE_CLIENT_ID'),
      clientSecret: this.config.getOrThrow<string>('SALESFORCE_CLIENT_SECRET'),
      loginUrl: this.config.get<string>(
        'SALESFORCE_LOGIN_URL',
        'https://login.salesforce.com',
      ),
      webhookSecret: this.config.getOrThrow<string>('SALESFORCE_WEBHOOK_SECRET'),
    };
  }
}
