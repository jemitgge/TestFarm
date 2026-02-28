import { useEffect, useState, useCallback } from 'react';
import { api } from '../services/api';
import { Computer, Device } from '@testfarm/shared';

export function useComputers() {
  const [computers, setComputers] = useState<Computer[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await api.get<{ data: Computer[] }>('/computers');
      setComputers(res.data);
    } catch (err) {
      console.error('Failed to fetch computers:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 10000); // Poll every 10s
    return () => clearInterval(interval);
  }, [refresh]);

  return { computers, loading, refresh };
}

export function useDevices() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await api.get<{ data: Device[] }>('/devices');
      setDevices(res.data);
    } catch (err) {
      console.error('Failed to fetch devices:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 10000);
    return () => clearInterval(interval);
  }, [refresh]);

  return { devices, loading, refresh };
}
