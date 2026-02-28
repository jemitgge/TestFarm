import { Inject, Injectable } from '@nestjs/common';
import { Device } from '../../../domain/entities/device.entity';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../../domain/repositories/device.repository';

@Injectable()
export class ListDevicesUseCase {
  constructor(
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
  ) {}

  async execute(): Promise<Device[]> {
    return this.deviceRepository.findAll();
  }
}
