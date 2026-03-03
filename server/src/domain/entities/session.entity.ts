import { SessionStatus } from '@testfarm/shared';

export class Session {
  readonly id: string;
  userId: string;
  deviceId: string;
  startedAt: Date;
  endedAt?: Date;
  status: SessionStatus;
  inputCount: number;
  actionSummary?: string;

  constructor(props: {
    id: string;
    userId: string;
    deviceId: string;
    startedAt?: Date;
    endedAt?: Date;
    status?: SessionStatus;
    inputCount?: number;
    actionSummary?: string;
  }) {
    this.id = props.id;
    this.userId = props.userId;
    this.deviceId = props.deviceId;
    this.startedAt = props.startedAt ?? new Date();
    this.endedAt = props.endedAt;
    this.status = props.status ?? SessionStatus.ACTIVE;
    this.inputCount = props.inputCount ?? 0;
    this.actionSummary = props.actionSummary;
  }

  end(): void {
    this.status = SessionStatus.ENDED;
    this.endedAt = new Date();
  }

  isActive(): boolean {
    return this.status === SessionStatus.ACTIVE;
  }
}
