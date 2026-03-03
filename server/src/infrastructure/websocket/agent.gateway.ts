import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Inject, Logger, OnModuleInit, forwardRef } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { SkipThrottle } from '@nestjs/throttler';
import { AgentHelloMessage, DevicesSyncMessage, ScrcpyReadyMessage, ApkInstallResultMessage } from '@testfarm/shared';
import { COMPUTER_REPOSITORY, IComputerRepository } from '../../domain/repositories/computer.repository';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../domain/repositories/device.repository';
import { SESSION_REPOSITORY, ISessionRepository } from '../../domain/repositories/session.repository';
import { SyncDevicesUseCase } from '../../application/usecases/device/sync-devices.usecase';
import { ScrcpyProxyGateway } from './scrcpy-proxy.gateway';

@SkipThrottle()
@WebSocketGateway({ namespace: '/ws/agent', cors: { origin: '*' }, maxHttpBufferSize: 200e6 })
export class AgentGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(AgentGateway.name);
  // Map: agentKey → Socket
  private readonly agentSockets = new Map<string, Socket>();
  // Map: socketId → computerId
  private readonly socketToComputer = new Map<string, string>();
  // Map: computerId → Socket (direct reference for reliable emit)
  private readonly computerSockets = new Map<string, Socket>();

  constructor(
    @Inject(COMPUTER_REPOSITORY)
    private readonly computerRepository: IComputerRepository,
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: ISessionRepository,
    private readonly syncDevices: SyncDevicesUseCase,
    @Inject(forwardRef(() => ScrcpyProxyGateway))
    private readonly scrcpyProxy: ScrcpyProxyGateway,
  ) {}

  async onModuleInit() {
    this.logger.log('Resetting stale device/session states on startup...');
    await this.deviceRepository.markAllOffline();
    await this.sessionRepository.endAllActive();
    this.logger.log('All devices marked OFFLINE, active sessions ended');
  }

  async handleConnection(client: Socket) {
    this.logger.log(`Agent connecting: ${client.id}`);

    // Raw listener for binary frame data (bypasses NestJS message parsing)
    client.on('SCRCPY_FRAME', (header: { serial: string; codec?: string; frameType?: string }, frameData: Buffer) => {
      try {
        if (header?.serial && frameData) {
          this.scrcpyProxy.forwardVideoFrame(header.serial, frameData, header.codec, header.frameType);
        }
      } catch (err) {
        this.logger.error(`Error forwarding frame for ${header?.serial}: ${err}`);
      }
    });

    // Playback progress relay: agent → client
    client.on('PLAYBACK_PROGRESS', (data: { serial: string; currentIndex: number; total: number }) => {
      this.scrcpyProxy.forwardPlaybackProgress(data.serial, data.currentIndex, data.total);
    });

    client.on('PLAYBACK_DONE', (data: { serial: string }) => {
      this.scrcpyProxy.forwardPlaybackDone(data.serial);
    });

    // APK install result relay: agent → client
    client.on('APK_INSTALL_RESULT', (data: ApkInstallResultMessage) => {
      try {
        this.scrcpyProxy.forwardApkInstallResult(data);
      } catch (err) {
        this.logger.error(`Error forwarding APK install result: ${err}`);
      }
    });
  }

  async handleDisconnect(client: Socket) {
    const computerId = this.socketToComputer.get(client.id);
    if (computerId) {
      const computer = await this.computerRepository.findById(computerId);
      if (computer) {
        computer.markDisconnected();
        await this.computerRepository.update(computer);
      }

      // Mark all devices for this computer as OFFLINE and end active sessions
      const devices = await this.deviceRepository.findByComputerId(computerId);
      if (devices.length > 0) {
        await this.deviceRepository.markOfflineByComputerId(computerId);
        const deviceIds = devices.map((d) => d.id);
        await this.sessionRepository.endActiveByDeviceIds(deviceIds);
        this.logger.log(`Marked ${devices.length} devices OFFLINE for computer ${computerId}`);
      }

      this.socketToComputer.delete(client.id);
      this.computerSockets.delete(computerId);

      // Remove from agentSockets
      for (const [key, sock] of this.agentSockets) {
        if (sock.id === client.id) {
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

    this.agentSockets.set(data.agentKey, client);
    this.socketToComputer.set(client.id, computer.id);
    this.computerSockets.set(computer.id, client);

    client.emit('AUTH_OK', { computerId: computer.id });
    this.logger.log(`Agent authenticated: ${computer.name} (${computer.id}) socket=${client.id}`);
  }

  @SubscribeMessage('DEVICES_SYNC')
  async handleDevicesSync(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: DevicesSyncMessage,
  ) {
    const computerId = this.socketToComputer.get(client.id);
    if (!computerId) return;

    try {
      await this.syncDevices.execute(computerId, data.devices);
      this.logger.log(`Devices synced for computer ${computerId}: ${data.devices.length} devices`);
    } catch (err) {
      this.logger.error(`Failed to sync devices for ${computerId}: ${err}`);
    }
  }

  @SubscribeMessage('SCRCPY_READY')
  async handleScrcpyReady(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: ScrcpyReadyMessage,
  ) {
    const computerId = this.socketToComputer.get(client.id);
    if (!computerId) return;

    this.logger.log(`Scrcpy ready for device ${data.serial} (codec: ${data.codec || 'png'})`);
    this.scrcpyProxy.notifyScrcpyReady(computerId, data.serial, data.wsPort, data.codec);
  }

  /** Send command to specific agent by computerId */
  sendToComputer(computerId: string, event: string, data: Record<string, unknown>): boolean {
    const socket = this.computerSockets.get(computerId);
    if (socket?.connected) {
      socket.emit(event, data);
      this.logger.log(`Sent ${event} to computer ${computerId} via socket ${socket.id}`);
      return true;
    }
    this.logger.warn(`Cannot send ${event} to computer ${computerId}: socket not found or disconnected`);
    return false;
  }

  /** Send command to specific agent by agentKey */
  sendToAgent(agentKey: string, event: string, data: Record<string, unknown>): boolean {
    const socket = this.agentSockets.get(agentKey);
    if (!socket?.connected) return false;
    socket.emit(event, data);
    return true;
  }

  /** Send command with binary payload to agent by computerId */
  sendToComputerWithBinary(computerId: string, event: string, data: Record<string, unknown>, binary: Buffer): boolean {
    const socket = this.computerSockets.get(computerId);
    if (socket?.connected) {
      socket.emit(event, data, binary);
      this.logger.log(`Sent ${event} + binary (${(binary.length / 1024 / 1024).toFixed(1)}MB) to computer ${computerId}`);
      return true;
    }
    this.logger.warn(`Cannot send ${event} to computer ${computerId}: socket not found or disconnected`);
    return false;
  }

  getConnectedAgentKeys(): string[] {
    return Array.from(this.agentSockets.keys());
  }
}
