import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { ListSessionsUseCase } from '../../application/usecases/session/list-sessions.usecase';

@ApiTags('sessions')
@ApiBearerAuth()
@Controller('sessions')
@UseGuards(JwtAuthGuard)
export class SessionController {
  constructor(private readonly listSessions: ListSessionsUseCase) {}

  @Get()
  @ApiOperation({ summary: 'List session history' })
  async list(
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    const sessions = await this.listSessions.execute(limit, offset);
    return { data: sessions };
  }
}
