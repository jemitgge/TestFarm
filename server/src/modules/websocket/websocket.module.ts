import { Module } from '@nestjs/common';
import { AgentGateway } from '../../infrastructure/websocket/agent.gateway';
import { ScrcpyProxyGateway } from '../../infrastructure/websocket/scrcpy-proxy.gateway';
import { ComputerModule } from '../computer/computer.module';
import { DeviceModule } from '../device/device.module';
import { SessionModule } from '../session/session.module';

@Module({
  imports: [ComputerModule, DeviceModule, SessionModule],
  providers: [AgentGateway, ScrcpyProxyGateway],
  exports: [AgentGateway, ScrcpyProxyGateway],
})
export class WebsocketModule {}
