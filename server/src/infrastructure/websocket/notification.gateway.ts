import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { SkipThrottle } from '@nestjs/throttler';

@SkipThrottle()
@WebSocketGateway({ namespace: '/ws/notifications', cors: { origin: '*' } })
export class NotificationGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(NotificationGateway.name);
  // Map: userId → Set of socket IDs
  private readonly userSockets = new Map<string, Set<string>>();
  // Map: socketId → userId (reverse lookup for disconnect cleanup)
  private readonly socketToUser = new Map<string, string>();

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: Socket) {
    try {
      const token = client.handshake.auth?.token || client.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token);
      const userId = payload.sub;

      if (!this.userSockets.has(userId)) {
        this.userSockets.set(userId, new Set());
      }
      this.userSockets.get(userId)!.add(client.id);
      this.socketToUser.set(client.id, userId);

      this.logger.log(`Notification client connected: ${client.id} (user: ${userId})`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId = this.socketToUser.get(client.id);
    if (userId) {
      const sockets = this.userSockets.get(userId);
      if (sockets) {
        sockets.delete(client.id);
        if (sockets.size === 0) {
          this.userSockets.delete(userId);
        }
      }
      this.socketToUser.delete(client.id);
    }
  }

  /** Send device:available notification to a specific user */
  notifyDeviceAvailable(userId: string, data: { deviceId: string; deviceName: string }) {
    const sockets = this.userSockets.get(userId);
    if (!sockets || sockets.size === 0) {
      this.logger.log(`User ${userId} not connected — skipping notification`);
      return;
    }

    for (const socketId of sockets) {
      this.server.to(socketId).emit('device:available', data);
    }
    this.logger.log(`Notified user ${userId} — device "${data.deviceName}" available`);
  }
}
