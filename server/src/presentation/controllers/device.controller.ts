import { Controller, Get, Post, Patch, Param, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UserRole } from '@testfarm/shared';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { CurrentUser } from '../decorators/current-user.decorator';
import { ListDevicesUseCase } from '../../application/usecases/device/list-devices.usecase';
import { GetDeviceDetailUseCase } from '../../application/usecases/device/get-device-detail.usecase';
import { UpdateDeviceMetadataUseCase } from '../../application/usecases/device/update-device-metadata.usecase';
import { ConnectDeviceUseCase } from '../../application/usecases/device/connect-device.usecase';
import { DisconnectDeviceUseCase } from '../../application/usecases/device/disconnect-device.usecase';
import { ReserveDeviceUseCase } from '../../application/usecases/device/reserve-device.usecase';
import { CancelReservationUseCase } from '../../application/usecases/device/cancel-reservation.usecase';
import { NotificationGateway } from '../../infrastructure/websocket/notification.gateway';
import { User } from '../../domain/entities/user.entity';

@ApiTags('devices')
@ApiBearerAuth()
@Controller('devices')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DeviceController {
  constructor(
    private readonly listDevices: ListDevicesUseCase,
    private readonly getDeviceDetail: GetDeviceDetailUseCase,
    private readonly updateDeviceMetadata: UpdateDeviceMetadataUseCase,
    private readonly connectDevice: ConnectDeviceUseCase,
    private readonly disconnectDevice: DisconnectDeviceUseCase,
    private readonly reserveDevice: ReserveDeviceUseCase,
    private readonly cancelReservation: CancelReservationUseCase,
    private readonly notificationGateway: NotificationGateway,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all devices' })
  async list() {
    const devices = await this.listDevices.execute();
    return { data: devices };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get device detail with usage history' })
  async detail(@Param('id') id: string) {
    const result = await this.getDeviceDetail.execute(id);
    return { data: result };
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.TESTER)
  @ApiOperation({ summary: 'Update device metadata (nickname, team, notes)' })
  async updateMeta(
    @Param('id') id: string,
    @Body() body: { nickname?: string; team?: string; notes?: string },
  ) {
    const device = await this.updateDeviceMetadata.execute(id, body);
    return { data: device };
  }

  @Post(':id/connect')
  @Roles(UserRole.ADMIN, UserRole.TESTER)
  @ApiOperation({ summary: 'Connect to a device for remote control' })
  async connect(@Param('id') id: string, @CurrentUser() user: User) {
    const session = await this.connectDevice.execute(id, user);
    return { data: session };
  }

  @Post('sessions/:sessionId/disconnect')
  @Roles(UserRole.ADMIN, UserRole.TESTER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Disconnect from a device' })
  async disconnect(@Param('sessionId') sessionId: string) {
    const result = await this.disconnectDevice.execute(sessionId);
    if (result) {
      for (const userId of result.notifiedUserIds) {
        this.notificationGateway.notifyDeviceAvailable(userId, {
          deviceId: result.deviceId,
          deviceName: result.deviceName,
        });
      }
    }
  }

  @Post(':id/reserve')
  @Roles(UserRole.ADMIN, UserRole.TESTER)
  @ApiOperation({ summary: 'Reserve a device (waitlist) — get notified when available' })
  async reserve(@Param('id') id: string, @CurrentUser() user: User) {
    const reservation = await this.reserveDevice.execute(id, user);
    return { data: reservation };
  }

  @Post('reservations/:reservationId/cancel')
  @Roles(UserRole.ADMIN, UserRole.TESTER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel a device reservation' })
  async cancelReserve(
    @Param('reservationId') reservationId: string,
    @CurrentUser() user: User,
  ) {
    await this.cancelReservation.execute(reservationId, user);
  }
}
