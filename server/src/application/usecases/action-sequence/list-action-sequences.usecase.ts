import { Inject, Injectable } from '@nestjs/common';
import { ActionSequence } from '../../../domain/entities/action-sequence.entity';
import {
  ACTION_SEQUENCE_REPOSITORY,
  IActionSequenceRepository,
} from '../../../domain/repositories/action-sequence.repository';

@Injectable()
export class ListActionSequencesUseCase {
  constructor(
    @Inject(ACTION_SEQUENCE_REPOSITORY)
    private readonly repo: IActionSequenceRepository,
  ) {}

  async execute(filters?: {
    deviceSerial?: string;
    userId?: string;
    limit?: number;
    offset?: number;
  }): Promise<ActionSequence[]> {
    return this.repo.findAll(
      { deviceSerial: filters?.deviceSerial, userId: filters?.userId },
      filters?.limit,
      filters?.offset,
    );
  }
}
