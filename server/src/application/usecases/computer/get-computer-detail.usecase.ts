import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Computer } from '../../../domain/entities/computer.entity';
import { Device } from '../../../domain/entities/device.entity';
import { COMPUTER_REPOSITORY, IComputerRepository } from '../../../domain/repositories/computer.repository';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../../domain/repositories/device.repository';

export interface ComputerDetail {
  computer: Computer;
  devices: Device[];
}

@Injectable()
export class GetComputerDetailUseCase {
  constructor(
    @Inject(COMPUTER_REPOSITORY)
    private readonly computerRepository: IComputerRepository,
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
  ) {}

  async execute(computerId: string): Promise<ComputerDetail> {
    const computer = await this.computerRepository.findById(computerId);
    if (!computer) {
      throw new NotFoundException(`Computer not found: ${computerId}`);
    }

    const devices = await this.deviceRepository.findByComputerId(computerId);

    return { computer, devices };
  }
}
