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

export default function RemoteScreen({ sessionId, deviceId, onDisconnected }: RemoteScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [errorMessage, setErrorMessage] = useState('');
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const { isConnected, emit, on } = useWebSocket({ namespace: '/ws/scrcpy' });

  // Start scrcpy session
  useEffect(() => {
    if (!isConnected) return;

    emit('scrcpy:start', { sessionId, deviceId });
    setConnectionState('waiting');

    const unsubReady = on<Record<string, unknown>>('scrcpy:ready', () => {
      setConnectionState('streaming');
    });

    const unsubFrame = on('scrcpy:frame', (frameData: ArrayBuffer) => {
      renderFrame(frameData);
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
      unsubFrame();
      unsubError();
      unsubStopped();
    };
  }, [isConnected, sessionId, deviceId, emit, on, onDisconnected]);

  const renderFrame = useCallback((frameData: ArrayBuffer) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const blob = new Blob([frameData], { type: 'image/png' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      // Only resize canvas when dimensions change to avoid reflow
      if (canvas.width !== img.width || canvas.height !== img.height) {
        canvas.width = img.width;
        canvas.height = img.height;
      }
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, []);

  // Touch input handling with ripple feedback
  const handlePointerEvent = useCallback((e: React.PointerEvent, type: 'down' | 'move' | 'up') => {
    const canvas = canvasRef.current;
    if (!canvas || connectionState !== 'streaming') return;

    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

    // Show ripple on touch down
    if (type === 'down') {
      const id = ++rippleId;
      const pixelX = e.clientX - rect.left;
      const pixelY = e.clientY - rect.top;
      setRipples((prev) => [...prev, { id, x: pixelX, y: pixelY }]);
      setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 500);
    }

    emit('scrcpy:input', {
      type: `touch_${type}`,
      x,
      y,
      pressure: e.pressure,
    });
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
            <p className="text-gray-400 text-sm mt-1">Starting ws-scrcpy on agent</p>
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
        <div className="relative inline-block">
          <canvas
            ref={canvasRef}
            className={`max-h-full max-w-full object-contain cursor-pointer ${
              connectionState === 'waiting' ? 'hidden' : ''
            }`}
            style={{ touchAction: 'none' }}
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
        <div className="flex gap-2 mt-3 py-2">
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
