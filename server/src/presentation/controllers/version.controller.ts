import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

@ApiTags('system')
@Controller('version')
export class VersionController {
  @Get()
  @ApiOperation({ summary: 'Get server version (no auth required)' })
  getVersion() {
    return {
      name: 'TestFarm Server',
      version: '0.1.0',
      status: 'running',
      timestamp: new Date().toISOString(),
    };
  }
}
