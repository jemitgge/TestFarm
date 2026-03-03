import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  ACTION_SEQUENCE_REPOSITORY,
  IActionSequenceRepository,
} from '../../../domain/repositories/action-sequence.repository';

@Injectable()
export class DeleteActionSequenceUseCase {
  constructor(
    @Inject(ACTION_SEQUENCE_REPOSITORY)
    private readonly repo: IActionSequenceRepository,
  ) {}

  async execute(id: string): Promise<void> {
    const seq = await this.repo.findById(id);
    if (!seq) {
      throw new NotFoundException('Action sequence not found');
    }
    await this.repo.remove(id);
  }
}
