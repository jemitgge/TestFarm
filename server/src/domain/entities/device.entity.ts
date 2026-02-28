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
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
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
