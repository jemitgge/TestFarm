import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Device, DeviceStatus } from '@testfarm/shared';

const statusColors: Record<DeviceStatus, string> = {
  [DeviceStatus.ONLINE]: 'bg-green-100 text-green-800',
  [DeviceStatus.OFFLINE]: 'bg-gray-100 text-gray-800',
  [DeviceStatus.IN_USE]: 'bg-blue-100 text-blue-800',
  [DeviceStatus.ERROR]: 'bg-red-100 text-red-800',
};

export default function DevicesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    api.get<{ data: Device[] }>('/devices').then((res) => setDevices(res.data));
  }, []);

  const handleConnect = async (deviceId: string) => {
    try {
      const res = await api.post<{ data: { id: string } }>(`/devices/${deviceId}/connect`);
      navigate(`/remote/${res.data.id}?deviceId=${deviceId}`);
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Devices</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {devices.map((device) => (
          <div
            key={device.id}
            className="bg-white dark:bg-gray-800 rounded-lg shadow p-5"
          >
            <div className="flex justify-between items-start mb-3">
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">
                  {device.model || device.serial}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {device.manufacturer} - {device.serial}
                </p>
              </div>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[device.status]}`}>
                {device.status}
              </span>
            </div>

            <div className="text-sm text-gray-500 dark:text-gray-400 space-y-1 mb-4">
              {device.osVersion && <p>Android {device.osVersion}</p>}
              {device.screenResolution && <p>{device.screenResolution}</p>}
              {device.batteryLevel != null && <p>Battery: {device.batteryLevel}%</p>}
            </div>

            <button
              onClick={() => handleConnect(device.id)}
              disabled={device.status !== DeviceStatus.ONLINE}
              className="w-full px-4 py-2 bg-primary-600 text-white rounded-md text-sm font-medium hover:bg-primary-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition"
            >
              {device.status === DeviceStatus.IN_USE ? 'In Use' : 'Connect'}
            </button>
          </div>
        ))}

        {devices.length === 0 && (
          <p className="text-gray-500 dark:text-gray-400 col-span-full text-center py-12">
            No devices found. Connect phones to a registered computer.
          </p>
        )}
      </div>
    </div>
  );
}
