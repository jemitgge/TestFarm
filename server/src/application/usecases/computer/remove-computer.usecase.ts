import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { COMPUTER_REPOSITORY, IComputerRepository } from '../../../domain/repositories/computer.repository';

@Injectable()
export class RemoveComputerUseCase {
  constructor(
    @Inject(COMPUTER_REPOSITORY)
    private readonly computerRepository: IComputerRepository,
  ) {}

  async execute(computerId: string): Promise<void> {
    const computer = await this.computerRepository.findById(computerId);
    if (!computer) {
      throw new NotFoundException(`Computer not found: ${computerId}`);
    }

    await this.computerRepository.remove(computerId);
  }
}
