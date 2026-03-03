import { ScreenCapture } from '../ws-scrcpy/screen-capture';
import { H264Stream, H264FrameEvent } from '../ws-scrcpy/h264-stream';
import { InputController, InputEvent } from '../ws-scrcpy/input-controller';

export type Codec = 'h264' | 'png';

interface ScrcpyInstance {
  serial: string;
  stream: H264Stream | ScreenCapture;
  input: InputController;
  codec: Codec;
}

type FrameHandler = (
  serial: string,
  codec: string,
  frameType: string,
  frame: Buffer,
) => void;

export class ScrcpyService {
  private readonly instances = new Map<string, ScrcpyInstance>();
  private onFrame: FrameHandler | null = null;

  constructor(private readonly adbPath: string = 'adb') {}

  /** Register a callback for outgoing video frames */
  setFrameHandler(handler: FrameHandler): void {
    this.onFrame = handler;
  }

  /**
   * Start screen streaming for a device.
   * Tries H.264 (screenrecord) first; falls back to PNG (screencap) if unsupported.
   * @returns the codec actually used
   */
  async startScrcpy(serial: string, preferredCodec: Codec = 'h264'): Promise<Codec> {
    // If already running, stop first so the new client gets fresh config+key frames
    if (this.instances.has(serial)) {
      console.log(`[scrcpy:${serial}] Restarting for new client connection`);
      this.stopScrcpy(serial);
    }

    console.log(`Starting screen capture for device ${serial} (preferred: ${preferredCodec})`);
    const input = new InputController(serial, this.adbPath);

    if (preferredCodec === 'png') {
      this.startPng(serial, input);
      return 'png';
    }

    // Try H.264 first
    return new Promise<Codec>((resolve) => {
      const h264 = new H264Stream(serial, this.adbPath);
      let decided = false;

      const fallback = () => {
        if (decided) return;
        decided = true;
        h264.stop();
        console.log(`[scrcpy:${serial}] H.264 unavailable, falling back to PNG`);
        this.startPng(serial, input);
        resolve('png');
      };

      h264.on('frame', (ev: H264FrameEvent) => {
        if (!decided) {
          decided = true;
          this.instances.set(serial, { serial, stream: h264, input, codec: 'h264' });
          console.log(`[scrcpy:${serial}] H.264 streaming active`);
          resolve('h264');
        }
        this.onFrame?.(serial, 'h264', ev.frameType, ev.data);
      });

      h264.on('unsupported', fallback);
      h264.on('error', fallback);

      // Timeout — if no frame within 10 s, fall back
      // Some devices need extra time for hardware encoder warm-up
      setTimeout(() => { if (!decided) fallback(); }, 10_000);

      h264.start();
    });
  }

  handleInput(serial: string, event: InputEvent): void {
    this.instances.get(serial)?.input.handleInput(event);
  }

  stopScrcpy(serial: string): void {
    const inst = this.instances.get(serial);
    if (!inst) return;
    console.log(`Stopping screen capture for device ${serial}`);
    inst.stream.stop();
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

  /* ── private ────────────────────────────────────── */

  private startPng(serial: string, input: InputController): void {
    const capture = new ScreenCapture({ serial, adbPath: this.adbPath, fps: 10 });

    capture.on('frame', (frame: Buffer) => {
      this.onFrame?.(serial, 'png', 'full', frame);
    });
    capture.on('error', (err: Error) => {
      console.error(`[scrcpy:${serial}] Capture error:`, err.message);
    });
    capture.on('stopped', () => {
      console.log(`[scrcpy:${serial}] Capture stopped`);
      this.instances.delete(serial);
    });

    this.instances.set(serial, { serial, stream: capture, input, codec: 'png' });
    capture.start();
  }
}
