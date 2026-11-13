import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import {
  type AuthResponse,
  type LoginRequest,
  loginRequestSchema,
  type MeResponse,
  type PasswordResetConfirm,
  passwordResetConfirmSchema,
  type PasswordResetRequest,
  passwordResetRequestSchema,
  type RegisterRequest,
  registerRequestSchema,
  SESSION_COOKIE_NAME,
} from '@runmon/contracts';
import type { CookieOptions, Request, Response } from 'express';
import { SensitiveRateLimit } from '../../../common/security/security.module.js';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { ENV, type Env } from '../../../config/env.js';
import {
  type AuthenticatedSession,
  AuthService,
  type IssuedSession,
} from '../application/auth.service.js';
import { PasswordResetService } from '../application/password-reset.service.js';
import { CurrentSession, Public } from './auth.decorators.js';
import { toUserDto } from './user.mapper.js';

@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly passwordReset: PasswordResetService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Public()
  @SensitiveRateLimit()
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerRequestSchema)) body: RegisterRequest,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const issued = await this.auth.register(body, req.get('user-agent') ?? null);
    return this.respondWithSession(issued, body.transport, res);
  }

  @Public()
  @SensitiveRateLimit()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodValidationPipe(loginRequestSchema)) body: LoginRequest,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponse> {
    const issued = await this.auth.login(body, req.get('user-agent') ?? null);
    return this.respondWithSession(issued, body.transport, res);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @CurrentSession() session: AuthenticatedSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(session.sessionId);
    res.clearCookie(SESSION_COOKIE_NAME, this.cookieOptions());
  }

  @Get('me')
  me(@CurrentSession() session: AuthenticatedSession): MeResponse {
    return { user: toUserDto(session.user) };
  }

  @Public()
  @SensitiveRateLimit()
  @Post('password-reset/request')
  @HttpCode(202)
  async requestPasswordReset(
    @Body(new ZodValidationPipe(passwordResetRequestSchema)) body: PasswordResetRequest,
  ): Promise<void> {
    await this.passwordReset.request(body.email);
  }

  @Public()
  @SensitiveRateLimit()
  @Post('password-reset/confirm')
  @HttpCode(204)
  async confirmPasswordReset(
    @Body(new ZodValidationPipe(passwordResetConfirmSchema)) body: PasswordResetConfirm,
  ): Promise<void> {
    await this.passwordReset.confirm(body);
  }

  private respondWithSession(
    issued: IssuedSession,
    transport: 'cookie' | 'token',
    res: Response,
  ): AuthResponse {
    const user = toUserDto(issued.user);
    if (transport === 'token') {
      return { user, session: { token: issued.token, expiresAt: issued.expiresAt.toISOString() } };
    }
    res.cookie(SESSION_COOKIE_NAME, issued.token, {
      ...this.cookieOptions(),
      expires: issued.expiresAt,
    });
    return { user };
  }

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.env.COOKIE_SECURE,
      sameSite: 'lax',
      path: '/',
      ...(this.env.COOKIE_DOMAIN ? { domain: this.env.COOKIE_DOMAIN } : {}),
    };
  }
}
