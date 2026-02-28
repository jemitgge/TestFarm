import { Controller, Get, Post, Delete, Param, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UserRole } from '@testfarm/shared';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { ListComputersUseCase } from '../../application/usecases/computer/list-computers.usecase';
import { GetComputerDetailUseCase } from '../../application/usecases/computer/get-computer-detail.usecase';
import { RemoveComputerUseCase } from '../../application/usecases/computer/remove-computer.usecase';

@ApiTags('computers')
@ApiBearerAuth()
@Controller('computers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ComputerController {
  constructor(
    private readonly listComputers: ListComputersUseCase,
    private readonly getComputerDetail: GetComputerDetailUseCase,
    private readonly removeComputer: RemoveComputerUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all computers' })
  async list() {
    const computers = await this.listComputers.execute();
    return { data: computers };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get computer detail with devices' })
  async detail(@Param('id') id: string) {
    const result = await this.getComputerDetail.execute(id);
    return { data: result };
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a computer (admin only)' })
  async remove(@Param('id') id: string) {
    await this.removeComputer.execute(id);
  }
}
