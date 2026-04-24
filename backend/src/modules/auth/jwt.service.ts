import { Injectable, Logger } from '@nestjs/common';
import { SignJWT, jwtVerify, JWTPayload } from 'jose';
import { createHash, randomUUID } from 'crypto';
import { AppConfigService } from '../../config/config.service';
import { JwtPayload } from './interfaces/jwt-payload.interface';

@Injectable()
export class JwtService {
  private readonly logger = new Logger(JwtService.name);

  constructor(private readonly config: AppConfigService) {}

  private get accessSecret(): Uint8Array {
    return new TextEncoder().encode(this.config.jwt.accessSecret);
  }

  private get refreshSecret(): Uint8Array {
    return new TextEncoder().encode(this.config.jwt.refreshSecret);
  }

  async signAccessToken(payload: JwtPayload): Promise<string> {
    return new SignJWT({ ...payload } as unknown as JWTPayload)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(this.config.jwt.accessExpiresIn)
      .setJti(randomUUID())
      .sign(this.accessSecret);
  }

  async verifyAccessToken(token: string): Promise<JwtPayload> {
    const { payload } = await jwtVerify(token, this.accessSecret, {
      algorithms: ['HS256'],
    });
    return payload as unknown as JwtPayload;
  }

  async signRefreshToken(userId: string): Promise<string> {
    return new SignJWT({ sub: userId })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(this.config.jwt.refreshExpiresIn)
      .setJti(randomUUID())
      .sign(this.refreshSecret);
  }

  async verifyRefreshToken(token: string): Promise<{ sub: string }> {
    const { payload } = await jwtVerify(token, this.refreshSecret, {
      algorithms: ['HS256'],
    });
    return { sub: payload.sub as string };
  }

  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
