import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Inject, Logger, forwardRef } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { AgentHelloMessage, DevicesSyncMessage, ScrcpyReadyMessage } from '@testfarm/shared';
import { COMPUTER_REPOSITORY, IComputerRepository } from '../../domain/repositories/computer.repository';
import { SyncDevicesUseCase } from '../../application/usecases/device/sync-devices.usecase';
import { ScrcpyProxyGateway } from './scrcpy-proxy.gateway';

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
    @Inject(forwardRef(() => ScrcpyProxyGateway))
    private readonly scrcpyProxy: ScrcpyProxyGateway,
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
    const computerId = this.socketToComputer.get(client.id);
    if (!computerId) return;

    this.logger.log(`Scrcpy ready for device ${data.serial}`);
    this.scrcpyProxy.notifyScrcpyReady(computerId, data.serial, data.wsPort);
  }

  @SubscribeMessage('SCRCPY_FRAME')
  handleScrcpyFrame(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { serial: string },
    // Binary frame comes as second argument via Socket.IO binary
  ) {
    // Socket.IO sends binary as additional args; access via raw listener
  }

  /** Send command to specific agent by computerId */
  sendToComputer(computerId: string, event: string, data: Record<string, unknown>): boolean {
    for (const [socketId, cid] of this.socketToComputer) {
      if (cid === computerId) {
        this.server.to(socketId).emit(event, data);
        return true;
      }
    }
    return false;
  }

  /** Send command to specific agent by agentKey */
  sendToAgent(agentKey: string, event: string, data: Record<string, unknown>): boolean {
    const socketId = this.agentSockets.get(agentKey);
    if (!socketId) return false;
    this.server.to(socketId).emit(event, data);
    return true;
  }

  getConnectedAgentKeys(): string[] {
    return Array.from(this.agentSockets.keys());
  }

  /** Called after init to set up raw binary frame forwarding */
  afterInit() {
    // Listen for raw SCRCPY_FRAME events with binary data
    this.server?.use((socket, next) => {
      socket.on('SCRCPY_FRAME', (header: { serial: string }, frameData: Buffer) => {
        if (header?.serial && frameData) {
          this.scrcpyProxy.forwardVideoFrame(header.serial, frameData);
        }
      });
      next();
    });
  }
}
