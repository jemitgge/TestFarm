import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Device } from '../../../domain/entities/device.entity';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../../domain/repositories/device.repository';

@Injectable()
export class UpdateDeviceMetadataUseCase {
  constructor(
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
  ) {}

  async execute(
    deviceId: string,
    data: { nickname?: string; team?: string; notes?: string },
  ): Promise<Device> {
    const device = await this.deviceRepository.findById(deviceId);
    if (!device) {
      throw new NotFoundException('Device not found');
    }

    device.updateMetadata(data);
    return this.deviceRepository.update(device);
  }
}
