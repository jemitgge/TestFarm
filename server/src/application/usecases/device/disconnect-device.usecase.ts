import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../../domain/repositories/device.repository';
import { SESSION_REPOSITORY, ISessionRepository } from '../../../domain/repositories/session.repository';

@Injectable()
export class DisconnectDeviceUseCase {
  constructor(
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: ISessionRepository,
  ) {}

  async execute(sessionId: string): Promise<void> {
    const session = await this.sessionRepository.findById(sessionId);
    if (!session) {
      throw new NotFoundException(`Session not found: ${sessionId}`);
    }

    if (!session.isActive()) {
      return;
    }

    session.end();
    await this.sessionRepository.update(session);

    const device = await this.deviceRepository.findById(session.deviceId);
    if (device) {
      device.markOnline();
      await this.deviceRepository.update(device);
    }
  }
}
