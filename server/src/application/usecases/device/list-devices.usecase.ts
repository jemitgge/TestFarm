import { Inject, Injectable } from '@nestjs/common';
import { DeviceStatus } from '@testfarm/shared';
import { Device } from '../../../domain/entities/device.entity';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../../domain/repositories/device.repository';
import { SESSION_REPOSITORY, ISessionRepository } from '../../../domain/repositories/session.repository';
import { USER_REPOSITORY, IUserRepository } from '../../../domain/repositories/user.repository';
import { RESERVATION_REPOSITORY, IReservationRepository } from '../../../domain/repositories/reservation.repository';

export interface DeviceListItem extends Device {
  currentUser?: { id: string; name: string };
  reservationCount?: number;
}

@Injectable()
export class ListDevicesUseCase {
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

  async execute(): Promise<DeviceListItem[]> {
    const devices = await this.deviceRepository.findAll();
    const inUseDevices = devices.filter((d) => d.status === DeviceStatus.IN_USE);

    const currentUserMap = new Map<string, { id: string; name: string }>();
    const reservationCountMap = new Map<string, number>();

    for (const device of inUseDevices) {
      const session = await this.sessionRepository.findActiveByDeviceId(device.id);
      if (session) {
        const user = await this.userRepository.findById(session.userId);
        if (user) {
          currentUserMap.set(device.id, { id: user.id, name: user.name });
        }
      }
      const count = await this.reservationRepository.countWaitingByDeviceId(device.id);
      if (count > 0) {
        reservationCountMap.set(device.id, count);
      }
    }

    return devices.map((d) => {
      const item = d as DeviceListItem;
      item.currentUser = currentUserMap.get(d.id);
      item.reservationCount = reservationCountMap.get(d.id) ?? 0;
      return item;
    });
  }
}
