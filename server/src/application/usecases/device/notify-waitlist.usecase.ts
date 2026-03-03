import { Inject, Injectable } from '@nestjs/common';
import { RESERVATION_REPOSITORY, IReservationRepository } from '../../../domain/repositories/reservation.repository';
import { Reservation } from '../../../domain/entities/reservation.entity';

@Injectable()
export class NotifyWaitlistUseCase {
  constructor(
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservationRepository: IReservationRepository,
  ) {}

  /** Notify all waiting reservations for a device. Returns notified reservations. */
  async execute(deviceId: string): Promise<Reservation[]> {
    const waitingReservations = await this.reservationRepository.findWaitingByDeviceId(deviceId);

    for (const reservation of waitingReservations) {
      reservation.notify();
      await this.reservationRepository.update(reservation);
    }

    return waitingReservations;
  }
}
