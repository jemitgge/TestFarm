declare module 'jmuxer' {
  interface JMuxerOptions {
    node: string | HTMLVideoElement;
    mode: 'both' | 'audio' | 'video';
    flushingTime?: number;
    maxDelay?: number;
    clearBuffer?: boolean;
    fps?: number;
    readFpsFromTrack?: boolean;
    debug?: boolean;
    onReady?: () => void;
    onError?: (error: unknown) => void;
  }

  interface FeedData {
    video?: Uint8Array;
    audio?: Uint8Array;
    duration?: number;
  }

  class JMuxer {
    constructor(options: JMuxerOptions);
    feed(data: FeedData): void;
    reset(): void;
    destroy(): void;
  }

  export default JMuxer;
}
