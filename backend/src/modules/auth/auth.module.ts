import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OktaService } from './okta.service';
import { JwtService } from './jwt.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { PermissionsGuard } from './guards/permissions.guard';
import { TenantGuard } from './guards/tenant.guard';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    OktaService,
    JwtService,

    // Apply globally in the correct order:
    // 1. JWT validation (extract user from token)
    // 2. Tenant scope injection
    // 3. Permission check
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: TenantGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
  exports: [JwtService, OktaService, AuthService],
})
export class AuthModule {}
