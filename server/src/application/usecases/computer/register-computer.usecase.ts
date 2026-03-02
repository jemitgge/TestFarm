import { Inject, Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { randomBytes } from 'crypto';
import { Computer } from '../../../domain/entities/computer.entity';
import { COMPUTER_REPOSITORY, IComputerRepository } from '../../../domain/repositories/computer.repository';

export interface RegisterComputerInput {
  hostname: string;
  os: string;
  osVersion: string;
  ip: string;
}

@Injectable()
export class RegisterComputerUseCase {
  constructor(
    @Inject(COMPUTER_REPOSITORY)
    private readonly computerRepository: IComputerRepository,
  ) {}

  async execute(input: RegisterComputerInput): Promise<Computer> {
    // Check if a computer with the same hostname already exists
    const existing = await this.computerRepository.findByHostname(input.hostname);
    if (existing) {
      // Re-register: update existing computer with new agentKey
      const newAgentKey = `tf_agent_${randomBytes(32).toString('hex')}`;
      existing.agentKey = newAgentKey;
      existing.ip = input.ip;
      existing.os = `${input.os} ${input.osVersion}`;
      existing.updatedAt = new Date();
      return this.computerRepository.update(existing);
    }

    const agentKey = `tf_agent_${randomBytes(32).toString('hex')}`;

    const computer = new Computer({
      id: uuidv4(),
      name: input.hostname,
      hostname: input.hostname,
      ip: input.ip,
      os: `${input.os} ${input.osVersion}`,
      agentKey,
    });

    return this.computerRepository.save(computer);
  }
}
