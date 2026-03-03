import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger, Inject, forwardRef, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { Server, Socket } from 'socket.io';
import { SkipThrottle } from '@nestjs/throttler';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../domain/repositories/device.repository';
import { SESSION_REPOSITORY, ISessionRepository } from '../../domain/repositories/session.repository';
import { ACTION_SEQUENCE_REPOSITORY, IActionSequenceRepository } from '../../domain/repositories/action-sequence.repository';
import { ApkInstallResultMessage } from '@testfarm/shared';
import { AgentGateway } from './agent.gateway';
import { NotificationGateway } from './notification.gateway';
import { NotifyWaitlistUseCase } from '../../application/usecases/device/notify-waitlist.usecase';

interface ScrcpySession {
  clientSocketId: string;
  computerId: string;
  deviceSerial: string;
  agentWsPort: number;
  sessionId: string;
  inputCounts: Record<string, number>;
}

@SkipThrottle()
@WebSocketGateway({ namespace: '/ws/scrcpy', cors: { origin: '*' }, maxHttpBufferSize: 200e6 })
export class ScrcpyProxyGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit, OnModuleDestroy {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ScrcpyProxyGateway.name);
  // Map: clientSocketId → ScrcpySession
  private readonly activeSessions = new Map<string, ScrcpySession>();
  // Map: clientSocketId → Socket (direct reference)
  private readonly clientSockets = new Map<string, Socket>();
  private flushTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: ISessionRepository,
    @Inject(ACTION_SEQUENCE_REPOSITORY)
    private readonly actionSequenceRepository: IActionSequenceRepository,
    @Inject(forwardRef(() => AgentGateway))
    private readonly agentGateway: AgentGateway,
    private readonly notificationGateway: NotificationGateway,
    private readonly notifyWaitlist: NotifyWaitlistUseCase,
  ) {}

  onModuleInit() {
    // Flush input counts to DB every 30 seconds
    this.flushTimer = setInterval(() => this.flushInputCounts(), 30_000);
  }

  onModuleDestroy() {
    if (this.flushTimer) clearInterval(this.flushTimer);
  }

  private async flushInputCounts() {
    for (const [, session] of this.activeSessions) {
      const totalInputs = Object.values(session.inputCounts).reduce((a, b) => a + b, 0);
      if (totalInputs === 0) continue;
      try {
        const dbSession = await this.sessionRepository.findById(session.sessionId);
        if (dbSession?.isActive()) {
          dbSession.inputCount = totalInputs;
          dbSession.actionSummary = JSON.stringify(session.inputCounts);
          await this.sessionRepository.update(dbSession);
        }
      } catch (err) {
        this.logger.error(`Failed to flush input count for session ${session.sessionId}: ${err}`);
      }
    }
  }

  handleConnection(client: Socket) {
    this.clientSockets.set(client.id, client);
    this.logger.log(`Scrcpy client connected: ${client.id}`);

    // APK install: client sends binary APK via Socket.IO
    client.on('apk:install', (meta: { fileName: string }, fileData: Buffer) => {
      const session = this.activeSessions.get(client.id);
      if (!session) {
        client.emit('apk:install:status', { status: 'failed', message: 'No active session' });
        return;
      }

      const requestId = uuidv4();
      this.logger.log(`APK install request: ${meta.fileName} (${(fileData.length / 1024 / 1024).toFixed(1)}MB) → ${session.deviceSerial}`);

      client.emit('apk:install:status', { requestId, status: 'transferring' });

      const sent = this.agentGateway.sendToComputerWithBinary(
        session.computerId,
        'INSTALL_APK',
        { serial: session.deviceSerial, fileName: meta.fileName, requestId },
        fileData,
      );

      if (!sent) {
        client.emit('apk:install:status', { requestId, status: 'failed', message: 'Agent not connected' });
      }
    });
  }

  async handleDisconnect(client: Socket) {
    this.clientSockets.delete(client.id);
    const session = this.activeSessions.get(client.id);
    if (session) {
      try {
        // Notify agent to stop scrcpy
        this.agentGateway.sendToComputer(session.computerId, 'STOP_SCRCPY', {
          serial: session.deviceSerial,
        });

        // End the session in DB with input activity summary
        const dbSession = await this.sessionRepository.findById(session.sessionId);
        if (dbSession?.isActive()) {
          const totalInputs = Object.values(session.inputCounts).reduce((a, b) => a + b, 0);
          dbSession.inputCount = totalInputs;
          dbSession.actionSummary = totalInputs > 0 ? JSON.stringify(session.inputCounts) : undefined;
          dbSession.end();
          await this.sessionRepository.update(dbSession);
        }

        // Mark device as online again + notify waitlist
        const device = await this.deviceRepository.findByComputerIdAndSerial(session.computerId, session.deviceSerial);
        if (device) {
          device.markOnline();
          await this.deviceRepository.update(device);

          // Notify users waiting for this device
          const notified = await this.notifyWaitlist.execute(device.id);
          const deviceName = device.nickname || device.model || device.serial;
          for (const reservation of notified) {
            this.notificationGateway.notifyDeviceAvailable(reservation.userId, {
              deviceId: device.id,
              deviceName,
            });
          }
        }
      } catch (err) {
        this.logger.error(`Error during scrcpy disconnect cleanup: ${err}`);
      }

      this.activeSessions.delete(client.id);
      this.logger.log(`Scrcpy session ended for device: ${session.deviceSerial}`);
    }
  }

  @SubscribeMessage('scrcpy:start')
  async handleStartScrcpy(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { sessionId: string; deviceId: string; preferredCodec?: string },
  ) {
    const device = await this.deviceRepository.findById(data.deviceId);
    if (!device) {
      client.emit('scrcpy:error', { message: 'Device not found' });
      return;
    }

    const computerId = device.computerId;

    this.logger.log(`Requesting scrcpy start for device ${device.serial} on computer ${computerId} (codec: ${data.preferredCodec || 'h264'})`);

    // Send start command to the specific agent
    const sent = this.agentGateway.sendToComputer(computerId, 'START_SCRCPY', {
      serial: device.serial,
      requestId: data.sessionId,
      preferredCodec: data.preferredCodec || 'h264',
    });

    if (!sent) {
      client.emit('scrcpy:error', { message: 'Agent not connected' });
      return;
    }

    // Store pending session
    this.activeSessions.set(client.id, {
      clientSocketId: client.id,
      computerId,
      deviceSerial: device.serial,
      agentWsPort: 0,
      sessionId: data.sessionId,
      inputCounts: {},
    });

    client.emit('scrcpy:connecting', {
      message: 'Requesting device connection...',
      deviceSerial: device.serial,
    });
  }

  @SubscribeMessage('scrcpy:input')
  handleScrcpyInput(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: Record<string, unknown>,
  ) {
    const session = this.activeSessions.get(client.id);
    if (!session) return;

    // Track input counts by type
    const inputType = (data.type as string) || 'unknown';
    session.inputCounts[inputType] = (session.inputCounts[inputType] || 0) + 1;

    // Forward input events to the specific agent
    this.agentGateway.sendToComputer(session.computerId, 'SCRCPY_INPUT', {
      serial: session.deviceSerial,
      input: data,
    });
  }

  @SubscribeMessage('scrcpy:stop')
  async handleStopScrcpy(@ConnectedSocket() client: Socket) {
    const session = this.activeSessions.get(client.id);
    if (!session) return;

    this.agentGateway.sendToComputer(session.computerId, 'STOP_SCRCPY', {
      serial: session.deviceSerial,
    });

    this.activeSessions.delete(client.id);
    client.emit('scrcpy:stopped');
  }

  /** Called when agent reports scrcpy is ready */
  notifyScrcpyReady(computerId: string, serial: string, wsPort: number, codec?: string) {
    for (const [, session] of this.activeSessions) {
      if (session.computerId === computerId && session.deviceSerial === serial) {
        session.agentWsPort = wsPort;
        const clientSocket = this.clientSockets.get(session.clientSocketId);
        if (clientSocket?.connected) {
          clientSocket.emit('scrcpy:ready', {
            wsPort,
            serial,
            computerId,
            codec: codec || 'png',
          });
          this.logger.log(`Scrcpy ready for ${serial} (codec: ${codec}), notified client ${session.clientSocketId}`);
        }
        return;
      }
    }
  }

  /** Forward video frame from agent to web client */
  forwardVideoFrame(serial: string, frameData: Buffer, codec?: string, frameType?: string) {
    for (const [, session] of this.activeSessions) {
      if (session.deviceSerial === serial) {
        const clientSocket = this.clientSockets.get(session.clientSocketId);
        if (clientSocket?.connected) {
          clientSocket.emit('scrcpy:frame', { codec, frameType }, frameData);
        }
      }
    }
  }

  // ---- Action Playback ----

  @SubscribeMessage('scrcpy:playback:start')
  async handlePlaybackStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { actionSequenceId: string },
  ) {
    const session = this.activeSessions.get(client.id);
    if (!session) {
      client.emit('scrcpy:playback:error', { message: 'No active session' });
      return;
    }

    const seq = await this.actionSequenceRepository.findById(data.actionSequenceId);
    if (!seq) {
      client.emit('scrcpy:playback:error', { message: 'Action sequence not found' });
      return;
    }

    this.logger.log(`Starting playback of ${seq.actionCount} actions on ${session.deviceSerial}`);
    this.agentGateway.sendToComputer(session.computerId, 'PLAYBACK_ACTIONS', {
      serial: session.deviceSerial,
      actions: seq.actions,
    });

    client.emit('scrcpy:playback:started', { actionCount: seq.actionCount, duration: seq.duration });
  }

  @SubscribeMessage('scrcpy:playback:stop')
  handlePlaybackStop(@ConnectedSocket() client: Socket) {
    const session = this.activeSessions.get(client.id);
    if (!session) return;

    this.agentGateway.sendToComputer(session.computerId, 'STOP_PLAYBACK', {
      serial: session.deviceSerial,
    });

    client.emit('scrcpy:playback:stopped');
  }

  /** Forward playback progress from agent to client */
  forwardPlaybackProgress(serial: string, currentIndex: number, total: number) {
    for (const [, session] of this.activeSessions) {
      if (session.deviceSerial === serial) {
        const clientSocket = this.clientSockets.get(session.clientSocketId);
        if (clientSocket?.connected) {
          clientSocket.emit('scrcpy:playback:progress', { currentIndex, total });
        }
      }
    }
  }

  /** Forward playback done from agent to client */
  forwardPlaybackDone(serial: string) {
    for (const [, session] of this.activeSessions) {
      if (session.deviceSerial === serial) {
        const clientSocket = this.clientSockets.get(session.clientSocketId);
        if (clientSocket?.connected) {
          clientSocket.emit('scrcpy:playback:done');
        }
      }
    }
  }

  /** Forward APK install result from agent to client */
  forwardApkInstallResult(data: ApkInstallResultMessage) {
    for (const [, session] of this.activeSessions) {
      if (session.deviceSerial === data.serial) {
        const clientSocket = this.clientSockets.get(session.clientSocketId);
        if (clientSocket?.connected) {
          clientSocket.emit('apk:install:status', {
            requestId: data.requestId,
            status: data.status,
            message: data.message,
          });
        }
      }
    }
  }
}
