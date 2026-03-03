import { Reservation } from '../entities/reservation.entity';

export const RESERVATION_REPOSITORY = Symbol('RESERVATION_REPOSITORY');

export interface IReservationRepository {
  findById(id: string): Promise<Reservation | null>;
  findWaitingByDeviceId(deviceId: string): Promise<Reservation[]>;
  findWaitingByUserAndDevice(userId: string, deviceId: string): Promise<Reservation | null>;
  countWaitingByDeviceId(deviceId: string): Promise<number>;
  save(reservation: Reservation): Promise<Reservation>;
  update(reservation: Reservation): Promise<Reservation>;
}
