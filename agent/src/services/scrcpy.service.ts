import { ScreenCapture } from '../ws-scrcpy/screen-capture';
import { InputController, InputEvent } from '../ws-scrcpy/input-controller';

interface ScrcpyInstance {
  serial: string;
  capture: ScreenCapture;
  input: InputController;
}

export class ScrcpyService {
  private readonly instances = new Map<string, ScrcpyInstance>();
  private onFrame: ((serial: string, frame: Buffer) => void) | null = null;

  constructor(private readonly adbPath: string = 'adb') {}

  /** Register a callback for outgoing video frames */
  setFrameHandler(handler: (serial: string, frame: Buffer) => void): void {
    this.onFrame = handler;
  }

  async startScrcpy(serial: string): Promise<void> {
    if (this.instances.has(serial)) return;

    console.log(`Starting screen capture for device ${serial}`);

    const capture = new ScreenCapture({
      serial,
      adbPath: this.adbPath,
      fps: 10,
    });

    const input = new InputController(serial, this.adbPath);

    capture.on('frame', (frame: Buffer) => {
      this.onFrame?.(serial, frame);
    });

    capture.on('error', (err: Error) => {
      console.error(`[scrcpy:${serial}] Capture error:`, err.message);
    });

    capture.on('stopped', () => {
      console.log(`[scrcpy:${serial}] Capture stopped`);
      this.instances.delete(serial);
    });

    this.instances.set(serial, { serial, capture, input });
    capture.start();
  }

  handleInput(serial: string, event: InputEvent): void {
    const instance = this.instances.get(serial);
    if (!instance) return;
    instance.input.handleInput(event);
  }

  stopScrcpy(serial: string): void {
    const instance = this.instances.get(serial);
    if (!instance) return;

    console.log(`Stopping screen capture for device ${serial}`);
    instance.capture.stop();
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
}
