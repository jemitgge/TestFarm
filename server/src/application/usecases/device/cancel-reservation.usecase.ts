import { Inject, Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { RESERVATION_REPOSITORY, IReservationRepository } from '../../../domain/repositories/reservation.repository';
import { User } from '../../../domain/entities/user.entity';

@Injectable()
export class CancelReservationUseCase {
  constructor(
    @Inject(RESERVATION_REPOSITORY)
    private readonly reservationRepository: IReservationRepository,
  ) {}

  async execute(reservationId: string, user: User): Promise<void> {
    const reservation = await this.reservationRepository.findById(reservationId);
    if (!reservation) {
      throw new NotFoundException(`Reservation not found: ${reservationId}`);
    }

    if (reservation.userId !== user.id && !user.isAdmin()) {
      throw new ForbiddenException('You can only cancel your own reservations');
    }

    if (!reservation.isWaiting()) {
      return; // Already cancelled or notified
    }

    reservation.cancel();
    await this.reservationRepository.update(reservation);
  }
}
