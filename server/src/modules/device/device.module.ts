import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeviceOrmEntity } from '../../infrastructure/database/typeorm-entities/device.orm-entity';
import { SessionOrmEntity } from '../../infrastructure/database/typeorm-entities/session.orm-entity';
import { ReservationOrmEntity } from '../../infrastructure/database/typeorm-entities/reservation.orm-entity';
import { TypeormDeviceRepository } from '../../infrastructure/database/repositories/typeorm-device.repository';
import { TypeormSessionRepository } from '../../infrastructure/database/repositories/typeorm-session.repository';
import { TypeormReservationRepository } from '../../infrastructure/database/repositories/typeorm-reservation.repository';
import { DEVICE_REPOSITORY } from '../../domain/repositories/device.repository';
import { SESSION_REPOSITORY } from '../../domain/repositories/session.repository';
import { RESERVATION_REPOSITORY } from '../../domain/repositories/reservation.repository';
import { ListDevicesUseCase } from '../../application/usecases/device/list-devices.usecase';
import { SyncDevicesUseCase } from '../../application/usecases/device/sync-devices.usecase';
import { ConnectDeviceUseCase } from '../../application/usecases/device/connect-device.usecase';
import { DisconnectDeviceUseCase } from '../../application/usecases/device/disconnect-device.usecase';
import { GetDeviceDetailUseCase } from '../../application/usecases/device/get-device-detail.usecase';
import { UpdateDeviceMetadataUseCase } from '../../application/usecases/device/update-device-metadata.usecase';
import { ReserveDeviceUseCase } from '../../application/usecases/device/reserve-device.usecase';
import { CancelReservationUseCase } from '../../application/usecases/device/cancel-reservation.usecase';
import { NotifyWaitlistUseCase } from '../../application/usecases/device/notify-waitlist.usecase';
import { DeviceController } from '../../presentation/controllers/device.controller';
import { AuthModule } from '../auth/auth.module';
import { WebsocketModule } from '../websocket/websocket.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([DeviceOrmEntity, SessionOrmEntity, ReservationOrmEntity]),
    AuthModule,
    forwardRef(() => WebsocketModule),
  ],
  controllers: [DeviceController],
  providers: [
    { provide: DEVICE_REPOSITORY, useClass: TypeormDeviceRepository },
    { provide: SESSION_REPOSITORY, useClass: TypeormSessionRepository },
    { provide: RESERVATION_REPOSITORY, useClass: TypeormReservationRepository },
    ListDevicesUseCase,
    SyncDevicesUseCase,
    ConnectDeviceUseCase,
    DisconnectDeviceUseCase,
    GetDeviceDetailUseCase,
    UpdateDeviceMetadataUseCase,
    ReserveDeviceUseCase,
    CancelReservationUseCase,
    NotifyWaitlistUseCase,
  ],
  exports: [
    DEVICE_REPOSITORY,
    SESSION_REPOSITORY,
    RESERVATION_REPOSITORY,
    SyncDevicesUseCase,
    DisconnectDeviceUseCase,
    NotifyWaitlistUseCase,
  ],
})
export class DeviceModule {}
