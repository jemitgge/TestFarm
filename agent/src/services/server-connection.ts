import { io, Socket } from 'socket.io-client';
import * as os from 'os';
import { AgentConfig } from '../config';
import {
  AgentHelloMessage,
  DevicesSyncMessage,
  DeviceInfo,
} from '@testfarm/shared';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type EventHandler = (...args: any[]) => void;

export class ServerConnection {
  private socket: Socket | null = null;
  private readonly handlers = new Map<string, EventHandler[]>();

  constructor(private readonly config: AgentConfig) {}

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket = io(this.config.serverWsUrl, {
        transports: ['websocket'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 10000,
      });

      this.socket.on('connect', () => {
        console.log('Connected to TestFarm server');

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

      this.socket.on('disconnect', () => {
        console.log('Disconnected from server');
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

  /** Send a video frame/chunk to the server with codec metadata */
  sendFrame(serial: string, codec: string, frameType: string, frameData: Buffer): void {
    if (!this.socket?.connected) return;
    this.socket.emit('SCRCPY_FRAME', { serial, codec, frameType }, frameData);
  }

  notifyScrcpyReady(serial: string, codec: 'h264' | 'png' = 'png'): void {
    if (!this.socket?.connected) return;
    this.socket.emit('SCRCPY_READY', {
      type: 'SCRCPY_READY',
      serial,
      wsPort: 0,
      codec,
    });
  }

  /** Register a handler for server events */
  on(event: string, handler: EventHandler): void {
    this.socket?.on(event, handler);
  }

  /** Emit an event to the server */
  emit(event: string, data: unknown): void {
    if (!this.socket?.connected) return;
    this.socket.emit(event, data);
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
