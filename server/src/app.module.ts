import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { join } from 'path';
import { ComputerModule } from './modules/computer/computer.module';
import { DeviceModule } from './modules/device/device.module';
import { AuthModule } from './modules/auth/auth.module';
import { SessionModule } from './modules/session/session.module';
import { WebsocketModule } from './modules/websocket/websocket.module';
import { ActionSequenceModule } from './modules/action-sequence/action-sequence.module';
import { VersionController } from './presentation/controllers/version.controller';
import { HealthController } from './presentation/controllers/health.controller';

@Module({
  imports: [
    // Serve client static files in production (SERVE_STATIC=true)
    ...(process.env.SERVE_STATIC === 'true'
      ? [
          ServeStaticModule.forRoot({
            rootPath: join(__dirname, '../../client/dist'),
            exclude: ['/api/(.*)', '/auth/(.*)', '/ws/(.*)'],
          }),
        ]
      : []),
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get('DB_HOST', 'localhost'),
        port: configService.get<number>('DB_PORT', 5432),
        username: configService.get('DB_USERNAME', 'testfarm'),
        password: configService.get('DB_PASSWORD', 'testfarm_dev'),
        database: configService.get('DB_DATABASE', 'testfarm'),
        entities: [__dirname + '/infrastructure/database/typeorm-entities/*.orm-entity{.ts,.js}'],
        synchronize: configService.get('DB_SYNC', 'true') === 'true',
        logging: configService.get('DB_LOGGING', 'false') === 'true',
      }),
    }),
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 100,
    }]),
    ComputerModule,
    DeviceModule,
    AuthModule,
    SessionModule,
    WebsocketModule,
    ActionSequenceModule,
  ],
  controllers: [VersionController, HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
