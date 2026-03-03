import { Controller, Get, Inject, Req, Res, UseGuards, ForbiddenException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { SkipThrottle } from '@nestjs/throttler';
import { USER_REPOSITORY, IUserRepository } from '../../domain/repositories/user.repository';
import { User } from '../../domain/entities/user.entity';
import { AuthProvider, UserRole } from '@testfarm/shared';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Inject(USER_REPOSITORY) private readonly userRepo: IUserRepository,
  ) {}

  @Get('google')
  @UseGuards(AuthGuard('google'))
  @ApiOperation({ summary: 'Initiate Google OAuth login' })
  googleLogin() {
    // Guard redirects to Google
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  @ApiOperation({ summary: 'Google OAuth callback' })
  async googleCallback(@Req() req: any, @Res() res: Response) {
    return this.handleOAuthCallback(req, res);
  }

  @Get('microsoft')
  @UseGuards(AuthGuard('microsoft'))
  @ApiOperation({ summary: 'Initiate Microsoft OAuth login' })
  microsoftLogin() {
    // Guard redirects to Microsoft
  }

  @Get('microsoft/callback')
  @UseGuards(AuthGuard('microsoft'))
  @ApiOperation({ summary: 'Microsoft OAuth callback' })
  async microsoftCallback(@Req() req: any, @Res() res: Response) {
    return this.handleOAuthCallback(req, res);
  }

  /** Dev-only: auto-login as admin without OAuth */
  @Get('dev-login')
  @SkipThrottle()
  @ApiOperation({ summary: '[DEV] Auto-login as admin' })
  async devLogin(@Req() req: Request, @Res() res: Response) {
    if (this.configService.get('NODE_ENV') !== 'development') {
      throw new ForbiddenException('Dev login is only available in development');
    }

    const email = 'admin@testfarm.dev';
    let user = await this.userRepo.findByEmail(email);

    if (!user) {
      user = new User({
        id: crypto.randomUUID(),
        email,
        name: 'Admin',
        provider: AuthProvider.GOOGLE,
        providerId: 'dev-admin',
        role: UserRole.ADMIN,
      });
      user = await this.userRepo.save(user);
    }

    const payload = { sub: user.id, email: user.email, role: user.role };
    const token = this.jwtService.sign(payload);
    const redirectUrl = this.getClientUrl(req);
    res.redirect(`${redirectUrl}/auth/callback?token=${token}`);
  }

  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Get current user info' })
  async me(@Req() req: any) {
    return { data: req.user };
  }

  private async handleOAuthCallback(req: any, res: Response) {
    const user = req.user;
    const payload = { sub: user.id, email: user.email, role: user.role };
    const token = this.jwtService.sign(payload);
    const redirectUrl = this.getClientUrl(req);
    res.redirect(`${redirectUrl}/auth/callback?token=${token}`);
  }

  /** Derive client origin from Referer/Origin header, fallback to CLIENT_URL config */
  private getClientUrl(req: Request): string {
    const referer = req.get('referer') || req.get('origin');
    if (referer) {
      try {
        const url = new URL(referer);
        return url.origin;
      } catch { /* ignore */ }
    }
    return this.configService.get('CLIENT_URL', 'http://localhost:3002');
  }
}
