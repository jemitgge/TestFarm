import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DeviceStatus } from '@testfarm/shared';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../../domain/repositories/device.repository';
import { ISessionRepository, SESSION_REPOSITORY, SessionWithUser } from '../../../domain/repositories/session.repository';
import { USER_REPOSITORY, IUserRepository } from '../../../domain/repositories/user.repository';
import { RESERVATION_REPOSITORY, IReservationRepository } from '../../../domain/repositories/reservation.repository';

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
    ramSize?: string;
    nickname?: string;
    team?: string;
    notes?: string;
    createdAt: Date;
    updatedAt: Date;
  };
  computerName?: string;
  currentUser?: { id: string; name: string };
  reservationCount: number;
  recentSessions: SessionWithUser[];
}

@Injectable()
export class GetDeviceDetailUseCase {
  constructor(
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: ISessionRepository,
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservationRepository: IReservationRepository,
  ) {}

  async execute(deviceId: string): Promise<DeviceDetailResult> {
    const result = await this.deviceRepository.findByIdWithComputer(deviceId);
    if (!result) {
      throw new NotFoundException('Device not found');
    }

    const recentSessions = await this.sessionRepository.findByDeviceId(deviceId, 20);

    let currentUser: { id: string; name: string } | undefined;
    let reservationCount = 0;

    if (result.device.status === DeviceStatus.IN_USE) {
      const session = await this.sessionRepository.findActiveByDeviceId(deviceId);
      if (session) {
        const user = await this.userRepository.findById(session.userId);
        if (user) {
          currentUser = { id: user.id, name: user.name };
        }
      }
      reservationCount = await this.reservationRepository.countWaitingByDeviceId(deviceId);
    }

    return {
      device: result.device,
      computerName: result.computerName,
      currentUser,
      reservationCount,
      recentSessions,
    };
  }
}
