import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { OktaService } from './okta.service';
import { OktaCallbackDto, RefreshTokenDto } from './dto/okta-callback.dto';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { RequestUser } from './interfaces/jwt-payload.interface';
import { randomUUID } from 'crypto';

@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly oktaService: OktaService,
  ) {}

  @Public()
  @Get('okta/authorize')
  @ApiOperation({ summary: 'Get Okta authorization URL' })
  async getAuthorizationUrl(@Res() res: Response) {
    const state = randomUUID();
    const url = await this.oktaService.getAuthorizationUrl(state);
    return res.json({ authorization_url: url, state });
  }

  @Public()
  @Post('okta/callback')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange Okta authorization code for internal JWT' })
  @ApiResponse({ status: 200, description: 'Authentication successful' })
  @ApiResponse({ status: 401, description: 'Authentication failed' })
  async oktaCallback(
    @Body() dto: OktaCallbackDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ip = req.ip;
    const userAgent = req.get('user-agent');

    const { accessToken, refreshToken, user } =
      await this.authService.handleOktaCallback(
        dto.code,
        dto.state,
        ip,
        userAgent,
      );

    // Refresh token in HttpOnly cookie
    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: process.env['NODE_ENV'] === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/api/v1/auth',
    });

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 900, // 15 minutes
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        user_type: user.user_type,
      },
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue new access token' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: Partial<RefreshTokenDto>,
  ) {
    // Accept refresh token from cookie (preferred) or request body
    const refreshToken = req.cookies?.['refresh_token'] ?? body.refresh_token;

    if (!refreshToken) {
      return res.status(HttpStatus.UNAUTHORIZED).json({
        message: 'No refresh token provided',
      });
    }

    const { accessToken, refreshToken: newRefreshToken } =
      await this.authService.refreshSession(
        refreshToken,
        req.ip,
        req.get('user-agent'),
      );

    res.cookie('refresh_token', newRefreshToken, {
      httpOnly: true,
      secure: process.env['NODE_ENV'] === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/v1/auth',
    });

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: 900,
    };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Revoke refresh token and clear session' })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: Partial<RefreshTokenDto>,
  ) {
    const refreshToken = req.cookies?.['refresh_token'] ?? body.refresh_token;
    if (refreshToken) {
      await this.authService.logout(refreshToken);
    }
    res.clearCookie('refresh_token', { path: '/api/v1/auth' });
  }

  @Get('me')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get current user profile, roles, and permissions' })
  async me(@CurrentUser() user: RequestUser) {
    return this.authService.getMe(user.sub);
  }

  @Get('session')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Validate session and return token metadata' })
  async session(@CurrentUser() user: RequestUser) {
    return {
      valid: true,
      user_id: user.sub,
      tenant_id: user.tenant_id,
      platform: user.platform,
      roles: user.roles,
      expires_at: user.exp ? new Date(user.exp * 1000).toISOString() : null,
    };
  }
}
