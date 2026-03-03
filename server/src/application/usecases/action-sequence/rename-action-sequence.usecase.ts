import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ActionSequence } from '../../../domain/entities/action-sequence.entity';
import {
  ACTION_SEQUENCE_REPOSITORY,
  IActionSequenceRepository,
} from '../../../domain/repositories/action-sequence.repository';

@Injectable()
export class RenameActionSequenceUseCase {
  constructor(
    @Inject(ACTION_SEQUENCE_REPOSITORY)
    private readonly repo: IActionSequenceRepository,
  ) {}

  async execute(id: string, name: string): Promise<ActionSequence> {
    const seq = await this.repo.findById(id);
    if (!seq) {
      throw new NotFoundException('Action sequence not found');
    }
    seq.rename(name);
    return this.repo.update(seq);
  }
}
