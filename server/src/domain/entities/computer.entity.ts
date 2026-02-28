import { ComputerStatus } from '@testfarm/shared';

export class Computer {
  readonly id: string;
  name: string;
  hostname: string;
  ip: string;
  os: string;
  agentKey: string;
  status: ComputerStatus;
  lastSeenAt?: Date;
  readonly createdAt: Date;
  updatedAt: Date;

  constructor(props: {
    id: string;
    name: string;
    hostname: string;
    ip: string;
    os: string;
    agentKey: string;
    status?: ComputerStatus;
    lastSeenAt?: Date;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = props.id;
    this.name = props.name;
    this.hostname = props.hostname;
    this.ip = props.ip;
    this.os = props.os;
    this.agentKey = props.agentKey;
    this.status = props.status ?? ComputerStatus.DISCONNECTED;
    this.lastSeenAt = props.lastSeenAt;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
  }

  markConnected(): void {
    this.status = ComputerStatus.CONNECTED;
    this.lastSeenAt = new Date();
    this.updatedAt = new Date();
  }

  markDisconnected(): void {
    this.status = ComputerStatus.DISCONNECTED;
    this.updatedAt = new Date();
  }

  isConnected(): boolean {
    return this.status === ComputerStatus.CONNECTED;
  }
}
