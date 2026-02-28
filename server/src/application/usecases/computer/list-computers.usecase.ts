import { Inject, Injectable } from '@nestjs/common';
import { Computer } from '../../../domain/entities/computer.entity';
import { COMPUTER_REPOSITORY, IComputerRepository } from '../../../domain/repositories/computer.repository';

@Injectable()
export class ListComputersUseCase {
  constructor(
    @Inject(COMPUTER_REPOSITORY)
    private readonly computerRepository: IComputerRepository,
  ) {}

  async execute(): Promise<Computer[]> {
    return this.computerRepository.findAll();
  }
}
