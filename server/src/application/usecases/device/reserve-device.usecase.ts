import { Inject, Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { DeviceStatus } from '@testfarm/shared';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../../domain/repositories/device.repository';
import { RESERVATION_REPOSITORY, IReservationRepository } from '../../../domain/repositories/reservation.repository';
import { Reservation } from '../../../domain/entities/reservation.entity';
import { User } from '../../../domain/entities/user.entity';

@Injectable()
export class ReserveDeviceUseCase {
  constructor(
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservationRepository: IReservationRepository,
  ) {}

  async execute(deviceId: string, user: User): Promise<Reservation> {
    if (!user.canControlDevice()) {
      throw new ForbiddenException('You do not have permission to reserve devices');
    }

    const device = await this.deviceRepository.findById(deviceId);
    if (!device) {
      throw new NotFoundException(`Device not found: ${deviceId}`);
    }

    if (device.status !== DeviceStatus.IN_USE) {
      throw new ConflictException('Device is not currently in use — connect directly');
    }

    const existing = await this.reservationRepository.findWaitingByUserAndDevice(user.id, deviceId);
    if (existing) {
      throw new ConflictException('You already have a waiting reservation for this device');
    }

    const reservation = new Reservation({
      id: uuidv4(),
      userId: user.id,
      deviceId,
    });

    return this.reservationRepository.save(reservation);
  }
}
