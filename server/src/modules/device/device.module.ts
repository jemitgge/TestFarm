import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeviceOrmEntity } from '../../infrastructure/database/typeorm-entities/device.orm-entity';
import { SessionOrmEntity } from '../../infrastructure/database/typeorm-entities/session.orm-entity';
import { TypeormDeviceRepository } from '../../infrastructure/database/repositories/typeorm-device.repository';
import { TypeormSessionRepository } from '../../infrastructure/database/repositories/typeorm-session.repository';
import { DEVICE_REPOSITORY } from '../../domain/repositories/device.repository';
import { SESSION_REPOSITORY } from '../../domain/repositories/session.repository';
import { ListDevicesUseCase } from '../../application/usecases/device/list-devices.usecase';
import { SyncDevicesUseCase } from '../../application/usecases/device/sync-devices.usecase';
import { ConnectDeviceUseCase } from '../../application/usecases/device/connect-device.usecase';
import { DisconnectDeviceUseCase } from '../../application/usecases/device/disconnect-device.usecase';
import { GetDeviceDetailUseCase } from '../../application/usecases/device/get-device-detail.usecase';
import { UpdateDeviceMetadataUseCase } from '../../application/usecases/device/update-device-metadata.usecase';
import { DeviceController } from '../../presentation/controllers/device.controller';

@Module({
  imports: [TypeOrmModule.forFeature([DeviceOrmEntity, SessionOrmEntity])],
  controllers: [DeviceController],
  providers: [
    { provide: DEVICE_REPOSITORY, useClass: TypeormDeviceRepository },
    { provide: SESSION_REPOSITORY, useClass: TypeormSessionRepository },
    ListDevicesUseCase,
    SyncDevicesUseCase,
    ConnectDeviceUseCase,
    DisconnectDeviceUseCase,
    GetDeviceDetailUseCase,
    UpdateDeviceMetadataUseCase,
  ],
  exports: [DEVICE_REPOSITORY, SESSION_REPOSITORY, SyncDevicesUseCase],
})
export class DeviceModule {}
