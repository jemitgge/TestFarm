import { exec } from 'child_process';
import type { InputEvent } from '@testfarm/shared';

export type { InputEvent };

/**
 * Translates remote input events to ADB input commands.
 * Supports touch, key, and hardware button events.
 */
export class InputController {
  private readonly serial: string;
  private readonly adbPath: string;
  private screenWidth = 1080;
  private screenHeight = 1920;
  private lastTouchX = 0;
  private lastTouchY = 0;

  constructor(serial: string, adbPath: string) {
    this.serial = serial;
    this.adbPath = adbPath;
    this.detectScreenSize();
  }

  setScreenSize(width: number, height: number): void {
    this.screenWidth = width;
    this.screenHeight = height;
  }

  handleInput(event: InputEvent): void {
    if (event.type === 'swipe' || event.type === 'scroll') {
      console.log(`[input:${this.serial}] ${event.type}:`, JSON.stringify(event));
    }
    switch (event.type) {
      case 'touch_down':
      case 'touch_move':
        if (event.x !== undefined && event.y !== undefined) {
          this.lastTouchX = Math.round(event.x * this.screenWidth);
          this.lastTouchY = Math.round(event.y * this.screenHeight);
        }
        break;

      case 'touch_up':
        this.adb(`input tap ${this.lastTouchX} ${this.lastTouchY}`);
        break;

      case 'key_down':
        if (event.keyCode) {
          this.adb(`input keyevent ${this.mapKeyCode(event.keyCode)}`);
        }
        break;

      case 'back':
        this.adb('input keyevent KEYCODE_BACK');
        break;

      case 'home':
        this.adb('input keyevent KEYCODE_HOME');
        break;

      case 'recent':
        this.adb('input keyevent KEYCODE_APP_SWITCH');
        break;

      case 'volume_up':
        this.adb('input keyevent KEYCODE_VOLUME_UP');
        break;

      case 'volume_down':
        this.adb('input keyevent KEYCODE_VOLUME_DOWN');
        break;

      case 'power':
        this.adb('input keyevent KEYCODE_POWER');
        break;

      case 'swipe':
        if (event.startX !== undefined && event.startY !== undefined &&
            event.endX !== undefined && event.endY !== undefined) {
          const x1 = Math.round(event.startX * this.screenWidth);
          const y1 = Math.round(event.startY * this.screenHeight);
          const x2 = Math.round(event.endX * this.screenWidth);
          const y2 = Math.round(event.endY * this.screenHeight);
          const dur = event.duration || 300;
          this.adb(`input swipe ${x1} ${y1} ${x2} ${y2} ${dur}`);
        }
        break;

      case 'scroll':
        if (event.x !== undefined && event.y !== undefined && event.deltaY !== undefined) {
          const px = Math.round(event.x * this.screenWidth);
          const py = Math.round(event.y * this.screenHeight);
          const scrollPx = Math.round(event.deltaY * this.screenHeight * 0.3);
          this.adb(`input swipe ${px} ${py} ${px} ${py - scrollPx} 200`);
        }
        break;
    }
  }

  private adb(shellCmd: string): void {
    exec(
      `${this.adbPath} -s ${this.serial} shell ${shellCmd}`,
      { timeout: 5000 },
      (error) => {
        if (error) {
          console.error(`[input:${this.serial}] ADB command failed: ${shellCmd}`);
        }
      },
    );
  }

  private detectScreenSize(): void {
    exec(
      `${this.adbPath} -s ${this.serial} shell wm size`,
      { timeout: 5000 },
      (error, stdout) => {
        if (error) return;
        const match = stdout.match(/(\d+)x(\d+)/);
        if (match) {
          this.screenWidth = parseInt(match[1], 10);
          this.screenHeight = parseInt(match[2], 10);
        }
      },
    );
  }

  private mapKeyCode(keyCode: number): string {
    // Standard JS keyCode → Android KEYCODE mapping for common keys
    const map: Record<number, string> = {
      8: 'KEYCODE_DEL',            // Backspace
      13: 'KEYCODE_ENTER',         // Enter
      27: 'KEYCODE_ESCAPE',        // Escape
      32: 'KEYCODE_SPACE',         // Space
      37: 'KEYCODE_DPAD_LEFT',     // Arrow Left
      38: 'KEYCODE_DPAD_UP',       // Arrow Up
      39: 'KEYCODE_DPAD_RIGHT',    // Arrow Right
      40: 'KEYCODE_DPAD_DOWN',     // Arrow Down
      46: 'KEYCODE_FORWARD_DEL',   // Delete
      9: 'KEYCODE_TAB',            // Tab
    };
    return map[keyCode] || keyCode.toString();
  }
}
