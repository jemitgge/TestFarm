import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IUserRepository } from '../../../domain/repositories/user.repository';
import { User } from '../../../domain/entities/user.entity';
import { UserOrmEntity } from '../typeorm-entities/user.orm-entity';

@Injectable()
export class TypeormUserRepository implements IUserRepository {
  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly repo: Repository<UserOrmEntity>,
  ) {}

  async findById(id: string): Promise<User | null> {
    const entity = await this.repo.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const entity = await this.repo.findOne({ where: { email } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByProviderAndProviderId(provider: string, providerId: string): Promise<User | null> {
    const entity = await this.repo.findOne({ where: { provider: provider as any, providerId } });
    return entity ? this.toDomain(entity) : null;
  }

  async findAll(): Promise<User[]> {
    const entities = await this.repo.find({ order: { createdAt: 'DESC' } });
    return entities.map((e) => this.toDomain(e));
  }

  async save(user: User): Promise<User> {
    const entity = this.toOrm(user);
    const saved = await this.repo.save(entity);
    return this.toDomain(saved);
  }

  async update(user: User): Promise<User> {
    await this.repo.update(user.id, this.toOrm(user));
    return user;
  }

  async remove(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  private toDomain(entity: UserOrmEntity): User {
    return new User({
      id: entity.id,
      email: entity.email,
      name: entity.name,
      picture: entity.picture,
      provider: entity.provider,
      providerId: entity.providerId,
      role: entity.role,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private toOrm(domain: User): Partial<UserOrmEntity> {
    return {
      id: domain.id,
      email: domain.email,
      name: domain.name,
      picture: domain.picture,
      provider: domain.provider,
      providerId: domain.providerId,
      role: domain.role,
      updatedAt: domain.updatedAt,
    };
  }
}
