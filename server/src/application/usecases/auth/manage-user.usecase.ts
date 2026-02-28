import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@testfarm/shared';
import { User } from '../../../domain/entities/user.entity';
import { USER_REPOSITORY, IUserRepository } from '../../../domain/repositories/user.repository';

@Injectable()
export class ManageUserUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
  ) {}

  async listUsers(): Promise<User[]> {
    return this.userRepository.findAll();
  }

  async changeRole(userId: string, newRole: UserRole): Promise<User> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException(`User not found: ${userId}`);
    }

    user.changeRole(newRole);
    return this.userRepository.update(user);
  }

  async removeUser(userId: string): Promise<void> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException(`User not found: ${userId}`);
    }

    await this.userRepository.remove(userId);
  }
}
