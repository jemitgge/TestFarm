import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger, Inject } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { DEVICE_REPOSITORY, IDeviceRepository } from '../../domain/repositories/device.repository';
import { SESSION_REPOSITORY, ISessionRepository } from '../../domain/repositories/session.repository';
import { AgentGateway } from './agent.gateway';

interface ScrcpySession {
  clientSocketId: string;
  computerId: string;
  deviceSerial: string;
  agentWsPort: number;
  sessionId: string;
}

@WebSocketGateway({ namespace: '/ws/scrcpy', cors: true })
export class ScrcpyProxyGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ScrcpyProxyGateway.name);
  // Map: clientSocketId → ScrcpySession
  private readonly activeSessions = new Map<string, ScrcpySession>();

  constructor(
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepository: IDeviceRepository,
    @Inject(SESSION_REPOSITORY)
    private readonly sessionRepository: ISessionRepository,
    private readonly agentGateway: AgentGateway,
  ) {}

  handleConnection(client: Socket) {
    this.logger.log(`Scrcpy client connected: ${client.id}`);
  }

  async handleDisconnect(client: Socket) {
    const session = this.activeSessions.get(client.id);
    if (session) {
      // Notify agent to stop scrcpy
      this.agentGateway.server.emit('STOP_SCRCPY', {
        serial: session.deviceSerial,
      });

      // End the session in DB
      const dbSession = await this.sessionRepository.findById(session.sessionId);
      if (dbSession?.isActive()) {
        dbSession.end();
        await this.sessionRepository.update(dbSession);
      }

      // Mark device as online again
      const device = await this.deviceRepository.findById(session.sessionId);
      if (device) {
        device.markOnline();
        await this.deviceRepository.update(device);
      }

      this.activeSessions.delete(client.id);
      this.logger.log(`Scrcpy session ended for device: ${session.deviceSerial}`);
    }
  }

  @SubscribeMessage('scrcpy:start')
  async handleStartScrcpy(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { sessionId: string; deviceId: string },
  ) {
    const device = await this.deviceRepository.findById(data.deviceId);
    if (!device) {
      client.emit('scrcpy:error', { message: 'Device not found' });
      return;
    }

    // Find which computer this device belongs to
    const computerId = device.computerId;

    // Request agent to start scrcpy for this device
    this.logger.log(`Requesting scrcpy start for device ${device.serial} on computer ${computerId}`);

    // Send start command to the agent
    // The agent will respond with SCRCPY_READY event containing the wsPort
    this.agentGateway.server.emit('START_SCRCPY', {
      serial: device.serial,
      requestId: data.sessionId,
    });

    // Store pending session
    this.activeSessions.set(client.id, {
      clientSocketId: client.id,
      computerId,
      deviceSerial: device.serial,
      agentWsPort: 0, // Will be updated when agent responds
      sessionId: data.sessionId,
    });

    client.emit('scrcpy:connecting', {
      message: 'Requesting device connection...',
      deviceSerial: device.serial,
    });
  }

  @SubscribeMessage('scrcpy:input')
  handleScrcpyInput(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { type: string; [key: string]: any },
  ) {
    const session = this.activeSessions.get(client.id);
    if (!session) return;

    // Forward input events to the agent's ws-scrcpy
    this.agentGateway.server.emit('scrcpy:input', {
      serial: session.deviceSerial,
      input: data,
    });
  }

  @SubscribeMessage('scrcpy:stop')
  async handleStopScrcpy(@ConnectedSocket() client: Socket) {
    const session = this.activeSessions.get(client.id);
    if (!session) return;

    this.agentGateway.server.emit('STOP_SCRCPY', {
      serial: session.deviceSerial,
    });

    this.activeSessions.delete(client.id);
    client.emit('scrcpy:stopped');
  }

  // Called when agent reports scrcpy is ready
  notifyScrcpyReady(computerId: string, serial: string, wsPort: number) {
    for (const [socketId, session] of this.activeSessions) {
      if (session.computerId === computerId && session.deviceSerial === serial) {
        session.agentWsPort = wsPort;
        this.server.to(socketId).emit('scrcpy:ready', {
          wsPort,
          serial,
          computerId,
        });
        this.logger.log(`Scrcpy ready for ${serial}, notified client ${socketId}`);
        return;
      }
    }
  }

  // Forward video frame from agent to client
  forwardVideoFrame(serial: string, frameData: Buffer) {
    for (const [socketId, session] of this.activeSessions) {
      if (session.deviceSerial === serial) {
        this.server.to(socketId).emit('scrcpy:frame', frameData);
      }
    }
  }
}
