import { Inject, Injectable, NotFoundException, ConflictException, ForbiddenException, Logger } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { Session } from '../../../domain/entities/session.entity';
import { User } from '../../../domain/entities/user.entity';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../../domain/repositories/device.repository';
import { SESSION_REPOSITORY, ISessionRepository } from '../../../domain/repositories/session.repository';
import { DeviceStatus } from '@testfarm/shared';

@Injectable()
export class ConnectDeviceUseCase {
  private readonly logger = new Logger(ConnectDeviceUseCase.name);

  constructor(
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: ISessionRepository,
  ) {}

  async execute(deviceId: string, user: User): Promise<Session> {
    if (!user.canControlDevice()) {
      throw new ForbiddenException('You do not have permission to control devices');
    }

    const device = await this.deviceRepository.findById(deviceId);
    if (!device) {
      throw new NotFoundException(`Device not found: ${deviceId}`);
    }

    // Device must be online or in_use (stale session recovery)
    if (device.status === DeviceStatus.OFFLINE || device.status === DeviceStatus.ERROR) {
      throw new ConflictException(`Device is not available (status: ${device.status})`);
    }

    // Auto-end stale sessions: if there's an active session, end it and reclaim the device
    const existingSession = await this.sessionRepository.findActiveByDeviceId(deviceId);
    if (existingSession) {
      this.logger.warn(`Auto-ending stale session ${existingSession.id} for device ${deviceId}`);
      existingSession.end();
      await this.sessionRepository.update(existingSession);
    }

    device.markInUse();
    await this.deviceRepository.update(device);

    const session = new Session({
      id: uuidv4(),
      userId: user.id,
      deviceId: device.id,
    });

    return this.sessionRepository.save(session);
  }
}
