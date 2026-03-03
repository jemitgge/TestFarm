import { execSync, exec } from 'child_process';
import { DeviceInfo, DeviceStatus } from '@testfarm/shared';

export class AdbService {
  constructor(private readonly adbPath: string = 'adb') {}

  getConnectedDevices(): DeviceInfo[] {
    try {
      const output = execSync(`${this.adbPath} devices -l`, {
        encoding: 'utf-8',
        timeout: 10000,
      });

      const lines = output.trim().split('\n').slice(1); // Skip header
      const devices: DeviceInfo[] = [];

      for (const line of lines) {
        if (!line.trim()) continue;

        const parts = line.trim().split(/\s+/);
        const serial = parts[0];
        const state = parts[1];

        if (state !== 'device') continue;

        const props = this.parseDeviceProps(line);
        const details = this.getDeviceDetails(serial);

        devices.push({
          serial,
          model: props.model || details.model || 'Unknown',
          manufacturer: details.manufacturer || 'Unknown',
          osVersion: details.osVersion || '',
          screenResolution: details.screenResolution,
          batteryLevel: details.batteryLevel,
          ramSize: details.ramSize,
          status: DeviceStatus.ONLINE,
        });
      }

      return devices;
    } catch (error) {
      console.error('Failed to get ADB devices:', error);
      return [];
    }
  }

  private parseDeviceProps(line: string): Record<string, string> {
    const props: Record<string, string> = {};
    const matches = line.matchAll(/(\w+):(\S+)/g);
    for (const match of matches) {
      props[match[1]] = match[2];
    }
    return props;
  }

  private getDeviceDetails(serial: string): {
    model?: string;
    manufacturer?: string;
    osVersion?: string;
    screenResolution?: string;
    batteryLevel?: number;
    ramSize?: string;
  } {
    try {
      const shellExec = (cmd: string): string | undefined => {
        try {
          return execSync(
            `${this.adbPath} -s ${serial} shell ${cmd}`,
            { encoding: 'utf-8', timeout: 5000 },
          ).trim() || undefined;
        } catch {
          return undefined;
        }
      };

      // Run all queries in parallel using child_process.exec + Promise
      const model = shellExec('getprop ro.product.model');
      const manufacturer = shellExec('getprop ro.product.manufacturer');
      const osVersion = shellExec('getprop ro.build.version.release');

      let screenResolution: string | undefined;
      const wmSize = shellExec('wm size');
      if (wmSize) {
        const match = wmSize.match(/(\d+x\d+)/);
        if (match) screenResolution = match[1];
      }

      let batteryLevel: number | undefined;
      const battery = shellExec('dumpsys battery | grep level');
      if (battery) {
        const match = battery.match(/level:\s*(\d+)/);
        if (match) batteryLevel = parseInt(match[1], 10);
      }

      let ramSize: string | undefined;
      const memInfo = shellExec('cat /proc/meminfo | grep MemTotal');
      if (memInfo) {
        const match = memInfo.match(/MemTotal:\s*(\d+)/);
        if (match) {
          const kb = parseInt(match[1], 10);
          const gb = Math.round(kb / 1024 / 1024);
          ramSize = gb >= 1 ? `${gb} GB` : `${Math.round(kb / 1024)} MB`;
        }
      }

      return { model, manufacturer, osVersion, screenResolution, batteryLevel, ramSize };
    } catch {
      return {};
    }
  }

  /** Async version: queries device properties in parallel */
  async getConnectedDevicesAsync(): Promise<DeviceInfo[]> {
    try {
      const output = execSync(`${this.adbPath} devices -l`, {
        encoding: 'utf-8',
        timeout: 10000,
      });

      const lines = output.trim().split('\n').slice(1);
      const devices: DeviceInfo[] = [];

      const devicePromises = lines
        .filter((line) => line.trim() && line.trim().split(/\s+/)[1] === 'device')
        .map(async (line) => {
          const parts = line.trim().split(/\s+/);
          const serial = parts[0];
          const props = this.parseDeviceProps(line);
          const details = await this.getDeviceDetailsAsync(serial);

          return {
            serial,
            model: props.model || details.model || 'Unknown',
            manufacturer: details.manufacturer || 'Unknown',
            osVersion: details.osVersion || '',
            screenResolution: details.screenResolution,
            batteryLevel: details.batteryLevel,
            ramSize: details.ramSize,
            status: DeviceStatus.ONLINE,
          } as DeviceInfo;
        });

      devices.push(...await Promise.all(devicePromises));
      return devices;
    } catch (error) {
      console.error('Failed to get ADB devices:', error);
      return [];
    }
  }

  private getDeviceDetailsAsync(serial: string): Promise<{
    model?: string;
    manufacturer?: string;
    osVersion?: string;
    screenResolution?: string;
    batteryLevel?: number;
    ramSize?: string;
  }> {
    const shellExec = (cmd: string): Promise<string | undefined> =>
      new Promise((resolve) => {
        exec(
          `${this.adbPath} -s ${serial} shell ${cmd}`,
          { timeout: 5000, encoding: 'utf-8' },
          (error, stdout) => resolve(error ? undefined : stdout.trim() || undefined),
        );
      });

    return Promise.all([
      shellExec('getprop ro.product.model'),
      shellExec('getprop ro.product.manufacturer'),
      shellExec('getprop ro.build.version.release'),
      shellExec('wm size'),
      shellExec('dumpsys battery | grep level'),
      shellExec('cat /proc/meminfo | grep MemTotal'),
    ]).then(([model, manufacturer, osVersion, wmSize, battery, memInfo]) => {
      let screenResolution: string | undefined;
      if (wmSize) {
        const match = wmSize.match(/(\d+x\d+)/);
        if (match) screenResolution = match[1];
      }

      let batteryLevel: number | undefined;
      if (battery) {
        const match = battery.match(/level:\s*(\d+)/);
        if (match) batteryLevel = parseInt(match[1], 10);
      }

      let ramSize: string | undefined;
      if (memInfo) {
        const match = memInfo.match(/MemTotal:\s*(\d+)/);
        if (match) {
          const kb = parseInt(match[1], 10);
          const gb = Math.round(kb / 1024 / 1024);
          ramSize = gb >= 1 ? `${gb} GB` : `${Math.round(kb / 1024)} MB`;
        }
      }

      return { model, manufacturer, osVersion, screenResolution, batteryLevel, ramSize };
    });
  }
}
