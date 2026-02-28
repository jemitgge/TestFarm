import { Inject, Injectable } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { AuthProvider, UserRole } from '@testfarm/shared';
import { User } from '../../../domain/entities/user.entity';
import { USER_REPOSITORY, IUserRepository } from '../../../domain/repositories/user.repository';

export interface OAuthProfile {
  provider: AuthProvider;
  providerId: string;
  email: string;
  name: string;
  picture?: string;
}

@Injectable()
export class OAuthLoginUseCase {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
  ) {}

  async execute(profile: OAuthProfile): Promise<User> {
    // Check if user already exists
    let user = await this.userRepository.findByProviderAndProviderId(
      profile.provider,
      profile.providerId,
    );

    if (user) {
      // Update profile info
      user.name = profile.name;
      user.picture = profile.picture;
      user.updatedAt = new Date();
      return this.userRepository.update(user);
    }

    // Check if email exists (different provider)
    const existingByEmail = await this.userRepository.findByEmail(profile.email);
    if (existingByEmail) {
      existingByEmail.provider = profile.provider;
      existingByEmail.providerId = profile.providerId;
      existingByEmail.name = profile.name;
      existingByEmail.picture = profile.picture;
      existingByEmail.updatedAt = new Date();
      return this.userRepository.update(existingByEmail);
    }

    // First user becomes admin
    const allUsers = await this.userRepository.findAll();
    const role = allUsers.length === 0 ? UserRole.ADMIN : UserRole.VIEWER;

    // Create new user
    user = new User({
      id: uuidv4(),
      email: profile.email,
      name: profile.name,
      picture: profile.picture,
      provider: profile.provider,
      providerId: profile.providerId,
      role,
    });

    return this.userRepository.save(user);
  }
}
