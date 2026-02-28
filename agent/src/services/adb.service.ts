import { execSync } from 'child_process';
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
  } {
    try {
      const getProp = (prop: string) => {
        try {
          return execSync(
            `${this.adbPath} -s ${serial} shell getprop ${prop}`,
            { encoding: 'utf-8', timeout: 5000 },
          ).trim();
        } catch {
          return undefined;
        }
      };

      const model = getProp('ro.product.model');
      const manufacturer = getProp('ro.product.manufacturer');
      const osVersion = getProp('ro.build.version.release');

      let screenResolution: string | undefined;
      try {
        const wmSize = execSync(`${this.adbPath} -s ${serial} shell wm size`, {
          encoding: 'utf-8',
          timeout: 5000,
        }).trim();
        const match = wmSize.match(/(\d+x\d+)/);
        if (match) screenResolution = match[1];
      } catch {}

      let batteryLevel: number | undefined;
      try {
        const battery = execSync(
          `${this.adbPath} -s ${serial} shell dumpsys battery | grep level`,
          { encoding: 'utf-8', timeout: 5000 },
        ).trim();
        const match = battery.match(/level:\s*(\d+)/);
        if (match) batteryLevel = parseInt(match[1], 10);
      } catch {}

      return { model, manufacturer, osVersion, screenResolution, batteryLevel };
    } catch {
      return {};
    }
  }
}
