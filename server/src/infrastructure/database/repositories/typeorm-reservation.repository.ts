import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReservationStatus } from '@testfarm/shared';
import { IReservationRepository } from '../../../domain/repositories/reservation.repository';
import { Reservation } from '../../../domain/entities/reservation.entity';
import { ReservationOrmEntity } from '../typeorm-entities/reservation.orm-entity';

@Injectable()
export class TypeormReservationRepository implements IReservationRepository {
  constructor(
    @InjectRepository(ReservationOrmEntity)
    private readonly repo: Repository<ReservationOrmEntity>,
  ) {}

  async findById(id: string): Promise<Reservation | null> {
    const entity = await this.repo.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findWaitingByDeviceId(deviceId: string): Promise<Reservation[]> {
    const entities = await this.repo.find({
      where: { deviceId, status: ReservationStatus.WAITING },
      order: { createdAt: 'ASC' },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findWaitingByUserAndDevice(userId: string, deviceId: string): Promise<Reservation | null> {
    const entity = await this.repo.findOne({
      where: { userId, deviceId, status: ReservationStatus.WAITING },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async countWaitingByDeviceId(deviceId: string): Promise<number> {
    return this.repo.count({
      where: { deviceId, status: ReservationStatus.WAITING },
    });
  }

  async save(reservation: Reservation): Promise<Reservation> {
    const entity = this.toOrm(reservation);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async update(reservation: Reservation): Promise<Reservation> {
    await this.repo.update(reservation.id, this.toOrm(reservation));
    return reservation;
  }

  private toDomain(entity: ReservationOrmEntity): Reservation {
    return new Reservation({
      id: entity.id,
      userId: entity.userId,
      deviceId: entity.deviceId,
      status: entity.status,
      createdAt: entity.createdAt,
      notifiedAt: entity.notifiedAt,
    });
  }

  private toOrm(domain: Reservation): Partial<ReservationOrmEntity> {
    return {
      id: domain.id,
      userId: domain.userId,
      deviceId: domain.deviceId,
      status: domain.status,
      notifiedAt: domain.notifiedAt,
    };
  }
}
