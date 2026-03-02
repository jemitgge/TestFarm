import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IComputerRepository } from '../../../domain/repositories/computer.repository';
import { Computer } from '../../../domain/entities/computer.entity';
import { ComputerOrmEntity } from '../typeorm-entities/computer.orm-entity';

@Injectable()
export class TypeormComputerRepository implements IComputerRepository {
  constructor(
    @InjectRepository(ComputerOrmEntity)
    private readonly repo: Repository<ComputerOrmEntity>,
  ) {}

  async findById(id: string): Promise<Computer | null> {
    const entity = await this.repo.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByAgentKey(agentKey: string): Promise<Computer | null> {
    const entity = await this.repo.findOne({ where: { agentKey } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByHostname(hostname: string): Promise<Computer | null> {
    const entity = await this.repo.findOne({ where: { hostname } });
    return entity ? this.toDomain(entity) : null;
  }

  async findAll(): Promise<Computer[]> {
    const entities = await this.repo.find({ order: { createdAt: 'DESC' } });
    return entities.map((e) => this.toDomain(e));
  }

  async save(computer: Computer): Promise<Computer> {
    const entity = this.toOrm(computer);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async update(computer: Computer): Promise<Computer> {
    await this.repo.update(computer.id, this.toOrm(computer));
    return computer;
  }

  async remove(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  private toDomain(entity: ComputerOrmEntity): Computer {
    return new Computer({
      id: entity.id,
      name: entity.name,
      hostname: entity.hostname,
      ip: entity.ip,
      os: entity.os,
      agentKey: entity.agentKey,
      status: entity.status,
      lastSeenAt: entity.lastSeenAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private toOrm(domain: Computer): Partial<ComputerOrmEntity> {
    return {
      id: domain.id,
      name: domain.name,
      hostname: domain.hostname,
      ip: domain.ip,
      os: domain.os,
      agentKey: domain.agentKey,
      status: domain.status,
      lastSeenAt: domain.lastSeenAt,
      updatedAt: domain.updatedAt,
    };
  }
}
