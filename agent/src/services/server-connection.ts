import { io, Socket } from 'socket.io-client';
import * as os from 'os';
import { AgentConfig } from '../config';
import {
  AgentHelloMessage,
  DevicesSyncMessage,
  DeviceInfo,
  ServerToAgentMessage,
} from '@testfarm/shared';

export class ServerConnection {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = Infinity;

  constructor(private readonly config: AgentConfig) {}

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket = io(this.config.serverWsUrl, {
        transports: ['websocket'],
        reconnection: true,
        reconnectionDelay: 3000,
        reconnectionDelayMax: 30000,
      });

      this.socket.on('connect', () => {
        console.log('Connected to TestFarm server');
        this.reconnectAttempts = 0;

        const hello: AgentHelloMessage = {
          type: 'AGENT_HELLO',
          agentKey: this.config.agentKey,
          hostname: os.hostname(),
          os: os.platform(),
          osVersion: os.release(),
          ip: this.getLocalIp(),
        };

        this.socket!.emit('AGENT_HELLO', hello);
        resolve();
      });

      this.socket.on('AUTH_OK', (data: { computerId: string }) => {
        console.log(`Authenticated as computer: ${data.computerId}`);
      });

      this.socket.on('AUTH_FAIL', (data: { reason: string }) => {
        console.error(`Authentication failed: ${data.reason}`);
        this.disconnect();
        reject(new Error(data.reason));
      });

      this.socket.on('START_SCRCPY', (data: { serial: string; requestId: string }) => {
        console.log(`Start scrcpy requested for device: ${data.serial}`);
        // Will be handled by ScrcpyService
        this.emit('start-scrcpy', data);
      });

      this.socket.on('STOP_SCRCPY', (data: { serial: string }) => {
        console.log(`Stop scrcpy requested for device: ${data.serial}`);
        this.emit('stop-scrcpy', data);
      });

      this.socket.on('disconnect', () => {
        console.log('Disconnected from server');
        this.reconnectAttempts++;
      });

      this.socket.on('connect_error', (error) => {
        console.error('Connection error:', error.message);
      });
    });
  }

  syncDevices(devices: DeviceInfo[]): void {
    if (!this.socket?.connected) return;

    const msg: DevicesSyncMessage = {
      type: 'DEVICES_SYNC',
      devices,
    };

    this.socket.emit('DEVICES_SYNC', msg);
  }

  notifyScrcpyReady(serial: string, wsPort: number): void {
    if (!this.socket?.connected) return;

    this.socket.emit('SCRCPY_READY', {
      type: 'SCRCPY_READY',
      serial,
      wsPort,
    });
  }

  on(event: string, handler: (...args: any[]) => void): void {
    this.socket?.on(event, handler);
  }

  private emit(event: string, data: any): void {
    this.socket?.emit(event, data);
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  private getLocalIp(): string {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          return iface.address;
        }
      }
    }
    return '127.0.0.1';
  }
}
