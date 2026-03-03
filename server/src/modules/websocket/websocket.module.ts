import { Module, forwardRef } from '@nestjs/common';
import { AgentGateway } from '../../infrastructure/websocket/agent.gateway';
import { ScrcpyProxyGateway } from '../../infrastructure/websocket/scrcpy-proxy.gateway';
import { NotificationGateway } from '../../infrastructure/websocket/notification.gateway';
import { ComputerModule } from '../computer/computer.module';
import { DeviceModule } from '../device/device.module';
import { SessionModule } from '../session/session.module';
import { ActionSequenceModule } from '../action-sequence/action-sequence.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [ComputerModule, forwardRef(() => DeviceModule), SessionModule, ActionSequenceModule, AuthModule],
  providers: [AgentGateway, ScrcpyProxyGateway, NotificationGateway],
  exports: [AgentGateway, ScrcpyProxyGateway, NotificationGateway],
})
export class WebsocketModule {}
