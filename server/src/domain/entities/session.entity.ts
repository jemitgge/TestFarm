import { SessionStatus } from '@testfarm/shared';

export class Session {
  readonly id: string;
  userId: string;
  deviceId: string;
  startedAt: Date;
  endedAt?: Date;
  status: SessionStatus;

  constructor(props: {
    id: string;
    userId: string;
    deviceId: string;
    startedAt?: Date;
    endedAt?: Date;
    status?: SessionStatus;
  }) {
    this.id = props.id;
    this.userId = props.userId;
    this.deviceId = props.deviceId;
    this.startedAt = props.startedAt ?? new Date();
    this.endedAt = props.endedAt;
    this.status = props.status ?? SessionStatus.ACTIVE;
  }

  end(): void {
    this.status = SessionStatus.ENDED;
    this.endedAt = new Date();
  }

  isActive(): boolean {
    return this.status === SessionStatus.ACTIVE;
  }
}
