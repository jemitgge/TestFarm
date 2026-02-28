import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Computer, Device, ComputerStatus, DeviceStatus } from '@testfarm/shared';
import { useAuthStore } from '../store/auth.store';

const statusColors: Record<DeviceStatus, string> = {
  [DeviceStatus.ONLINE]: 'bg-green-100 text-green-800',
  [DeviceStatus.OFFLINE]: 'bg-gray-100 text-gray-800',
  [DeviceStatus.IN_USE]: 'bg-blue-100 text-blue-800',
  [DeviceStatus.ERROR]: 'bg-red-100 text-red-800',
};

export default function ComputerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [computer, setComputer] = useState<Computer | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!id) return;
    api.get<{ data: { computer: Computer; devices: Device[] } }>(`/computers/${id}`)
      .then((res) => {
        setComputer(res.data.computer);
        setDevices(res.data.devices);
      })
      .catch(() => navigate('/computers'))
      .finally(() => setLoading(false));
  }, [id, navigate]);

  const handleCopyAgentKey = () => {
    if (!computer) return;
    navigator.clipboard.writeText(computer.agentKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = async () => {
    if (!id || !confirm('Are you sure you want to remove this computer?')) return;
    await api.delete(`/computers/${id}`);
    navigate('/computers');
  };

  const handleConnect = async (deviceId: string) => {
    try {
      const res = await api.post<{ data: { id: string } }>(`/devices/${deviceId}/connect`);
      navigate(`/remote/${res.data.id}?deviceId=${deviceId}`);
    } catch (err: any) {
      alert(err.message);
    }
  };

  if (loading) {
    return <div className="flex justify-center py-12"><p className="text-gray-500">Loading...</p></div>;
  }

  if (!computer) return null;

  return (
    <div>
      {/* Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{computer.name}</h1>
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
              computer.status === ComputerStatus.CONNECTED
                ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
            }`}>
              {computer.status}
            </span>
          </div>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {computer.hostname} - {computer.ip} - {computer.os}
          </p>
        </div>
        {user?.role === 'admin' && (
          <button
            onClick={handleDelete}
            className="px-4 py-2 bg-red-600 text-white rounded-md text-sm font-medium hover:bg-red-700 transition"
          >
            Remove
          </button>
        )}
      </div>

      {/* Agent Key */}
      {user?.role === 'admin' && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 mb-6">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">Agent Key</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 bg-gray-100 dark:bg-gray-900 px-3 py-2 rounded text-sm font-mono text-gray-700 dark:text-gray-300 overflow-x-auto">
              {computer.agentKey}
            </code>
            <button
              onClick={handleCopyAgentKey}
              className="px-3 py-2 bg-gray-200 dark:bg-gray-700 rounded text-sm hover:bg-gray-300 dark:hover:bg-gray-600 transition whitespace-nowrap"
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      {/* Devices */}
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
        Connected Devices ({devices.length})
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {devices.map((device) => (
          <div key={device.id} className="bg-white dark:bg-gray-800 rounded-lg shadow p-5">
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
          <p className="text-gray-500 dark:text-gray-400 col-span-full text-center py-8">
            No devices connected to this computer.
          </p>
        )}
      </div>
    </div>
  );
}
