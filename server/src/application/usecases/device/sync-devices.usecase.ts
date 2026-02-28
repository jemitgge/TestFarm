import { Inject, Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { DeviceInfo } from '@testfarm/shared';
import { Device } from '../../../domain/entities/device.entity';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../../domain/repositories/device.repository';

@Injectable()
export class SyncDevicesUseCase {
  constructor(
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
  ) {}

  async execute(computerId: string, reportedDevices: DeviceInfo[]): Promise<Device[]> {
    const existingDevices = await this.deviceRepository.findByComputerId(computerId);
    const existingMap = new Map(existingDevices.map((d) => [d.serial, d]));
    const reportedSerials = new Set(reportedDevices.map((d) => d.serial));

    const devicesToSave: Device[] = [];

    // Add or update reported devices
    for (const reported of reportedDevices) {
      const existing = existingMap.get(reported.serial);
      if (existing) {
        existing.model = reported.model;
        existing.manufacturer = reported.manufacturer;
        existing.osVersion = reported.osVersion;
        existing.screenResolution = reported.screenResolution;
        existing.batteryLevel = reported.batteryLevel;
        existing.status = reported.status;
        existing.updatedAt = new Date();
        devicesToSave.push(existing);
      } else {
        devicesToSave.push(
          new Device({
            id: uuidv4(),
            computerId,
            serial: reported.serial,
            model: reported.model,
            manufacturer: reported.manufacturer,
            osVersion: reported.osVersion,
            status: reported.status,
            screenResolution: reported.screenResolution,
            batteryLevel: reported.batteryLevel,
          }),
        );
      }
    }

    // Remove devices no longer connected
    const removedSerials = existingDevices
      .filter((d) => !reportedSerials.has(d.serial))
      .map((d) => d.serial);

    if (removedSerials.length > 0) {
      await this.deviceRepository.removeByComputerIdAndSerials(computerId, removedSerials);
    }

    return this.deviceRepository.saveMany(devicesToSave);
  }
}
