import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComputerOrmEntity } from '../../infrastructure/database/typeorm-entities/computer.orm-entity';
import { DeviceOrmEntity } from '../../infrastructure/database/typeorm-entities/device.orm-entity';
import { TypeormComputerRepository } from '../../infrastructure/database/repositories/typeorm-computer.repository';
import { TypeormDeviceRepository } from '../../infrastructure/database/repositories/typeorm-device.repository';
import { COMPUTER_REPOSITORY } from '../../domain/repositories/computer.repository';
import { DEVICE_REPOSITORY } from '../../domain/repositories/device.repository';
import { RegisterComputerUseCase } from '../../application/usecases/computer/register-computer.usecase';
import { ListComputersUseCase } from '../../application/usecases/computer/list-computers.usecase';
import { GetComputerDetailUseCase } from '../../application/usecases/computer/get-computer-detail.usecase';
import { RemoveComputerUseCase } from '../../application/usecases/computer/remove-computer.usecase';
import { ComputerController } from '../../presentation/controllers/computer.controller';
import { AgentRegisterController } from '../../presentation/controllers/agent-register.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ComputerOrmEntity, DeviceOrmEntity])],
  controllers: [ComputerController, AgentRegisterController],
  providers: [
    { provide: COMPUTER_REPOSITORY, useClass: TypeormComputerRepository },
    { provide: DEVICE_REPOSITORY, useClass: TypeormDeviceRepository },
    RegisterComputerUseCase,
    ListComputersUseCase,
    GetComputerDetailUseCase,
    RemoveComputerUseCase,
  ],
  exports: [COMPUTER_REPOSITORY, DEVICE_REPOSITORY],
})
export class ComputerModule {}
