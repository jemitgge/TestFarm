import { ChildProcess, spawn } from 'child_process';
import * as path from 'path';

interface ScrcpyInstance {
  serial: string;
  process: ChildProcess;
  wsPort: number;
}

export class ScrcpyService {
  private readonly instances = new Map<string, ScrcpyInstance>();
  private nextPort: number;

  constructor(private readonly basePort: number = 8886) {
    this.nextPort = basePort;
  }

  async startScrcpy(serial: string): Promise<number> {
    // If already running for this device, return existing port
    const existing = this.instances.get(serial);
    if (existing) {
      return existing.wsPort;
    }

    const wsPort = this.nextPort++;

    // ws-scrcpy server will be started here
    // For now, we use scrcpy's built-in server mode
    // The actual ws-scrcpy integration will be the forked module
    console.log(`Starting ws-scrcpy for device ${serial} on port ${wsPort}`);

    try {
      // Start scrcpy with WebSocket server mode
      // This assumes ws-scrcpy is built and available
      const wsScrcpyPath = path.resolve(__dirname, '../ws-scrcpy');

      const proc = spawn('node', [
        path.join(wsScrcpyPath, 'dist/index.js'),
        '--port', wsPort.toString(),
        '--serial', serial,
      ], {
        cwd: wsScrcpyPath,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          WS_SCRCPY_PORT: wsPort.toString(),
          DEVICE_SERIAL: serial,
        },
      });

      proc.stdout?.on('data', (data: Buffer) => {
        console.log(`[scrcpy:${serial}] ${data.toString().trim()}`);
      });

      proc.stderr?.on('data', (data: Buffer) => {
        console.error(`[scrcpy:${serial}] ${data.toString().trim()}`);
      });

      proc.on('exit', (code) => {
        console.log(`[scrcpy:${serial}] Process exited with code ${code}`);
        this.instances.delete(serial);
      });

      this.instances.set(serial, { serial, process: proc, wsPort });

      // Wait briefly for the server to start
      await new Promise((resolve) => setTimeout(resolve, 2000));

      return wsPort;
    } catch (error) {
      console.error(`Failed to start scrcpy for ${serial}:`, error);
      throw error;
    }
  }

  stopScrcpy(serial: string): void {
    const instance = this.instances.get(serial);
    if (!instance) return;

    console.log(`Stopping ws-scrcpy for device ${serial}`);
    instance.process.kill('SIGTERM');
    this.instances.delete(serial);
  }

  stopAll(): void {
    for (const [serial] of this.instances) {
      this.stopScrcpy(serial);
    }
  }

  isRunning(serial: string): boolean {
    return this.instances.has(serial);
  }

  getPort(serial: string): number | undefined {
    return this.instances.get(serial)?.wsPort;
  }
}
