import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IActionSequenceRepository } from '../../../domain/repositories/action-sequence.repository';
import { ActionSequence } from '../../../domain/entities/action-sequence.entity';
import { ActionSequenceOrmEntity } from '../typeorm-entities/action-sequence.orm-entity';

@Injectable()
export class TypeormActionSequenceRepository implements IActionSequenceRepository {
  constructor(
    @InjectRepository(ActionSequenceOrmEntity)
    private readonly repo: Repository<ActionSequenceOrmEntity>,
  ) {}

  async findById(id: string): Promise<ActionSequence | null> {
    const entity = await this.repo.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findAll(
    filters?: { deviceSerial?: string; userId?: string },
    limit = 50,
    offset = 0,
  ): Promise<ActionSequence[]> {
    const qb = this.repo.createQueryBuilder('as');

    if (filters?.deviceSerial) {
      qb.andWhere('as.device_serial = :serial', { serial: filters.deviceSerial });
    }
    if (filters?.userId) {
      qb.andWhere('as.user_id = :userId', { userId: filters.userId });
    }

    qb.orderBy('as.created_at', 'DESC').skip(offset).take(limit);

    const entities = await qb.getMany();
    return entities.map((e) => this.toDomain(e));
  }

  async save(actionSequence: ActionSequence): Promise<ActionSequence> {
    const entity = this.toOrm(actionSequence);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async update(actionSequence: ActionSequence): Promise<ActionSequence> {
    await this.repo.update(actionSequence.id, this.toOrm(actionSequence));
    return actionSequence;
  }

  async remove(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  private toDomain(entity: ActionSequenceOrmEntity): ActionSequence {
    let actions = [];
    try {
      actions = JSON.parse(entity.actions);
    } catch {
      actions = [];
    }

    return new ActionSequence({
      id: entity.id,
      name: entity.name,
      deviceSerial: entity.deviceSerial,
      screenResolution: entity.screenResolution,
      userId: entity.userId,
      actions,
      duration: entity.duration,
      actionCount: entity.actionCount,
      createdAt: entity.createdAt,
    });
  }

  private toOrm(domain: ActionSequence): Partial<ActionSequenceOrmEntity> {
    return {
      id: domain.id,
      name: domain.name,
      deviceSerial: domain.deviceSerial,
      screenResolution: domain.screenResolution,
      userId: domain.userId,
      actions: JSON.stringify(domain.actions),
      duration: domain.duration,
      actionCount: domain.actionCount,
    };
  }
}
