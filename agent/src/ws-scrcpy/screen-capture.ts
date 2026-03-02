import { spawn } from 'child_process';
import { EventEmitter } from 'events';

export interface ScreenCaptureOptions {
  serial: string;
  adbPath: string;
  fps?: number;
}

/**
 * ADB screencap-based screen capture.
 * Captures PNG screenshots sequentially using `adb exec-out screencap -p`.
 * Each capture waits for the previous one to finish before starting the next.
 *
 * Emits:
 *  - 'frame' (Buffer) — a PNG image buffer
 *  - 'error' (Error) — capture error
 *  - 'stopped' — capture stopped
 */
export class ScreenCapture extends EventEmitter {
  private running = false;
  private readonly serial: string;
  private readonly adbPath: string;
  private readonly minIntervalMs: number;
  private frameCount = 0;
  private errorCount = 0;

  constructor(options: ScreenCaptureOptions) {
    super();
    this.serial = options.serial;
    this.adbPath = options.adbPath;
    this.minIntervalMs = Math.floor(1000 / (options.fps || 5));
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    console.log(`[screencap:${this.serial}] Starting PNG capture (sequential, minInterval: ${this.minIntervalMs}ms, adb: ${this.adbPath})`);
    this.captureLoop();
  }

  stop(): void {
    this.running = false;
    this.emit('stopped');
  }

  isRunning(): boolean {
    return this.running;
  }

  /** Sequential capture loop: capture → emit → wait → repeat */
  private captureLoop(): void {
    if (!this.running) return;

    const startTime = Date.now();
    this.captureOnce((frame) => {
      if (!this.running) return;

      if (frame) {
        this.frameCount++;
        if (this.frameCount === 1 || this.frameCount % 100 === 0) {
          console.log(`[screencap:${this.serial}] Frame #${this.frameCount} (${frame.length} bytes, ${Date.now() - startTime}ms)`);
        }
        this.emit('frame', frame);
      }

      // Wait at least minIntervalMs between captures
      const elapsed = Date.now() - startTime;
      const wait = Math.max(0, this.minIntervalMs - elapsed);
      setTimeout(() => this.captureLoop(), wait);
    });
  }

  /** Run a single adb screencap and call back with the result (or null on failure) */
  private captureOnce(cb: (frame: Buffer | null) => void): void {
    const chunks: Buffer[] = [];
    let stderrData = '';
    let done = false;

    const finish = (frame: Buffer | null) => {
      if (done) return;
      done = true;
      cb(frame);
    };

    const proc = spawn(this.adbPath, [
      '-s', this.serial, 'exec-out', 'screencap', '-p',
    ]);

    proc.stdout.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });

    proc.stderr?.on('data', (chunk: Buffer) => {
      stderrData += chunk.toString();
    });

    proc.on('close', (code) => {
      if (code === 0 && chunks.length > 0) {
        finish(Buffer.concat(chunks));
      } else {
        this.errorCount++;
        if (this.errorCount <= 5 || this.errorCount % 50 === 0) {
          console.error(`[screencap:${this.serial}] Capture failed (code=${code}, chunks=${chunks.length}, stderr=${stderrData.trim() || 'none'}) [errors: ${this.errorCount}]`);
        }
        finish(null);
      }
    });

    proc.on('error', (err) => {
      console.error(`[screencap:${this.serial}] Process error: ${err.message}`);
      this.emit('error', err);
      finish(null);
    });

    // Safety timeout: kill if truly stuck (10s)
    setTimeout(() => {
      if (!done) {
        proc.kill();
        console.warn(`[screencap:${this.serial}] Capture timed out (10s)`);
        finish(null);
      }
    }, 10000);
  }
}
