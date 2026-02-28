import { Module } from '@nestjs/common';
import { AgentGateway } from '../../infrastructure/websocket/agent.gateway';
import { ScrcpyProxyGateway } from '../../infrastructure/websocket/scrcpy-proxy.gateway';
import { ComputerModule } from '../computer/computer.module';
import { DeviceModule } from '../device/device.module';

@Module({
  imports: [ComputerModule, DeviceModule],
  providers: [AgentGateway, ScrcpyProxyGateway],
  exports: [AgentGateway, ScrcpyProxyGateway],
})
export class WebsocketModule {}
