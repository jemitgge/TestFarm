import { Module } from '@nestjs/common';
import { AgentGateway } from '../../infrastructure/websocket/agent.gateway';
import { ScrcpyProxyGateway } from '../../infrastructure/websocket/scrcpy-proxy.gateway';
import { ComputerModule } from '../computer/computer.module';
import { DeviceModule } from '../device/device.module';
import { SessionModule } from '../session/session.module';
import { ActionSequenceModule } from '../action-sequence/action-sequence.module';

@Module({
  imports: [ComputerModule, DeviceModule, SessionModule, ActionSequenceModule],
  providers: [AgentGateway, ScrcpyProxyGateway],
  exports: [AgentGateway, ScrcpyProxyGateway],
})
export class WebsocketModule {}
