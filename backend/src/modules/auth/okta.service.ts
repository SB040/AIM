import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { Issuer, Client, TokenSet, UserinfoResponse } from 'openid-client';
import { AppConfigService } from '../../config/config.service';

export interface OktaTokenClaims {
  sub: string;
  email: string;
  name: string;
  groups?: string[];
  [key: string]: unknown;
}

@Injectable()
export class OktaService {
  private readonly logger = new Logger(OktaService.name);
  private client: Client | null = null;

  constructor(private readonly config: AppConfigService) {}

  async getClient(): Promise<Client> {
    if (this.client) return this.client;

    const { domain, clientId, clientSecret, callbackUrl } = this.config.okta;

    try {
      const issuer = await Issuer.discover(
        `https://${domain}/oauth2/default`,
      );
      this.client = new issuer.Client({
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uris: [callbackUrl],
        response_types: ['code'],
      });
      this.logger.log('Okta OIDC client initialized');
      return this.client;
    } catch (err) {
      this.logger.error('Failed to initialize Okta OIDC client', (err as Error).message);
      throw err;
    }
  }

  async getAuthorizationUrl(state: string): Promise<string> {
    const client = await this.getClient();
    return client.authorizationUrl({
      scope: 'openid email profile groups',
      state,
      response_type: 'code',
    });
  }

  async exchangeCode(code: string, state?: string): Promise<OktaTokenClaims> {
    const client = await this.getClient();
    const { callbackUrl } = this.config.okta;

    let tokenSet: TokenSet;
    try {
      tokenSet = await client.callback(callbackUrl, { code, state }, { state });
    } catch (err) {
      this.logger.warn(`Okta token exchange failed: ${(err as Error).message}`);
      throw new UnauthorizedException('Okta authentication failed');
    }

    if (!tokenSet.id_token) {
      throw new UnauthorizedException('No ID token returned from Okta');
    }

    // Verify and decode the ID token (openid-client handles signature verification)
    const claims = tokenSet.claims() as OktaTokenClaims;

    if (!claims.sub || !claims.email) {
      throw new UnauthorizedException('Invalid token claims from Okta');
    }

    return claims;
  }

  async getUserInfo(accessToken: string): Promise<UserinfoResponse> {
    const client = await this.getClient();
    return client.userinfo(accessToken);
  }
}
