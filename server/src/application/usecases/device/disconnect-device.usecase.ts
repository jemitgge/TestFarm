import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../../domain/repositories/device.repository';
import { SESSION_REPOSITORY, ISessionRepository } from '../../../domain/repositories/session.repository';
import { NotifyWaitlistUseCase } from './notify-waitlist.usecase';

export interface DisconnectResult {
  notifiedUserIds: string[];
  deviceId: string;
  deviceName: string;
}

@Injectable()
export class DisconnectDeviceUseCase {
  constructor(
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: ISessionRepository,
    private readonly notifyWaitlist: NotifyWaitlistUseCase,
  ) {}

  async execute(sessionId: string): Promise<DisconnectResult | null> {
    const session = await this.sessionRepository.findById(sessionId);
    if (!session) {
      throw new NotFoundException(`Session not found: ${sessionId}`);
    }

    if (!session.isActive()) {
      return null;
    }

    session.end();
    await this.sessionRepository.update(session);

    const device = await this.deviceRepository.findById(session.deviceId);
    if (device) {
      device.markOnline();
      await this.deviceRepository.update(device);

      // Notify waiting reservations
      const notified = await this.notifyWaitlist.execute(device.id);
      if (notified.length > 0) {
        return {
          notifiedUserIds: notified.map((r) => r.userId),
          deviceId: device.id,
          deviceName: device.nickname || device.model || device.serial,
        };
      }
    }

    return null;
  }
}
