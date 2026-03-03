import { exec } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

type StatusCallback = (serial: string, requestId: string, status: string, message?: string) => void;

export class ApkInstallService {
  private onStatus: StatusCallback | null = null;

  constructor(private readonly adbPath: string) {}

  setStatusHandler(handler: StatusCallback): void {
    this.onStatus = handler;
  }

  async install(serial: string, requestId: string, fileName: string, fileData: Buffer): Promise<void> {
    const tmpDir = path.join(os.tmpdir(), 'testfarm-apk');
    if (!fs.existsSync(tmpDir)) {
      fs.mkdirSync(tmpDir, { recursive: true });
    }

    // Sanitize fileName to prevent path traversal
    const safeName = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
    const tmpPath = path.join(tmpDir, `${requestId}-${safeName}`);

    try {
      // Write APK to temp file
      fs.writeFileSync(tmpPath, fileData);
      console.log(`[apk:${serial}] Saved APK to ${tmpPath} (${(fileData.length / 1024 / 1024).toFixed(1)}MB)`);

      this.onStatus?.(serial, requestId, 'installing');

      // Run adb install
      await new Promise<void>((resolve, reject) => {
        exec(
          `"${this.adbPath}" -s ${serial} install -r "${tmpPath}"`,
          { timeout: 300000 }, // 5 minute timeout
          (error, stdout, stderr) => {
            if (error) {
              reject(new Error(stderr || error.message));
            } else if (stdout.includes('Success')) {
              resolve();
            } else {
              reject(new Error(stdout.trim() || 'Unknown install error'));
            }
          },
        );
      });

      console.log(`[apk:${serial}] Install success: ${fileName}`);
      this.onStatus?.(serial, requestId, 'success', `${fileName} installed successfully`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[apk:${serial}] Install failed:`, msg);
      this.onStatus?.(serial, requestId, 'failed', msg);
    } finally {
      // Clean up temp file
      try {
        fs.unlinkSync(tmpPath);
      } catch {
        /* ignore */
      }
    }
  }
}
