import { loadConfig } from './config';
import { AdbService } from './services/adb.service';
import { ServerConnection } from './services/server-connection';
import { DeviceMonitor } from './services/device-monitor';
import { ScrcpyService, Codec } from './services/scrcpy.service';
import { PlaybackService } from './services/playback.service';
import { ApkInstallService } from './services/apk-install.service';
import type { InputEvent, RecordedAction } from '@testfarm/shared';

async function main() {
  console.log('TestFarm Agent starting...');

  const config = await loadConfig();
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
  let frameSentCount = 0;
  scrcpyService.setFrameHandler((serial, codec, frameType, frame) => {
    frameSentCount++;
    if (frameSentCount === 1 || frameSentCount % 100 === 0) {
      console.log(`[frame-pipeline] Sending frame #${frameSentCount} (${codec}/${frameType}, ${frame.length} bytes) for ${serial}`);
    }
    serverConnection.sendFrame(serial, codec, frameType, frame);
  });

  // Connect to server
  try {
    await serverConnection.connect();
  } catch (error) {
    console.error('Failed to connect to server:', error);
    process.exit(1);
  }

  // Stop scrcpy only on prolonged disconnects (not transient ones like IDR restart)
  let disconnectTimer: ReturnType<typeof setTimeout> | null = null;

  serverConnection.on('disconnect', () => {
    console.log('Server disconnected — will stop scrcpy if not reconnected in 60s');
    if (disconnectTimer) clearTimeout(disconnectTimer);
    disconnectTimer = setTimeout(() => {
      console.log('Permanent disconnect detected — stopping all scrcpy instances');
      scrcpyService.stopAll();
      disconnectTimer = null;
    }, 60000);
  });

  serverConnection.on('connect', () => {
    if (disconnectTimer) {
      console.log('Reconnected — canceling scrcpy cleanup timer');
      clearTimeout(disconnectTimer);
      disconnectTimer = null;
    }
  });

  // Handle scrcpy start/stop requests from server
  serverConnection.on('START_SCRCPY', async (data: { serial: string; requestId: string; preferredCodec?: Codec }) => {
    try {
      const codec = await scrcpyService.startScrcpy(data.serial, data.preferredCodec || 'h264');
      serverConnection.notifyScrcpyReady(data.serial, codec);
      console.log(`Scrcpy started for ${data.serial} (codec: ${codec})`);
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

  // ---- Action Playback ----
  const playbackService = new PlaybackService(scrcpyService);

  playbackService.setProgressHandler((serial, currentIndex, total) => {
    serverConnection.emit('PLAYBACK_PROGRESS', { serial, currentIndex, total });
  });

  playbackService.setDoneHandler((serial) => {
    serverConnection.emit('PLAYBACK_DONE', { serial });
  });

  serverConnection.on('PLAYBACK_ACTIONS', (data: { serial: string; actions: RecordedAction[] }) => {
    playbackService.startPlayback(data.serial, data.actions);
  });

  serverConnection.on('STOP_PLAYBACK', (data: { serial: string }) => {
    playbackService.stopPlayback(data.serial);
  });

  // ---- APK Install ----
  const apkInstallService = new ApkInstallService(config.adbPath);

  apkInstallService.setStatusHandler((serial, requestId, status, message) => {
    serverConnection.emit('APK_INSTALL_RESULT', { serial, requestId, status, message });
  });

  serverConnection.on('INSTALL_APK', (data: { serial: string; fileName: string; requestId: string }, fileData: Buffer) => {
    console.log(`[apk] Received APK: ${data.fileName} (${(fileData.length / 1024 / 1024).toFixed(1)}MB) for ${data.serial}`);
    apkInstallService.install(data.serial, data.requestId, data.fileName, fileData);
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
