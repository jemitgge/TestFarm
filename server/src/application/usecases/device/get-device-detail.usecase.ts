import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../../domain/repositories/device.repository';
import { ISessionRepository, SESSION_REPOSITORY, SessionWithUser } from '../../../domain/repositories/session.repository';

export interface DeviceDetailResult {
  device: {
    id: string;
    computerId: string;
    serial: string;
    model?: string;
    manufacturer?: string;
    osVersion?: string;
    status: string;
    screenResolution?: string;
    batteryLevel?: number;
    nickname?: string;
    team?: string;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
  };
  computerName?: string;
  recentSessions: SessionWithUser[];
}

@Injectable()
export class GetDeviceDetailUseCase {
  constructor(
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: ISessionRepository,
  ) {}

  async execute(deviceId: string): Promise<DeviceDetailResult> {
    const result = await this.deviceRepository.findByIdWithComputer(deviceId);
    if (!result) {
      throw new NotFoundException('Device not found');
    }

    const recentSessions = await this.sessionRepository.findByDeviceId(deviceId, 20);

    return {
      device: result.device,
      computerName: result.computerName,
      recentSessions,
    };
  }
}
