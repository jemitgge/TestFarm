import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SessionOrmEntity } from '../../infrastructure/database/typeorm-entities/session.orm-entity';
import { TypeormSessionRepository } from '../../infrastructure/database/repositories/typeorm-session.repository';
import { SESSION_REPOSITORY } from '../../domain/repositories/session.repository';
import { ListSessionsUseCase } from '../../application/usecases/session/list-sessions.usecase';
import { SessionController } from '../../presentation/controllers/session.controller';

@Module({
  imports: [TypeOrmModule.forFeature([SessionOrmEntity])],
  controllers: [SessionController],
  providers: [
    { provide: SESSION_REPOSITORY, useClass: TypeormSessionRepository },
    ListSessionsUseCase,
  ],
  exports: [SESSION_REPOSITORY],
})
export class SessionModule {}
