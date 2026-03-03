import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActionSequenceOrmEntity } from '../../infrastructure/database/typeorm-entities/action-sequence.orm-entity';
import { ACTION_SEQUENCE_REPOSITORY } from '../../domain/repositories/action-sequence.repository';
import { TypeormActionSequenceRepository } from '../../infrastructure/database/repositories/typeorm-action-sequence.repository';
import { DeviceModule } from '../device/device.module';
import { ActionSequenceController } from '../../presentation/controllers/action-sequence.controller';
import { SaveActionSequenceUseCase } from '../../application/usecases/action-sequence/save-action-sequence.usecase';
import { ListActionSequencesUseCase } from '../../application/usecases/action-sequence/list-action-sequences.usecase';
import { GetActionSequenceUseCase } from '../../application/usecases/action-sequence/get-action-sequence.usecase';
import { DeleteActionSequenceUseCase } from '../../application/usecases/action-sequence/delete-action-sequence.usecase';
import { RenameActionSequenceUseCase } from '../../application/usecases/action-sequence/rename-action-sequence.usecase';

@Module({
  imports: [TypeOrmModule.forFeature([ActionSequenceOrmEntity]), forwardRef(() => DeviceModule)],
  controllers: [ActionSequenceController],
  providers: [
    { provide: ACTION_SEQUENCE_REPOSITORY, useClass: TypeormActionSequenceRepository },
    SaveActionSequenceUseCase,
    ListActionSequencesUseCase,
    GetActionSequenceUseCase,
    DeleteActionSequenceUseCase,
    RenameActionSequenceUseCase,
  ],
  exports: [ACTION_SEQUENCE_REPOSITORY],
})
export class ActionSequenceModule {}
