import { DeviceStatus } from '@testfarm/shared';

export class Device {
  readonly id: string;
  computerId: string;
  serial: string;
  model?: string;
  manufacturer?: string;
  osVersion?: string;
  status: DeviceStatus;
  screenResolution?: string;
  batteryLevel?: number;
  ramSize?: string;
  nickname?: string;
  team?: string;
  notes?: string;
  readonly createdAt: Date;
  updatedAt: Date;

  constructor(props: {
    id: string;
    computerId: string;
    serial: string;
    model?: string;
    manufacturer?: string;
    osVersion?: string;
    status?: DeviceStatus;
    screenResolution?: string;
    batteryLevel?: number;
    ramSize?: string;
    nickname?: string;
    team?: string;
    notes?: string;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = props.id;
    this.computerId = props.computerId;
    this.serial = props.serial;
    this.model = props.model;
    this.manufacturer = props.manufacturer;
    this.osVersion = props.osVersion;
    this.status = props.status ?? DeviceStatus.OFFLINE;
    this.screenResolution = props.screenResolution;
    this.batteryLevel = props.batteryLevel;
    this.ramSize = props.ramSize;
    this.nickname = props.nickname;
    this.team = props.team;
    this.notes = props.notes;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
  }

  updateMetadata(data: { nickname?: string; team?: string; notes?: string }): void {
    if (data.nickname !== undefined) this.nickname = data.nickname;
    if (data.team !== undefined) this.team = data.team;
    if (data.notes !== undefined) this.notes = data.notes;
    this.updatedAt = new Date();
  }

  markOnline(): void {
    this.status = DeviceStatus.ONLINE;
    this.updatedAt = new Date();
  }

  markOffline(): void {
    this.status = DeviceStatus.OFFLINE;
    this.updatedAt = new Date();
  }

  markInUse(): void {
    this.status = DeviceStatus.IN_USE;
    this.updatedAt = new Date();
  }

  markError(): void {
    this.status = DeviceStatus.ERROR;
    this.updatedAt = new Date();
  }

  isAvailable(): boolean {
    return this.status === DeviceStatus.ONLINE;
  }
}
