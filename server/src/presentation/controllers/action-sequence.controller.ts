import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UserRole, RecordedAction } from '@testfarm/shared';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from '../decorators/roles.decorator';
import { CurrentUser } from '../decorators/current-user.decorator';
import { User } from '../../domain/entities/user.entity';
import { SaveActionSequenceUseCase } from '../../application/usecases/action-sequence/save-action-sequence.usecase';
import { ListActionSequencesUseCase } from '../../application/usecases/action-sequence/list-action-sequences.usecase';
import { GetActionSequenceUseCase } from '../../application/usecases/action-sequence/get-action-sequence.usecase';
import { DeleteActionSequenceUseCase } from '../../application/usecases/action-sequence/delete-action-sequence.usecase';
import { RenameActionSequenceUseCase } from '../../application/usecases/action-sequence/rename-action-sequence.usecase';

@ApiTags('action-sequences')
@ApiBearerAuth()
@Controller('action-sequences')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ActionSequenceController {
  constructor(
    private readonly saveActionSequence: SaveActionSequenceUseCase,
    private readonly listActionSequences: ListActionSequencesUseCase,
    private readonly getActionSequence: GetActionSequenceUseCase,
    private readonly deleteActionSequence: DeleteActionSequenceUseCase,
    private readonly renameActionSequence: RenameActionSequenceUseCase,
  ) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.TESTER)
  @ApiOperation({ summary: 'Save a recorded action sequence' })
  async create(
    @CurrentUser() user: User,
    @Body() body: {
      name: string;
      deviceId: string;
      actions: RecordedAction[];
      duration: number;
    },
  ) {
    const seq = await this.saveActionSequence.execute({
      name: body.name,
      deviceId: body.deviceId,
      userId: user.id,
      actions: body.actions,
      duration: body.duration,
    });
    return { data: seq };
  }

  @Get()
  @ApiOperation({ summary: 'List action sequences' })
  async list(
    @Query('deviceSerial') deviceSerial?: string,
    @Query('userId') userId?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    const sequences = await this.listActionSequences.execute({
      deviceSerial,
      userId,
      limit,
      offset,
    });
    return { data: sequences };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get action sequence detail' })
  async detail(@Param('id') id: string) {
    const seq = await this.getActionSequence.execute(id);
    return { data: seq };
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.TESTER)
  @ApiOperation({ summary: 'Rename action sequence' })
  async rename(
    @Param('id') id: string,
    @Body() body: { name: string },
  ) {
    const seq = await this.renameActionSequence.execute(id, body.name);
    return { data: seq };
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.TESTER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete action sequence' })
  async remove(@Param('id') id: string) {
    await this.deleteActionSequence.execute(id);
  }
}
