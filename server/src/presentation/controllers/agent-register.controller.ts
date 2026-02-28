import { Controller, Post, Body, Headers, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { RegisterComputerUseCase } from '../../application/usecases/computer/register-computer.usecase';

@ApiTags('agents')
@Controller('agents')
export class AgentRegisterController {
  constructor(
    private readonly registerComputer: RegisterComputerUseCase,
    private readonly configService: ConfigService,
  ) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new agent (used by install scripts)' })
  async register(
    @Headers('x-registration-token') registrationToken: string,
    @Body() body: { hostname: string; os: string; osVersion: string; ip: string },
  ) {
    const expectedToken = this.configService.get('REGISTRATION_TOKEN');
    if (!registrationToken || registrationToken !== expectedToken) {
      throw new UnauthorizedException('Invalid registration token');
    }

    const computer = await this.registerComputer.execute(body);

    const serverWsUrl = this.configService.get('WS_URL', 'ws://localhost:3000/ws/agent');

    return {
      data: {
        computerId: computer.id,
        agentKey: computer.agentKey,
        serverWsUrl,
      },
    };
  }
}
