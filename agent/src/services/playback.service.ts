import type { InputEvent, RecordedAction } from '@testfarm/shared';
import { ScrcpyService } from './scrcpy.service';

type ProgressCallback = (serial: string, currentIndex: number, total: number) => void;
type DoneCallback = (serial: string) => void;

interface PlaybackState {
  serial: string;
  actions: RecordedAction[];
  timer: ReturnType<typeof setTimeout> | null;
  currentIndex: number;
  startTime: number;
}

export class PlaybackService {
  private readonly active = new Map<string, PlaybackState>();
  private onProgress: ProgressCallback | null = null;
  private onDone: DoneCallback | null = null;

  constructor(private readonly scrcpyService: ScrcpyService) {}

  setProgressHandler(handler: ProgressCallback): void {
    this.onProgress = handler;
  }

  setDoneHandler(handler: DoneCallback): void {
    this.onDone = handler;
  }

  startPlayback(serial: string, actions: RecordedAction[]): void {
    // Stop any existing playback for this device
    this.stopPlayback(serial);

    if (actions.length === 0) {
      this.onDone?.(serial);
      return;
    }

    const state: PlaybackState = {
      serial,
      actions,
      timer: null,
      currentIndex: 0,
      startTime: Date.now(),
    };

    this.active.set(serial, state);
    console.log(`[playback:${serial}] Starting playback of ${actions.length} actions`);
    this.scheduleNext(state);
  }

  stopPlayback(serial: string): void {
    const state = this.active.get(serial);
    if (!state) return;

    if (state.timer) {
      clearTimeout(state.timer);
    }
    this.active.delete(serial);
    console.log(`[playback:${serial}] Playback stopped at action ${state.currentIndex}/${state.actions.length}`);
  }

  isPlaying(serial: string): boolean {
    return this.active.has(serial);
  }

  private scheduleNext(state: PlaybackState): void {
    if (state.currentIndex >= state.actions.length) {
      // Playback complete
      this.active.delete(state.serial);
      console.log(`[playback:${state.serial}] Playback complete (${state.actions.length} actions)`);
      this.onDone?.(state.serial);
      return;
    }

    const action = state.actions[state.currentIndex];
    const elapsed = Date.now() - state.startTime;
    const delay = Math.max(0, action.timestamp - elapsed);

    state.timer = setTimeout(() => {
      // Execute the action
      this.scrcpyService.handleInput(state.serial, action.data as InputEvent);

      // Report progress
      this.onProgress?.(state.serial, state.currentIndex, state.actions.length);

      state.currentIndex++;
      this.scheduleNext(state);
    }, delay);
  }
}
