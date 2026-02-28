import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComputerModule } from './modules/computer/computer.module';
import { DeviceModule } from './modules/device/device.module';
import { AuthModule } from './modules/auth/auth.module';
import { SessionModule } from './modules/session/session.module';
import { WebsocketModule } from './modules/websocket/websocket.module';
import { VersionController } from './presentation/controllers/version.controller';

@Module({
  imports: [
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
    ComputerModule,
    DeviceModule,
    AuthModule,
    SessionModule,
    WebsocketModule,
  ],
  controllers: [VersionController],
})
export class AppModule {}
