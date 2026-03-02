import { useEffect, useRef, useCallback, useState } from 'react';
import { io, Socket } from 'socket.io-client';

interface UseWebSocketOptions {
  namespace: string;
  autoConnect?: boolean;
}

/**
 * Derive the Socket.IO server URL.
 * - If the page is loaded over HTTPS, always use same-origin (relative path)
 *   so the connection goes through the reverse proxy chain (wss://…).
 * - Otherwise use VITE_WS_URL env var if set (local dev over HTTP).
 * - Fallback: same origin.
 */
function getServerUrl(namespace: string): string {
  // On HTTPS pages, never use an explicit HTTP URL — it would be blocked
  // as Mixed Content. Use same-origin so it routes through the proxy.
  if (window.location.protocol === 'https:') {
    return namespace;
  }

  const base = import.meta.env.VITE_WS_URL;
  if (base) {
    return `${base.replace(/\/$/, '')}${namespace}`;
  }
  // Same origin — works with Vite proxy or production
  return namespace;
}

export function useWebSocket({ namespace, autoConnect = true }: UseWebSocketOptions) {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  useEffect(() => {
    if (!autoConnect) return;

    const url = getServerUrl(namespace);

    const socket = io(url, {
      transports: ['polling', 'websocket'],
      auth: {
        token: localStorage.getItem('tf_token'),
      },
    });

    socket.on('connect', () => {
      setIsConnected(true);
      setConnectionError(null);
    });
    socket.on('disconnect', () => setIsConnected(false));
    socket.on('connect_error', (err) => {
      setConnectionError(err.message);
      setIsConnected(false);
    });

    socketRef.current = socket;

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [namespace, autoConnect]);

  const emit = useCallback((event: string, data?: Record<string, unknown>) => {
    socketRef.current?.emit(event, data);
  }, []);

  const on = useCallback(<T = unknown>(event: string, handler: (data: T) => void) => {
    socketRef.current?.on(event, handler as (...args: unknown[]) => void);
    return () => {
      socketRef.current?.off(event, handler as (...args: unknown[]) => void);
    };
  }, []);

  return { socket: socketRef.current, isConnected, connectionError, emit, on };
}
