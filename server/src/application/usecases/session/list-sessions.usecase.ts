import { Inject, Injectable } from '@nestjs/common';
import { Session } from '../../../domain/entities/session.entity';
import { SESSION_REPOSITORY, ISessionRepository } from '../../../domain/repositories/session.repository';

@Injectable()
export class ListSessionsUseCase {
  constructor(
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: ISessionRepository,
  ) {}

  async execute(limit?: number, offset?: number): Promise<Session[]> {
    return this.sessionRepository.findAll(limit, offset);
  }
}
