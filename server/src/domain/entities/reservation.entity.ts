import { ReservationStatus } from '@testfarm/shared';

export class Reservation {
  readonly id: string;
  userId: string;
  deviceId: string;
  status: ReservationStatus;
  readonly createdAt: Date;
  notifiedAt?: Date;

  constructor(props: {
    id: string;
    userId: string;
    deviceId: string;
    status?: ReservationStatus;
    createdAt?: Date;
    notifiedAt?: Date;
  }) {
    this.id = props.id;
    this.userId = props.userId;
    this.deviceId = props.deviceId;
    this.status = props.status ?? ReservationStatus.WAITING;
    this.createdAt = props.createdAt ?? new Date();
    this.notifiedAt = props.notifiedAt;
  }

  notify(): void {
    this.status = ReservationStatus.NOTIFIED;
    this.notifiedAt = new Date();
  }

  cancel(): void {
    this.status = ReservationStatus.CANCELLED;
  }

  isWaiting(): boolean {
    return this.status === ReservationStatus.WAITING;
  }
}
