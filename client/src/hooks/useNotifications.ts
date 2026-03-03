import { useEffect } from 'react';
import { useWebSocket } from './useWebSocket';
import { useToast } from '../store/toast.store';

/**
 * Connect to /ws/notifications and display toast when a reserved device becomes available.
 * Call this once in a top-level layout component.
 */
export function useNotifications() {
  const { on, isConnected } = useWebSocket({ namespace: '/ws/notifications' });
  const toast = useToast();

  useEffect(() => {
    if (!isConnected) return;
    const cleanup = on<{ deviceId: string; deviceName: string }>('device:available', (data) => {
      toast.info(`Device "${data.deviceName}" is now available!`);
    });
    return cleanup;
  }, [isConnected, on, toast]);
}
