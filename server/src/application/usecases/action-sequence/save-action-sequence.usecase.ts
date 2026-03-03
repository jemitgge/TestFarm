import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { RecordedAction } from '@testfarm/shared';
import { ActionSequence } from '../../../domain/entities/action-sequence.entity';
import {
  ACTION_SEQUENCE_REPOSITORY,
  IActionSequenceRepository,
} from '../../../domain/repositories/action-sequence.repository';
import {
  DEVICE_REPOSITORY,
  IDeviceRepository,
} from '../../../domain/repositories/device.repository';

@Injectable()
export class SaveActionSequenceUseCase {
  constructor(
    @Inject(ACTION_SEQUENCE_REPOSITORY)
    private readonly repo: IActionSequenceRepository,
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepo: IDeviceRepository,
  ) {}

  async execute(data: {
    name: string;
    deviceId: string;
    userId: string;
    actions: RecordedAction[];
    duration: number;
  }): Promise<ActionSequence> {
    const device = await this.deviceRepo.findById(data.deviceId);
    if (!device) {
      throw new NotFoundException('Device not found');
    }

    const actionSequence = new ActionSequence({
      id: uuidv4(),
      name: data.name,
      deviceSerial: device.serial,
      screenResolution: device.screenResolution,
      userId: data.userId,
      actions: data.actions,
      duration: data.duration,
      actionCount: data.actions.length,
    });

    return this.repo.save(actionSequence);
  }
}
