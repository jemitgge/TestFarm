import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Inject, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { AgentHelloMessage, DevicesSyncMessage, ScrcpyReadyMessage } from '@testfarm/shared';
import { COMPUTER_REPOSITORY, IComputerRepository } from '../../domain/repositories/computer.repository';
import { SyncDevicesUseCase } from '../../application/usecases/device/sync-devices.usecase';

@WebSocketGateway({ namespace: '/ws/agent', cors: true })
export class AgentGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(AgentGateway.name);
  // Map: agentKey → socketId
  private readonly agentSockets = new Map<string, string>();
  // Map: socketId → computerId
  private readonly socketToComputer = new Map<string, string>();

  constructor(
    @Inject(COMPUTER_REPOSITORY)
    private readonly computerRepository: IComputerRepository,
    private readonly syncDevices: SyncDevicesUseCase,
  ) {}

  async handleConnection(client: Socket) {
    this.logger.log(`Agent connecting: ${client.id}`);
  }

  async handleDisconnect(client: Socket) {
    const computerId = this.socketToComputer.get(client.id);
    if (computerId) {
      const computer = await this.computerRepository.findById(computerId);
      if (computer) {
        computer.markDisconnected();
        await this.computerRepository.update(computer);
      }
      this.socketToComputer.delete(client.id);

      // Remove from agentSockets
      for (const [key, socketId] of this.agentSockets) {
        if (socketId === client.id) {
          this.agentSockets.delete(key);
          break;
        }
      }

      this.logger.log(`Agent disconnected: ${computerId}`);
    }
  }

  @SubscribeMessage('AGENT_HELLO')
  async handleAgentHello(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: AgentHelloMessage,
  ) {
    const computer = await this.computerRepository.findByAgentKey(data.agentKey);
    if (!computer) {
      client.emit('AUTH_FAIL', { reason: 'Invalid agent key' });
      client.disconnect();
      return;
    }

    computer.markConnected();
    computer.hostname = data.hostname;
    computer.ip = data.ip;
    computer.os = `${data.os} ${data.osVersion}`;
    await this.computerRepository.update(computer);

    this.agentSockets.set(data.agentKey, client.id);
    this.socketToComputer.set(client.id, computer.id);

    client.emit('AUTH_OK', { computerId: computer.id });
    this.logger.log(`Agent authenticated: ${computer.name} (${computer.id})`);
  }

  @SubscribeMessage('DEVICES_SYNC')
  async handleDevicesSync(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: DevicesSyncMessage,
  ) {
    const computerId = this.socketToComputer.get(client.id);
    if (!computerId) return;

    await this.syncDevices.execute(computerId, data.devices);
    this.logger.log(`Devices synced for computer ${computerId}: ${data.devices.length} devices`);
  }

  @SubscribeMessage('SCRCPY_READY')
  async handleScrcpyReady(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: ScrcpyReadyMessage,
  ) {
    this.logger.log(`Scrcpy ready for device ${data.serial} on port ${data.wsPort}`);
    // Notify the scrcpy proxy that the stream is ready
    this.server.emit('scrcpy:ready', {
      computerId: this.socketToComputer.get(client.id),
      serial: data.serial,
      wsPort: data.wsPort,
    });
  }

  // Send command to specific agent
  sendToAgent(agentKey: string, event: string, data: any): boolean {
    const socketId = this.agentSockets.get(agentKey);
    if (!socketId) return false;
    this.server.to(socketId).emit(event, data);
    return true;
  }

  getConnectedAgentKeys(): string[] {
    return Array.from(this.agentSockets.keys());
  }
}
