import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { SessionStatus } from '@testfarm/shared';
import { ISessionRepository, SessionWithUser } from '../../../domain/repositories/session.repository';
import { Session } from '../../../domain/entities/session.entity';
import { SessionOrmEntity } from '../typeorm-entities/session.orm-entity';

@Injectable()
export class TypeormSessionRepository implements ISessionRepository {
  constructor(
    @InjectRepository(SessionOrmEntity)
    private readonly repo: Repository<SessionOrmEntity>,
  ) {}

  async findById(id: string): Promise<Session | null> {
    const entity = await this.repo.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findActiveByDeviceId(deviceId: string): Promise<Session | null> {
    const entity = await this.repo.findOne({
      where: { deviceId, status: SessionStatus.ACTIVE },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findActiveByUserId(userId: string): Promise<Session[]> {
    const entities = await this.repo.find({
      where: { userId, status: SessionStatus.ACTIVE },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findAll(limit = 50, offset = 0): Promise<Session[]> {
    const entities = await this.repo.find({
      order: { startedAt: 'DESC' },
      take: limit,
      skip: offset,
    });
    return entities.map((e) => this.toDomain(e));
  }

  async save(session: Session): Promise<Session> {
    const entity = this.toOrm(session);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async update(session: Session): Promise<Session> {
    await this.repo.update(session.id, this.toOrm(session));
    return session;
  }

  async findByDeviceId(deviceId: string, limit = 20): Promise<SessionWithUser[]> {
    const entities = await this.repo.find({
      where: { deviceId },
      order: { startedAt: 'DESC' },
      take: limit,
      relations: ['user'],
    });
    return entities.map((e) => ({
      ...this.toDomain(e),
      userName: e.user?.name,
      userEmail: e.user?.email,
    }));
  }

  async endAllActive(): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .update()
      .set({ status: SessionStatus.ENDED, endedAt: () => 'CURRENT_TIMESTAMP' })
      .where('status = :status', { status: SessionStatus.ACTIVE })
      .execute();
  }

  async endActiveByDeviceIds(deviceIds: string[]): Promise<void> {
    if (deviceIds.length === 0) return;
    await this.repo
      .createQueryBuilder()
      .update()
      .set({ status: SessionStatus.ENDED, endedAt: () => 'CURRENT_TIMESTAMP' })
      .where('status = :status AND device_id IN (:...deviceIds)', {
        status: SessionStatus.ACTIVE,
        deviceIds,
      })
      .execute();
  }

  private toDomain(entity: SessionOrmEntity): Session {
    return new Session({
      id: entity.id,
      userId: entity.userId,
      deviceId: entity.deviceId,
      startedAt: entity.startedAt,
      endedAt: entity.endedAt,
      status: entity.status,
      inputCount: entity.inputCount,
      actionSummary: entity.actionSummary,
    });
  }

  private toOrm(domain: Session): Partial<SessionOrmEntity> {
    return {
      id: domain.id,
      userId: domain.userId,
      deviceId: domain.deviceId,
      endedAt: domain.endedAt,
      status: domain.status,
      inputCount: domain.inputCount,
      actionSummary: domain.actionSummary,
    };
  }
}
