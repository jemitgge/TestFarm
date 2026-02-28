import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-microsoft';
import { ConfigService } from '@nestjs/config';
import { AuthProvider } from '@testfarm/shared';
import { OAuthLoginUseCase } from '../../../application/usecases/auth/oauth-login.usecase';

@Injectable()
export class MicrosoftStrategy extends PassportStrategy(Strategy, 'microsoft') {
  constructor(
    configService: ConfigService,
    private readonly oauthLogin: OAuthLoginUseCase,
  ) {
    super({
      clientID: configService.get('MS_CLIENT_ID'),
      clientSecret: configService.get('MS_CLIENT_SECRET'),
      callbackURL: configService.get('MS_CALLBACK_URL'),
      scope: ['user.read'],
      tenant: 'common',
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: any,
  ) {
    const user = await this.oauthLogin.execute({
      provider: AuthProvider.MICROSOFT,
      providerId: profile.id,
      email: profile.emails?.[0]?.value || profile._json?.mail || profile._json?.userPrincipalName,
      name: profile.displayName,
      picture: profile._json?.photo || undefined,
    });

    done(null, user);
  }
}
