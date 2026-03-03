import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { DeviceStatus } from '@testfarm/shared';
import { IDeviceRepository } from '../../../domain/repositories/device.repository';
import { Device } from '../../../domain/entities/device.entity';
import { DeviceOrmEntity } from '../typeorm-entities/device.orm-entity';

@Injectable()
export class TypeormDeviceRepository implements IDeviceRepository {
  constructor(
    @InjectRepository(DeviceOrmEntity)
    private readonly repo: Repository<DeviceOrmEntity>,
  ) {}

  async findById(id: string): Promise<Device | null> {
    const entity = await this.repo.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByComputerId(computerId: string): Promise<Device[]> {
    const entities = await this.repo.find({ where: { computerId } });
    return entities.map((e) => this.toDomain(e));
  }

  async findByComputerIdAndSerial(computerId: string, serial: string): Promise<Device | null> {
    const entity = await this.repo.findOne({ where: { computerId, serial } });
    return entity ? this.toDomain(entity) : null;
  }

  async findAll(): Promise<Device[]> {
    const entities = await this.repo.find({
      order: { createdAt: 'DESC' },
      relations: ['computer'],
    });
    return entities.map((e) => this.toDomain(e));
  }

  async save(device: Device): Promise<Device> {
    const entity = this.toOrm(device);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async saveMany(devices: Device[]): Promise<Device[]> {
    const entities = devices.map((d) => this.toOrm(d));
    const saved = await this.repo.save(entities);
    return saved.map((e) => this.toDomain(e));
  }

  async update(device: Device): Promise<Device> {
    await this.repo.update(device.id, this.toOrm(device));
    return device;
  }

  async remove(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  async removeByComputerIdAndSerials(computerId: string, serials: string[]): Promise<void> {
    if (serials.length === 0) return;
    await this.repo.delete({ computerId, serial: In(serials) });
  }

  async markAllOffline(): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .update()
      .set({ status: DeviceStatus.OFFLINE, updatedAt: new Date() })
      .where('status != :status', { status: DeviceStatus.OFFLINE })
      .execute();
  }

  async markOfflineByComputerId(computerId: string): Promise<void> {
    await this.repo
      .createQueryBuilder()
      .update()
      .set({ status: DeviceStatus.OFFLINE, updatedAt: new Date() })
      .where('computerId = :computerId AND status != :status', { computerId, status: DeviceStatus.OFFLINE })
      .execute();
  }

  private toDomain(entity: DeviceOrmEntity): Device {
    return new Device({
      id: entity.id,
      computerId: entity.computerId,
      serial: entity.serial,
      model: entity.model,
      manufacturer: entity.manufacturer,
      osVersion: entity.osVersion,
      status: entity.status,
      screenResolution: entity.screenResolution,
      batteryLevel: entity.batteryLevel,
      ramSize: entity.ramSize,
      nickname: entity.nickname,
      team: entity.team,
      notes: entity.notes,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  async findByIdWithComputer(id: string): Promise<{ device: Device; computerName?: string } | null> {
    const entity = await this.repo.findOne({ where: { id }, relations: ['computer'] });
    if (!entity) return null;
    return {
      device: this.toDomain(entity),
      computerName: entity.computer?.name,
    };
  }

  private toOrm(domain: Device): Partial<DeviceOrmEntity> {
    return {
      id: domain.id,
      computerId: domain.computerId,
      serial: domain.serial,
      model: domain.model,
      manufacturer: domain.manufacturer,
      osVersion: domain.osVersion,
      status: domain.status,
      screenResolution: domain.screenResolution,
      batteryLevel: domain.batteryLevel,
      ramSize: domain.ramSize,
      nickname: domain.nickname,
      team: domain.team,
      notes: domain.notes,
      updatedAt: domain.updatedAt,
    };
  }
}
