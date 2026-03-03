import { Inject, Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { DeviceInfo, DeviceStatus } from '@testfarm/shared';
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
        existing.ramSize = reported.ramSize;
        // Preserve IN_USE when agent reports ONLINE (agent doesn't know app-level session state)
        // If agent reports OFFLINE/ERROR, hardware is gone — override any app state
        if (!(existing.status === DeviceStatus.IN_USE && reported.status === DeviceStatus.ONLINE)) {
          existing.status = reported.status;
        }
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
            ramSize: reported.ramSize,
          }),
        );
      }
    }

    // Mark devices no longer reported as OFFLINE (instead of deleting, to preserve FK integrity)
    const removedDevices = existingDevices.filter((d) => !reportedSerials.has(d.serial));
    for (const d of removedDevices) {
      d.markOffline();
      devicesToSave.push(d);
    }

    return this.deviceRepository.saveMany(devicesToSave);
  }
}
