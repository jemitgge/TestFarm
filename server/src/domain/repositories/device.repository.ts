import { Device } from '../entities/device.entity';

export const DEVICE_REPOSITORY = Symbol('DEVICE_REPOSITORY');

export interface IDeviceRepository {
  findById(id: string): Promise<Device | null>;
  findByComputerId(computerId: string): Promise<Device[]>;
  findByComputerIdAndSerial(computerId: string, serial: string): Promise<Device | null>;
  findAll(): Promise<Device[]>;
  save(device: Device): Promise<Device>;
  saveMany(devices: Device[]): Promise<Device[]>;
  update(device: Device): Promise<Device>;
  remove(id: string): Promise<void>;
  removeByComputerIdAndSerials(computerId: string, serials: string[]): Promise<void>;
  markAllOffline(): Promise<void>;
  markOfflineByComputerId(computerId: string): Promise<void>;
  findByIdWithComputer(id: string): Promise<{ device: Device; computerName?: string } | null>;
}
