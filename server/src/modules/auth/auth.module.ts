import { Module, Provider, Logger } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserOrmEntity } from '../../infrastructure/database/typeorm-entities/user.orm-entity';
import { TypeormUserRepository } from '../../infrastructure/database/repositories/typeorm-user.repository';
import { USER_REPOSITORY } from '../../domain/repositories/user.repository';
import { JwtStrategy } from '../../infrastructure/auth/strategies/jwt.strategy';
import { GoogleStrategy } from '../../infrastructure/auth/strategies/google.strategy';
import { MicrosoftStrategy } from '../../infrastructure/auth/strategies/microsoft.strategy';
import { OAuthLoginUseCase } from '../../application/usecases/auth/oauth-login.usecase';
import { ManageUserUseCase } from '../../application/usecases/auth/manage-user.usecase';
import { AuthController } from '../../presentation/controllers/auth.controller';
import { UserController } from '../../presentation/controllers/user.controller';

const logger = new Logger('AuthModule');

// Only register OAuth strategies when credentials are configured
const oauthProviders: Provider[] = [];

if (process.env.GOOGLE_CLIENT_ID) {
  oauthProviders.push(GoogleStrategy);
} else {
  logger.warn('GOOGLE_CLIENT_ID not set — Google OAuth disabled');
}

if (process.env.MS_CLIENT_ID) {
  oauthProviders.push(MicrosoftStrategy);
} else {
  logger.warn('MS_CLIENT_ID not set — Microsoft OAuth disabled');
}

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get('JWT_SECRET'),
        signOptions: { expiresIn: configService.get('JWT_EXPIRES_IN', '7d') },
      }),
    }),
    TypeOrmModule.forFeature([UserOrmEntity]),
  ],
  controllers: [AuthController, UserController],
  providers: [
    { provide: USER_REPOSITORY, useClass: TypeormUserRepository },
    JwtStrategy,
    ...oauthProviders,
    OAuthLoginUseCase,
    ManageUserUseCase,
  ],
  exports: [JwtModule, USER_REPOSITORY],
})
export class AuthModule {}
