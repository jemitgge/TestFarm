import { useEffect, useRef, useState, useCallback } from 'react';
import JMuxer from 'jmuxer';
import { useWebSocket } from '../../hooks/useWebSocket';
import { api } from '../../services/api';
import type { InputEvent, RecordedAction } from '@testfarm/shared';

interface RemoteScreenProps {
  sessionId: string;
  deviceId: string;
  onDisconnected?: () => void;
}

type ConnectionState = 'connecting' | 'waiting' | 'streaming' | 'error' | 'disconnected';

interface Ripple {
  id: number;
  x: number;
  y: number;
}

let rippleId = 0;

// Check H264 decoding support
const hasWebCodecs = typeof VideoDecoder !== 'undefined';
// JMuxer (MSE-based) works without secure context, so H264 is available even over HTTP
const canDecodeH264 = hasWebCodecs || typeof MediaSource !== 'undefined';

/** Convert AVCDecoderConfigurationRecord (AVCC) to Annex-B SPS/PPS */
function avccConfigToAnnexB(data: ArrayBuffer): Uint8Array {
  const view = new DataView(data);
  const parts: Uint8Array[] = [];
  const startCode = new Uint8Array([0, 0, 0, 1]);
  let offset = 5; // skip version, profile, compat, level, lengthSizeMinusOne

  const numSPS = view.getUint8(offset) & 0x1f;
  offset += 1;
  for (let i = 0; i < numSPS; i++) {
    const len = view.getUint16(offset);
    offset += 2;
    parts.push(startCode, new Uint8Array(data, offset, len));
    offset += len;
  }

  const numPPS = view.getUint8(offset);
  offset += 1;
  for (let i = 0; i < numPPS; i++) {
    const len = view.getUint16(offset);
    offset += 2;
    parts.push(startCode, new Uint8Array(data, offset, len));
    offset += len;
  }

  const totalLen = parts.reduce((sum, p) => sum + p.length, 0);
  const result = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of parts) { result.set(part, pos); pos += part.length; }
  return result;
}

/** Convert AVCC video frame (4-byte length prefix) to Annex-B */
function avccFrameToAnnexB(data: ArrayBuffer): Uint8Array {
  const view = new DataView(data);
  const parts: Uint8Array[] = [];
  const startCode = new Uint8Array([0, 0, 0, 1]);
  let offset = 0;
  while (offset + 4 <= data.byteLength) {
    const nalLen = view.getUint32(offset);
    offset += 4;
    if (nalLen > 0 && offset + nalLen <= data.byteLength) {
      parts.push(startCode, new Uint8Array(data, offset, nalLen));
      offset += nalLen;
    } else {
      break;
    }
  }
  const totalLen = parts.reduce((sum, p) => sum + p.length, 0);
  const result = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of parts) { result.set(part, pos); pos += part.length; }
  return result;
}

export default function RemoteScreen({ sessionId, deviceId, onDisconnected }: RemoteScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [errorMessage, setErrorMessage] = useState('');
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const codecRef = useRef<string>('png');
  const [activeCodec, setActiveCodec] = useState<string>('png');
  const decoderRef = useRef<VideoDecoder | null>(null);
  const frameCountRef = useRef(0);
  const jmuxerRef = useRef<JMuxer | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const drawLoopRef = useRef<number | null>(null);
  const { socket, isConnected, emit, on } = useWebSocket({ namespace: '/ws/scrcpy' });

  // Cleanup decoders on unmount
  useEffect(() => {
    return () => {
      if (decoderRef.current && decoderRef.current.state !== 'closed') {
        decoderRef.current.close();
      }
      if (jmuxerRef.current) {
        jmuxerRef.current.destroy();
        jmuxerRef.current = null;
      }
      if (drawLoopRef.current) {
        cancelAnimationFrame(drawLoopRef.current);
        drawLoopRef.current = null;
      }
    };
  }, []);

  // Start scrcpy session
  useEffect(() => {
    if (!isConnected) return;

    const preferredCodec = canDecodeH264 ? 'h264' : 'png';
    console.log(`[RemoteScreen] WebCodecs: ${hasWebCodecs}, MSE: ${typeof MediaSource !== 'undefined'}, preferredCodec: ${preferredCodec}`);
    emit('scrcpy:start', { sessionId, deviceId, preferredCodec });
    setConnectionState('waiting');

    const unsubReady = on<{ codec?: string }>('scrcpy:ready', (data) => {
      const codec = data?.codec || 'png';
      codecRef.current = codec;
      setActiveCodec(codec);
      setConnectionState('streaming');
      console.log(`[RemoteScreen] Streaming started (codec: ${codec})`);
    });

    const unsubError = on('scrcpy:error', (data: { message: string }) => {
      setConnectionState('error');
      setErrorMessage(data.message);
    });

    const unsubStopped = on('scrcpy:stopped', () => {
      setConnectionState('disconnected');
      onDisconnected?.();
    });

    return () => {
      unsubReady();
      unsubError();
      unsubStopped();
    };
  }, [isConnected, sessionId, deviceId, emit, on, onDisconnected]);

  // Raw socket listener for frames (needs multi-arg support)
  useEffect(() => {
    if (!socket || !isConnected) return;

    let clientFrameCount = 0;
    const handler = (meta: { codec?: string; frameType?: string }, data: ArrayBuffer) => {
      if (!data) {
        console.warn('[RemoteScreen] Received frame with no data');
        return;
      }
      clientFrameCount++;
      if (clientFrameCount === 1 || clientFrameCount % 100 === 0) {
        console.log(`[RemoteScreen] Frame #${clientFrameCount} received (codec: ${meta?.codec}, type: ${meta?.frameType}, size: ${data.byteLength})`);
      }
      // Switch to streaming as soon as first frame arrives
      // (scrcpy:ready event may arrive late or not at all)
      if (clientFrameCount === 1) {
        const codec = meta?.codec || 'png';
        codecRef.current = codec;
        setActiveCodec(codec);
        setConnectionState('streaming');
      }
      if (meta?.codec === 'h264') {
        if (hasWebCodecs) {
          handleH264Frame(meta.frameType || '', data);
        } else {
          handleH264Fallback(meta.frameType || '', data);
        }
      } else {
        renderPngFrame(data);
      }
    };

    socket.on('scrcpy:frame', handler);
    return () => { socket.off('scrcpy:frame', handler); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, isConnected]);

  // H.264 frame handler using WebCodecs
  const handleH264Frame = useCallback((frameType: string, data: ArrayBuffer) => {
    const canvas = canvasRef.current;
    if (!canvas || !hasWebCodecs) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (frameType === 'config') {
      // AVCC decoder configuration record
      if (decoderRef.current && decoderRef.current.state !== 'closed') {
        decoderRef.current.close();
      }

      const view = new DataView(data);
      const profile = view.getUint8(1);
      const compat = view.getUint8(2);
      const level = view.getUint8(3);
      const h = (n: number) => n.toString(16).padStart(2, '0');
      const codec = `avc1.${h(profile)}${h(compat)}${h(level)}`;

      let decodedCount = 0;
      decoderRef.current = new VideoDecoder({
        output: (frame: VideoFrame) => {
          decodedCount++;
          if (decodedCount === 1 || decodedCount % 100 === 0) {
            console.log(`[RemoteScreen] Decoded frame #${decodedCount} (${frame.displayWidth}x${frame.displayHeight})`);
          }
          if (canvas.width !== frame.displayWidth || canvas.height !== frame.displayHeight) {
            canvas.width = frame.displayWidth;
            canvas.height = frame.displayHeight;
          }
          ctx.drawImage(frame, 0, 0);
          frame.close();
        },
        error: (e: DOMException) => {
          console.error('[RemoteScreen] VideoDecoder error:', e);
        },
      });

      decoderRef.current.configure({
        codec,
        description: new Uint8Array(data),
      });

      console.log(`[RemoteScreen] VideoDecoder configured: ${codec}`);
      frameCountRef.current = 0;
      return;
    }

    if (!decoderRef.current || decoderRef.current.state !== 'configured') return;

    // Decode video frame
    const type = frameType === 'key' ? 'key' : 'delta';
    try {
      decoderRef.current.decode(new EncodedVideoChunk({
        type,
        timestamp: frameCountRef.current * 33333, // ~30fps timing in microseconds
        data,
      }));
      frameCountRef.current++;
    } catch (e) {
      console.error('[RemoteScreen] decode error:', e);
    }
  }, []);

  // PNG frame renderer (fallback)
  const renderPngFrame = useCallback((frameData: ArrayBuffer) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const blob = new Blob([frameData], { type: 'image/png' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      if (canvas.width !== img.width || canvas.height !== img.height) {
        canvas.width = img.width;
        canvas.height = img.height;
      }
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      console.error('[RemoteScreen] Failed to load PNG frame', frameData.byteLength, 'bytes');
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, []);

  // H264 fallback decoder using JMuxer (MSE-based, works over HTTP)
  const handleH264Fallback = useCallback((frameType: string, data: ArrayBuffer) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    if (frameType === 'config') {
      // Destroy previous instance
      if (jmuxerRef.current) {
        jmuxerRef.current.destroy();
        jmuxerRef.current = null;
      }
      if (drawLoopRef.current) {
        cancelAnimationFrame(drawLoopRef.current);
        drawLoopRef.current = null;
      }

      try {
        jmuxerRef.current = new JMuxer({
          node: video,
          mode: 'video',
          flushingTime: 0,
          maxDelay: 0,
          clearBuffer: true,
          fps: 30,
          debug: false,
          onError: (e) => console.error('[RemoteScreen] JMuxer error:', e),
        });

        // Feed SPS/PPS as Annex-B
        const annexB = avccConfigToAnnexB(data);
        jmuxerRef.current.feed({ video: annexB });
        console.log('[RemoteScreen] JMuxer configured (MSE fallback)');

        // Draw video→canvas. requestVideoFrameCallback fires only on new video frames (less overhead than rAF)
        const ctx = canvas.getContext('2d');
        const draw = () => {
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
            }
            ctx?.drawImage(video, 0, 0);
          }
          if ('requestVideoFrameCallback' in video) {
            (video as any).requestVideoFrameCallback(draw);
          } else {
            drawLoopRef.current = requestAnimationFrame(draw);
          }
        };
        if ('requestVideoFrameCallback' in video) {
          (video as any).requestVideoFrameCallback(draw);
        } else {
          drawLoopRef.current = requestAnimationFrame(draw);
        }
      } catch (e) {
        console.error('[RemoteScreen] JMuxer init failed:', e);
      }
      return;
    }

    if (!jmuxerRef.current) return;

    try {
      const annexB = avccFrameToAnnexB(data);
      jmuxerRef.current.feed({ video: annexB });
    } catch (e) {
      console.error('[RemoteScreen] JMuxer feed error:', e);
    }
  }, []);

  // ---- Action Recording (refs declared early so emitInput is available to handlers) ----
  const actionRecordRef = useRef<{ startTime: number; actions: RecordedAction[] } | null>(null);

  // Wrapper: emit input AND record if action recording is active
  const emitInput = useCallback((inputData: InputEvent) => {
    emit('scrcpy:input', inputData as unknown as Record<string, unknown>);
    if (actionRecordRef.current) {
      actionRecordRef.current.actions.push({
        type: inputData.type,
        timestamp: Date.now() - actionRecordRef.current.startTime,
        data: inputData,
      });
    }
  }, [emit]);

  // Swipe detection refs
  const dragStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  // Touch input handling with ripple feedback + swipe detection
  const handlePointerEvent = useCallback((e: React.PointerEvent, type: 'down' | 'move' | 'up') => {
    const canvas = canvasRef.current;
    if (!canvas || connectionState !== 'streaming') return;

    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

    if (type === 'down') {
      dragStartRef.current = { x, y, time: Date.now() };

      // Show ripple
      const id = ++rippleId;
      const container = canvas.parentElement;
      const containerRect = container?.getBoundingClientRect();
      const pixelX = e.clientX - (containerRect?.left ?? rect.left);
      const pixelY = e.clientY - (containerRect?.top ?? rect.top);
      setRipples((prev) => [...prev, { id, x: pixelX, y: pixelY }]);
      setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 500);
    }

    // touch_move is not needed: taps use touch_down coords, swipes detect start/end
    if (type === 'move') return;

    if (type === 'up' && dragStartRef.current) {
      const start = dragStartRef.current;
      const dist = Math.sqrt((x - start.x) ** 2 + (y - start.y) ** 2);
      dragStartRef.current = null;

      if (dist >= 0.02) {
        // Swipe detected
        console.log(`[RemoteScreen] Swipe: (${start.x.toFixed(2)},${start.y.toFixed(2)}) → (${x.toFixed(2)},${y.toFixed(2)}) dist=${dist.toFixed(3)}`);
        emitInput({
          type: 'swipe',
          startX: start.x,
          startY: start.y,
          endX: x,
          endY: y,
          duration: Math.max(100, Date.now() - start.time),
        });
        return;
      }
    }

    emitInput({
      type: `touch_${type}`,
      x,
      y,
      pressure: e.pressure,
    });
  }, [connectionState, emitInput]);

  // Mouse wheel → scroll event (must be non-passive to allow preventDefault)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || connectionState !== 'streaming') return;

    const handler = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      const deltaY = e.deltaY > 0 ? 1 : -1;
      emitInput({ type: 'scroll', x, y, deltaY });
    };

    canvas.addEventListener('wheel', handler, { passive: false });
    return () => canvas.removeEventListener('wheel', handler);
  }, [connectionState, emitInput]);

  // Keyboard input
  useEffect(() => {
    if (connectionState !== 'streaming') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      emitInput({
        type: 'key_down',
        keyCode: e.keyCode,
        key: e.key,
      });
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      e.preventDefault();
      emitInput({
        type: 'key_up',
        keyCode: e.keyCode,
        key: e.key,
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [connectionState, emitInput]);

  // Screenshot save
  const handleScreenshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `testfarm-${deviceId}-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, [deviceId]);

  // ---- Screen Recording (MediaRecorder) ----
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const [isScreenRecording, setIsScreenRecording] = useState(false);

  const startScreenRecording = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm; codecs=vp9' });
    recordedChunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.download = `testfarm-${deviceId}-${Date.now()}.webm`;
      a.href = url;
      a.click();
      URL.revokeObjectURL(url);
    };
    recorder.start(1000);
    mediaRecorderRef.current = recorder;
    setIsScreenRecording(true);
  }, [deviceId]);

  const stopScreenRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    mediaRecorderRef.current = null;
    setIsScreenRecording(false);
  }, []);

  // ---- Action Recording (state) ----
  const [isActionRecording, setIsActionRecording] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const pendingActionsRef = useRef<RecordedAction[]>([]);
  const pendingDurationRef = useRef(0);

  const startActionRecording = useCallback(() => {
    actionRecordRef.current = { startTime: Date.now(), actions: [] };
    setIsActionRecording(true);
  }, []);

  const stopActionRecording = useCallback(() => {
    if (!actionRecordRef.current) return;
    pendingActionsRef.current = actionRecordRef.current.actions;
    pendingDurationRef.current = Date.now() - actionRecordRef.current.startTime;
    actionRecordRef.current = null;
    setIsActionRecording(false);
    setSaveName(`Recording ${new Date().toLocaleTimeString()}`);
    setShowSaveDialog(true);
  }, []);

  const saveActionSequence = useCallback(async () => {
    if (!saveName.trim() || pendingActionsRef.current.length === 0) return;
    setIsSaving(true);
    try {
      await api.post('/action-sequences', {
        name: saveName.trim(),
        deviceId,
        actions: pendingActionsRef.current,
        duration: pendingDurationRef.current,
      });
      setShowSaveDialog(false);
      pendingActionsRef.current = [];
    } catch (e) {
      console.error('[RemoteScreen] Failed to save action sequence:', e);
    } finally {
      setIsSaving(false);
    }
  }, [saveName, deviceId]);

  const discardActionSequence = useCallback(() => {
    setShowSaveDialog(false);
    pendingActionsRef.current = [];
  }, []);

  // ---- APK Install ----
  const [apkInstalling, setApkInstalling] = useState(false);
  const [apkStatus, setApkStatus] = useState<{ status: string; message?: string } | null>(null);
  const apkFileInputRef = useRef<HTMLInputElement>(null);

  // APK install status listener
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handler = (data: { requestId: string; status: string; message?: string }) => {
      setApkStatus(data);
      if (data.status === 'success' || data.status === 'failed') {
        setApkInstalling(false);
        setTimeout(() => setApkStatus(null), 5000);
      }
    };

    socket.on('apk:install:status', handler);
    return () => { socket.off('apk:install:status', handler); };
  }, [socket, isConnected]);

  const handleApkSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !socket) return;

    if (!file.name.endsWith('.apk')) {
      setApkStatus({ status: 'failed', message: 'Only .apk files allowed' });
      setTimeout(() => setApkStatus(null), 5000);
      return;
    }

    if (file.size > 200 * 1024 * 1024) {
      setApkStatus({ status: 'failed', message: 'File too large (max 200MB)' });
      setTimeout(() => setApkStatus(null), 5000);
      return;
    }

    setApkInstalling(true);
    setApkStatus({ status: 'uploading' });

    file.arrayBuffer().then((buffer) => {
      socket.emit('apk:install', { fileName: file.name }, buffer);
    });

    e.target.value = '';
  }, [socket]);

  // ---- Action Playback ----
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackProgress, setPlaybackProgress] = useState<{ current: number; total: number } | null>(null);
  const [showPlaybackPicker, setShowPlaybackPicker] = useState(false);
  const [sequences, setSequences] = useState<{ id: string; name: string; actionCount: number; duration: number }[]>([]);

  // Playback socket listeners
  useEffect(() => {
    if (!socket || !isConnected) return;

    const onStarted = () => { setIsPlaying(true); setPlaybackProgress(null); };
    const onProgress = (data: { currentIndex: number; total: number }) => {
      setPlaybackProgress({ current: data.currentIndex + 1, total: data.total });
    };
    const onDone = () => { setIsPlaying(false); setPlaybackProgress(null); };
    const onStopped = () => { setIsPlaying(false); setPlaybackProgress(null); };

    socket.on('scrcpy:playback:started', onStarted);
    socket.on('scrcpy:playback:progress', onProgress);
    socket.on('scrcpy:playback:done', onDone);
    socket.on('scrcpy:playback:stopped', onStopped);

    return () => {
      socket.off('scrcpy:playback:started', onStarted);
      socket.off('scrcpy:playback:progress', onProgress);
      socket.off('scrcpy:playback:done', onDone);
      socket.off('scrcpy:playback:stopped', onStopped);
    };
  }, [socket, isConnected]);

  const openPlaybackPicker = useCallback(async () => {
    try {
      const res = await api.get<{ data: { id: string; name: string; actionCount: number; duration: number }[] }>('/action-sequences');
      setSequences(res.data);
      setShowPlaybackPicker(true);
    } catch (e) {
      console.error('[RemoteScreen] Failed to load sequences:', e);
    }
  }, []);

  const startPlayback = useCallback((seqId: string) => {
    emit('scrcpy:playback:start', { actionSequenceId: seqId });
    setShowPlaybackPicker(false);
  }, [emit]);

  const stopPlayback = useCallback(() => {
    emit('scrcpy:playback:stop', {});
  }, [emit]);

  return (
    <div ref={containerRef} className="flex flex-col items-center h-full">
      {/* Hidden video element for JMuxer fallback (MSE H264 decoding over HTTP) */}
      <video ref={videoRef} style={{ display: 'none' }} muted autoPlay playsInline />

      {connectionState === 'connecting' && (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4" />
            <p className="text-gray-500">Connecting to server...</p>
          </div>
        </div>
      )}

      {connectionState === 'waiting' && (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-pulse">
              <div className="rounded-full h-12 w-12 bg-yellow-400 mx-auto mb-4 flex items-center justify-center">
                <span className="text-2xl">📱</span>
              </div>
            </div>
            <p className="text-gray-500">Waiting for device stream...</p>
            <p className="text-gray-400 text-sm mt-1">Starting screen capture on agent</p>
          </div>
        </div>
      )}

      {connectionState === 'error' && (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="rounded-full h-12 w-12 bg-red-100 mx-auto mb-4 flex items-center justify-center">
              <span className="text-red-600 text-xl">!</span>
            </div>
            <p className="text-red-600 font-medium">Connection Error</p>
            <p className="text-gray-500 text-sm mt-1">{errorMessage}</p>
          </div>
        </div>
      )}

      {(connectionState === 'streaming' || connectionState === 'waiting') && (
        <div className="flex-1 min-h-0 relative flex items-center justify-center w-full">
          <canvas
            ref={canvasRef}
            className={`cursor-pointer ${
              connectionState === 'waiting' ? 'hidden' : ''
            }`}
            style={{
              touchAction: 'none',
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: 'contain',
            }}
            onPointerDown={(e) => handlePointerEvent(e, 'down')}
            onPointerMove={(e) => handlePointerEvent(e, 'move')}
            onPointerUp={(e) => handlePointerEvent(e, 'up')}
          />
          {/* Codec indicator */}
          {connectionState === 'streaming' && (
            <span className={`absolute top-2 right-2 px-2 py-0.5 rounded text-xs font-mono font-medium pointer-events-none ${
              activeCodec === 'h264'
                ? 'bg-emerald-600/80 text-white'
                : 'bg-yellow-500/80 text-black'
            }`}>
              {activeCodec.toUpperCase()}
            </span>
          )}
          {/* Touch ripple overlay */}
          {ripples.map((r) => (
            <span
              key={r.id}
              className="absolute pointer-events-none rounded-full bg-white/40 animate-ping"
              style={{ left: r.x - 12, top: r.y - 12, width: 24, height: 24 }}
            />
          ))}
        </div>
      )}

      {/* Device control buttons */}
      {connectionState === 'streaming' && (
        <div className="flex-shrink-0 flex gap-2 mt-2 py-2">
          <ControlButton label="Back" onClick={() => emitInput({ type: 'back' })} />
          <ControlButton label="Home" onClick={() => emitInput({ type: 'home' })} />
          <ControlButton label="Recent" onClick={() => emitInput({ type: 'recent' })} />
          <ControlButton label="Vol+" onClick={() => emitInput({ type: 'volume_up' })} />
          <ControlButton label="Vol-" onClick={() => emitInput({ type: 'volume_down' })} />
          <ControlButton label="Power" onClick={() => emitInput({ type: 'power' })} />
          <span className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
          <ControlButton label="Screenshot" onClick={handleScreenshot} />
          <button
            onClick={isScreenRecording ? stopScreenRecording : startScreenRecording}
            className={`px-3 py-1.5 rounded text-sm font-medium transition flex items-center gap-1.5 ${
              isScreenRecording
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            {isScreenRecording && (
              <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
            )}
            {isScreenRecording ? 'Stop Rec' : 'Record'}
          </button>
          <button
            onClick={isActionRecording ? stopActionRecording : startActionRecording}
            className={`px-3 py-1.5 rounded text-sm font-medium transition flex items-center gap-1.5 ${
              isActionRecording
                ? 'bg-orange-600 text-white hover:bg-orange-700'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            {isActionRecording && (
              <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
            )}
            {isActionRecording ? 'Stop REC' : 'REC'}
          </button>
          <span className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
          <input
            ref={apkFileInputRef}
            type="file"
            accept=".apk"
            className="hidden"
            onChange={handleApkSelect}
          />
          <button
            onClick={() => apkFileInputRef.current?.click()}
            disabled={apkInstalling}
            className={`px-3 py-1.5 rounded text-sm font-medium transition flex items-center gap-1.5 ${
              apkInstalling
                ? 'bg-blue-600 text-white cursor-wait'
                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
            }`}
          >
            {apkInstalling && <span className="h-2 w-2 rounded-full bg-white animate-pulse" />}
            {apkInstalling ? 'Installing...' : 'APK'}
          </button>
          <span className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
          {isPlaying ? (
            <button
              onClick={stopPlayback}
              className="px-3 py-1.5 rounded text-sm font-medium transition flex items-center gap-1.5 bg-purple-600 text-white hover:bg-purple-700"
            >
              <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
              Stop Play
            </button>
          ) : (
            <button
              onClick={openPlaybackPicker}
              className="px-3 py-1.5 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded text-sm hover:bg-gray-300 dark:hover:bg-gray-600 transition"
            >
              Play
            </button>
          )}
        </div>
      )}

      {/* APK install status banner */}
      {apkStatus && (
        <div className={`absolute bottom-16 left-4 right-4 rounded-lg px-4 py-2 text-sm text-white z-10 ${
          apkStatus.status === 'success' ? 'bg-emerald-600/90' :
          apkStatus.status === 'failed' ? 'bg-red-600/90' :
          'bg-blue-600/90'
        }`}>
          {apkStatus.status === 'uploading' && 'Uploading APK...'}
          {apkStatus.status === 'transferring' && 'Transferring to device...'}
          {apkStatus.status === 'installing' && 'Installing APK on device...'}
          {apkStatus.status === 'success' && (apkStatus.message || 'APK installed successfully')}
          {apkStatus.status === 'failed' && (apkStatus.message || 'Installation failed')}
        </div>
      )}

      {/* Playback progress bar */}
      {isPlaying && playbackProgress && (
        <div className="absolute bottom-16 left-4 right-4 bg-black/70 rounded-lg px-4 py-2 flex items-center gap-3">
          <div className="flex-1 bg-gray-600 rounded-full h-2 overflow-hidden">
            <div
              className="bg-purple-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${(playbackProgress.current / playbackProgress.total) * 100}%` }}
            />
          </div>
          <span className="text-white text-xs whitespace-nowrap">
            {playbackProgress.current}/{playbackProgress.total}
          </span>
        </div>
      )}

      {/* Playback picker dialog */}
      {showPlaybackPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 w-96 shadow-xl max-h-[60vh] flex flex-col">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Select Action Sequence</h3>
            {sequences.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400 py-8 text-center">No saved sequences</p>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-2 min-h-0">
                {sequences.map((seq) => (
                  <button
                    key={seq.id}
                    onClick={() => startPlayback(seq.id)}
                    className="w-full text-left px-4 py-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
                  >
                    <div className="text-sm font-medium text-gray-900 dark:text-white">{seq.name}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {seq.actionCount} actions · {Math.floor(seq.duration / 60000)}:{String(Math.floor((seq.duration % 60000) / 1000)).padStart(2, '0')}
                    </div>
                  </button>
                ))}
              </div>
            )}
            <button
              onClick={() => setShowPlaybackPicker(false)}
              className="mt-4 w-full px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Action sequence save dialog */}
      {showSaveDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 w-80 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Save Action Sequence</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              {pendingActionsRef.current.length} actions recorded
            </p>
            <input
              type="text"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && saveActionSequence()}
              placeholder="Sequence name..."
              autoFocus
              className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500 mb-4"
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={discardActionSequence}
                className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
              >
                Discard
              </button>
              <button
                onClick={saveActionSequence}
                disabled={isSaving || !saveName.trim()}
                className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition"
              >
                {isSaving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ControlButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-1.5 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded text-sm hover:bg-gray-300 dark:hover:bg-gray-600 transition"
    >
      {label}
    </button>
  );
}
