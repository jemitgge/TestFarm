import { useEffect, useRef, useState, useCallback } from 'react';
import { useWebSocket } from '../../hooks/useWebSocket';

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

// Check WebCodecs support
const hasWebCodecs = typeof VideoDecoder !== 'undefined';

export default function RemoteScreen({ sessionId, deviceId, onDisconnected }: RemoteScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [errorMessage, setErrorMessage] = useState('');
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const codecRef = useRef<string>('png');
  const decoderRef = useRef<VideoDecoder | null>(null);
  const frameCountRef = useRef(0);
  const { socket, isConnected, emit, on } = useWebSocket({ namespace: '/ws/scrcpy' });

  // Cleanup decoder on unmount
  useEffect(() => {
    return () => {
      if (decoderRef.current && decoderRef.current.state !== 'closed') {
        decoderRef.current.close();
      }
    };
  }, []);

  // Start scrcpy session
  useEffect(() => {
    if (!isConnected) return;

    const preferredCodec = hasWebCodecs ? 'h264' : 'png';
    console.log(`[RemoteScreen] WebCodecs: ${hasWebCodecs}, preferredCodec: ${preferredCodec}, sessionId: ${sessionId}`);
    emit('scrcpy:start', { sessionId, deviceId, preferredCodec });
    setConnectionState('waiting');

    const unsubReady = on<{ codec?: string }>('scrcpy:ready', (data) => {
      codecRef.current = data?.codec || 'png';
      setConnectionState('streaming');
      console.log(`[RemoteScreen] Streaming started (codec: ${codecRef.current})`);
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
        codecRef.current = meta?.codec || 'png';
        setConnectionState('streaming');
      }
      if (meta?.codec === 'h264') {
        handleH264Frame(meta.frameType || '', data);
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

    // During drag, skip touch_move to avoid noise
    if (type === 'move' && dragStartRef.current) return;

    if (type === 'up' && dragStartRef.current) {
      const start = dragStartRef.current;
      const dist = Math.sqrt((x - start.x) ** 2 + (y - start.y) ** 2);
      dragStartRef.current = null;

      if (dist >= 0.02) {
        // Swipe detected
        console.log(`[RemoteScreen] Swipe: (${start.x.toFixed(2)},${start.y.toFixed(2)}) → (${x.toFixed(2)},${y.toFixed(2)}) dist=${dist.toFixed(3)}`);
        emit('scrcpy:input', {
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

    emit('scrcpy:input', {
      type: `touch_${type}`,
      x,
      y,
      pressure: e.pressure,
    });
  }, [connectionState, emit]);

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
      emit('scrcpy:input', { type: 'scroll', x, y, deltaY });
    };

    canvas.addEventListener('wheel', handler, { passive: false });
    return () => canvas.removeEventListener('wheel', handler);
  }, [connectionState, emit]);

  // Keyboard input
  useEffect(() => {
    if (connectionState !== 'streaming') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      emit('scrcpy:input', {
        type: 'key_down',
        keyCode: e.keyCode,
        key: e.key,
      });
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      e.preventDefault();
      emit('scrcpy:input', {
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
  }, [connectionState, emit]);

  // Screenshot save
  const handleScreenshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `testfarm-${deviceId}-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, [deviceId]);

  return (
    <div ref={containerRef} className="flex flex-col items-center h-full">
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
          <ControlButton label="Back" onClick={() => emit('scrcpy:input', { type: 'back' })} />
          <ControlButton label="Home" onClick={() => emit('scrcpy:input', { type: 'home' })} />
          <ControlButton label="Recent" onClick={() => emit('scrcpy:input', { type: 'recent' })} />
          <ControlButton label="Vol+" onClick={() => emit('scrcpy:input', { type: 'volume_up' })} />
          <ControlButton label="Vol-" onClick={() => emit('scrcpy:input', { type: 'volume_down' })} />
          <ControlButton label="Power" onClick={() => emit('scrcpy:input', { type: 'power' })} />
          <span className="w-px h-6 bg-gray-300 dark:bg-gray-600" />
          <ControlButton label="Screenshot" onClick={handleScreenshot} />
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
