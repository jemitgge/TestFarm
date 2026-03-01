import { DeviceInfo } from '@testfarm/shared';
import { AdbService } from './adb.service';
import { ServerConnection } from './server-connection';

export class DeviceMonitor {
  private interval: NodeJS.Timeout | null = null;
  private lastDevices: Map<string, DeviceInfo> = new Map();

  constructor(
    private readonly adbService: AdbService,
    private readonly serverConnection: ServerConnection,
    private readonly pollIntervalMs: number = 5000,
  ) {}

  start(): void {
    console.log(`Starting device monitor (poll interval: ${this.pollIntervalMs}ms)`);

    // Initial sync
    this.syncDevices();

    // Periodic polling
    this.interval = setInterval(() => {
      this.syncDevices();
    }, this.pollIntervalMs);
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  private async syncDevices(): Promise<void> {
    const devices = await this.adbService.getConnectedDevicesAsync();
    const currentSerials = new Set(devices.map((d) => d.serial));
    const previousSerials = new Set(this.lastDevices.keys());

    // Detect changes
    const hasChanges =
      currentSerials.size !== previousSerials.size ||
      [...currentSerials].some((s) => !previousSerials.has(s)) ||
      [...previousSerials].some((s) => !currentSerials.has(s));

    if (hasChanges) {
      console.log(`Device change detected: ${devices.length} device(s) connected`);
    }

    // Always sync to keep battery/status updated
    this.serverConnection.syncDevices(devices);

    // Update local state
    this.lastDevices.clear();
    for (const device of devices) {
      this.lastDevices.set(device.serial, device);
    }
  }
}
