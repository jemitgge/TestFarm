import { Inject, Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { Device } from '../../../domain/entities/device.entity';
import { Session } from '../../../domain/entities/session.entity';
import { User } from '../../../domain/entities/user.entity';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../../domain/repositories/device.repository';
import { SESSION_REPOSITORY, ISessionRepository } from '../../../domain/repositories/session.repository';

@Injectable()
export class ConnectDeviceUseCase {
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

    if (!device.isAvailable()) {
      throw new ConflictException(`Device is not available (status: ${device.status})`);
    }

    const existingSession = await this.sessionRepository.findActiveByDeviceId(deviceId);
    if (existingSession) {
      throw new ConflictException('Device is already in use by another user');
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
