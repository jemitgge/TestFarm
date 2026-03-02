import { spawn, ChildProcess } from 'child_process';
import { EventEmitter } from 'events';

export interface H264FrameEvent {
  frameType: 'config' | 'key' | 'delta';
  codec?: string; // e.g. 'avc1.640029' — only for 'config'
  data: Buffer;
}

/**
 * Streams H.264 video from an Android device using:
 *   adb exec-out screenrecord --output-format=h264 --bit-rate N -
 *
 * Parses Annex B NAL units → emits categorised frames in AVCC format.
 *
 * Periodically restarts screenrecord to emit fresh IDR keyframes,
 * preventing corruption from accumulated P-frame errors.
 *
 * Events:
 *  - 'frame'       (H264FrameEvent)
 *  - 'unsupported' — device/Android doesn't support h264 output
 *  - 'error'       (Error)
 *  - 'stopped'
 */
export class H264Stream extends EventEmitter {
  private proc: ChildProcess | null = null;
  private running = false;
  private buf = Buffer.alloc(0);
  private sps: Buffer | null = null;
  private pps: Buffer | null = null;
  private needsKeyFrame = true; // First frame after config must be 'key'
  private restartTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly serial: string,
    private readonly adbPath: string = 'adb',
    private readonly bitRate: number = 8_000_000,
    private readonly idrIntervalSec: number = 30,
  ) {
    super();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.launch();
  }

  stop(): void {
    this.running = false;
    this.clearRestartTimer();
    this.proc?.kill('SIGKILL');
    this.proc = null;
    this.buf = Buffer.alloc(0);
    this.emit('stopped');
  }

  isRunning(): boolean {
    return this.running;
  }

  /* ── internal ────────────────────────────────────── */

  private clearRestartTimer(): void {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
  }

  private launch(): void {
    this.buf = Buffer.alloc(0);
    this.sps = null;
    this.pps = null;

    this.proc = spawn(this.adbPath, [
      '-s', this.serial,
      'exec-out',
      'screenrecord',
      '--output-format=h264',
      '--bit-rate', this.bitRate.toString(),
      '-',
    ]);

    let gotData = false;

    this.proc.stdout!.on('data', (chunk: Buffer) => {
      gotData = true;
      this.buf = Buffer.concat([this.buf, chunk]);
      this.drain();
    });

    this.proc.stderr!.on('data', (raw: Buffer) => {
      const msg = raw.toString().trim();
      if (!msg) return;
      console.error(`[h264:${this.serial}] ${msg}`);
      if (!gotData && /unknown option|error|unable|not supported/i.test(msg)) {
        this.running = false;
        this.clearRestartTimer();
        this.proc?.kill('SIGKILL');
        this.emit('unsupported');
      }
    });

    this.proc.on('close', (code) => {
      this.clearRestartTimer();
      if (this.running) {
        // screenrecord exited (180s limit or forced restart) → relaunch
        console.log(`[h264:${this.serial}] screenrecord exited (${code}), restarting…`);
        setTimeout(() => { if (this.running) this.launch(); }, 50);
      }
    });

    this.proc.on('error', () => {
      this.clearRestartTimer();
      if (this.running) {
        this.running = false;
        this.emit('unsupported');
      }
    });

    // Force-restart periodically to get fresh IDR keyframes.
    // This prevents corruption from accumulating when P-frames are lost.
    this.clearRestartTimer();
    this.restartTimer = setTimeout(() => {
      if (this.running && this.proc) {
        console.log(`[h264:${this.serial}] Forcing IDR restart (${this.idrIntervalSec}s interval)`);
        this.proc.kill('SIGKILL');
        // The 'close' handler will relaunch
      }
    }, this.idrIntervalSec * 1000);
  }

  /** Parse Annex-B stream → extract NAL units → emit frames */
  private drain(): void {
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const nal = this.nextNal();
      if (!nal) break;

      const type = nal[0] & 0x1f;

      if (type === 7) {
        this.sps = nal;
      } else if (type === 8) {
        this.pps = nal;
        if (this.sps) {
          this.needsKeyFrame = true;
          this.emit('frame', {
            frameType: 'config',
            codec: this.codecString(this.sps),
            data: this.avccConfig(this.sps, this.pps),
          } as H264FrameEvent);
        }
      } else if (type === 5 || (type === 1 && this.needsKeyFrame)) {
        // NAL type 5 = IDR. Some Android encoders use type 1 for IDR-equivalent
        // frames; treat the first frame after SPS/PPS as key regardless.
        this.needsKeyFrame = false;
        this.emit('frame', { frameType: 'key', data: this.wrap(nal) } as H264FrameEvent);
      } else if (type === 1) {
        this.emit('frame', { frameType: 'delta', data: this.wrap(nal) } as H264FrameEvent);
      }
      // ignore SEI (6), AUD (9), etc.
    }
  }

  /** Return next NAL payload (without start-code) or null */
  private nextNal(): Buffer | null {
    const a = this.sc(0);
    if (a === -1) return null;
    const aLen = this.buf[a + 2] === 1 ? 3 : 4;
    const dataStart = a + aLen;
    const b = this.sc(dataStart);
    if (b === -1) {
      if (a > 0) this.buf = this.buf.subarray(a);
      if (this.buf.length > 2_000_000) this.buf = Buffer.alloc(0);
      return null;
    }
    const nal = this.buf.subarray(dataStart, b);
    this.buf = this.buf.subarray(b);
    return nal;
  }

  /** Find Annex-B start code (00 00 01 or 00 00 00 01) from offset */
  private sc(off: number): number {
    for (let i = off; i < this.buf.length - 3; i++) {
      if (this.buf[i] !== 0 || this.buf[i + 1] !== 0) continue;
      if (this.buf[i + 2] === 1) return i;
      if (this.buf[i + 2] === 0 && this.buf[i + 3] === 1) return i;
    }
    return -1;
  }

  /** NAL → AVCC (4-byte big-endian length prefix) */
  private wrap(nal: Buffer): Buffer {
    const out = Buffer.alloc(4 + nal.length);
    out.writeUInt32BE(nal.length, 0);
    nal.copy(out, 4);
    return out;
  }

  /** Build AVCDecoderConfigurationRecord from SPS + PPS */
  private avccConfig(sps: Buffer, pps: Buffer): Buffer {
    const c = Buffer.alloc(6 + 2 + sps.length + 1 + 2 + pps.length);
    let o = 0;
    c[o++] = 1;          // version
    c[o++] = sps[1];     // profile
    c[o++] = sps[2];     // compat
    c[o++] = sps[3];     // level
    c[o++] = 0xff;       // lengthSizeMinusOne=3 | reserved
    c[o++] = 0xe1;       // numSPS=1 | reserved
    c.writeUInt16BE(sps.length, o); o += 2;
    sps.copy(c, o); o += sps.length;
    c[o++] = 1;          // numPPS
    c.writeUInt16BE(pps.length, o); o += 2;
    pps.copy(c, o);
    return c;
  }

  private codecString(sps: Buffer): string {
    const h = (n: number) => n.toString(16).padStart(2, '0');
    return `avc1.${h(sps[1])}${h(sps[2])}${h(sps[3])}`;
  }
}
