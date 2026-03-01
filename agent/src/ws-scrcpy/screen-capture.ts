import { spawn, ChildProcess } from 'child_process';
import { EventEmitter } from 'events';

export interface ScreenCaptureOptions {
  serial: string;
  adbPath: string;
  fps?: number;
  quality?: number;
}

/**
 * ADB screencap-based screen capture.
 * Captures PNG screenshots at a target FPS using `adb exec-out screencap -p`.
 *
 * Emits:
 *  - 'frame' (Buffer) — a PNG image buffer
 *  - 'error' (Error) — capture error
 *  - 'stopped' — capture stopped
 */
export class ScreenCapture extends EventEmitter {
  private running = false;
  private capturing = false;
  private timer: NodeJS.Timeout | null = null;
  private readonly serial: string;
  private readonly adbPath: string;
  private readonly intervalMs: number;

  constructor(options: ScreenCaptureOptions) {
    super();
    this.serial = options.serial;
    this.adbPath = options.adbPath;
    this.intervalMs = Math.floor(1000 / (options.fps || 10));
  }

  start(): void {
    if (this.running) return;
    this.running = true;

    // Capture loop
    this.timer = setInterval(() => this.captureFrame(), this.intervalMs);
    // First frame immediately
    this.captureFrame();
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.emit('stopped');
  }

  isRunning(): boolean {
    return this.running;
  }

  private captureFrame(): void {
    if (!this.running || this.capturing) return;
    this.capturing = true;

    const chunks: Buffer[] = [];
    const proc = spawn(this.adbPath, [
      '-s', this.serial, 'exec-out', 'screencap', '-p',
    ]);

    proc.stdout.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });

    proc.on('close', (code) => {
      this.capturing = false;
      if (code === 0 && chunks.length > 0) {
        this.emit('frame', Buffer.concat(chunks));
      }
    });

    proc.on('error', (err) => {
      this.capturing = false;
      this.emit('error', err);
    });

    // Kill if takes too long, ensure flag reset
    setTimeout(() => {
      if (this.capturing) {
        proc.kill('SIGKILL');
        this.capturing = false;
      }
    }, 3000);
  }
}
