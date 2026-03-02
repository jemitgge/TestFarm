import { Computer } from '../entities/computer.entity';

export const COMPUTER_REPOSITORY = Symbol('COMPUTER_REPOSITORY');

export interface IComputerRepository {
  findById(id: string): Promise<Computer | null>;
  findByAgentKey(agentKey: string): Promise<Computer | null>;
  findByHostname(hostname: string): Promise<Computer | null>;
  findAll(): Promise<Computer[]>;
  save(computer: Computer): Promise<Computer>;
  update(computer: Computer): Promise<Computer>;
  remove(id: string): Promise<void>;
}
