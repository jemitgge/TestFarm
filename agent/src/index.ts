import { loadConfig } from './config';
import { AdbService } from './services/adb.service';
import { ServerConnection } from './services/server-connection';
import { DeviceMonitor } from './services/device-monitor';
import { ScrcpyService } from './services/scrcpy.service';
import type { InputEvent } from '@testfarm/shared';

async function main() {
  console.log('TestFarm Agent starting...');

  const config = loadConfig();
  console.log(`Server: ${config.serverUrl}`);
  console.log(`Computer ID: ${config.computerId}`);

  const adbService = new AdbService(config.adbPath);
  const serverConnection = new ServerConnection(config);
  const scrcpyService = new ScrcpyService(config.adbPath);
  const deviceMonitor = new DeviceMonitor(
    adbService,
    serverConnection,
    config.pollIntervalMs,
  );

  // Wire frame pipeline: ScrcpyService → ServerConnection → Server
  scrcpyService.setFrameHandler((serial, frame) => {
    serverConnection.sendFrame(serial, frame);
  });

  // Connect to server
  try {
    await serverConnection.connect();
  } catch (error) {
    console.error('Failed to connect to server:', error);
    process.exit(1);
  }

  // Handle scrcpy start/stop requests from server
  serverConnection.on('START_SCRCPY', async (data: { serial: string; requestId: string }) => {
    try {
      await scrcpyService.startScrcpy(data.serial);
      serverConnection.notifyScrcpyReady(data.serial);
      console.log(`Scrcpy started for ${data.serial}`);
    } catch (error) {
      console.error(`Failed to start scrcpy for ${data.serial}:`, error);
    }
  });

  serverConnection.on('STOP_SCRCPY', (data: { serial: string }) => {
    scrcpyService.stopScrcpy(data.serial);
    console.log(`Scrcpy stopped for ${data.serial}`);
  });

  // Handle input events from server → device
  serverConnection.on('SCRCPY_INPUT', (data: { serial: string; input: InputEvent }) => {
    scrcpyService.handleInput(data.serial, data.input);
  });

  // Start monitoring devices
  deviceMonitor.start();

  // Graceful shutdown
  const shutdown = () => {
    console.log('Shutting down...');
    deviceMonitor.stop();
    scrcpyService.stopAll();
    serverConnection.disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  console.log('TestFarm Agent is running.');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
