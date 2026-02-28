import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useWebSocket } from '../../hooks/useWebSocket';

interface RemoteScreenProps {
  sessionId: string;
  deviceId: string;
  onDisconnected?: () => void;
}

type ConnectionState = 'connecting' | 'waiting' | 'streaming' | 'error' | 'disconnected';

export default function RemoteScreen({ sessionId, deviceId, onDisconnected }: RemoteScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [errorMessage, setErrorMessage] = useState('');
  const { isConnected, emit, on } = useWebSocket({ namespace: '/ws/scrcpy' });

  // Start scrcpy session
  useEffect(() => {
    if (!isConnected) return;

    emit('scrcpy:start', { sessionId, deviceId });
    setConnectionState('waiting');

    const unsubReady = on('scrcpy:ready', (data: any) => {
      setConnectionState('streaming');
      console.log('Scrcpy ready:', data);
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

    const blob = new Blob([frameData], { type: 'image/jpeg' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, []);

  // Touch input handling
  const handlePointerEvent = useCallback((e: React.PointerEvent, type: 'down' | 'move' | 'up') => {
    const canvas = canvasRef.current;
    if (!canvas || connectionState !== 'streaming') return;

    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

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
