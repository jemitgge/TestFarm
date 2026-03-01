import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Computer, Device, ComputerStatus, DeviceStatus } from '@testfarm/shared';
import { useAuthStore } from '../store/auth.store';
import { useToast } from '../store/toast.store';

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------

function IconDevice({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="2" width="14" height="20" rx="2" />
      <line x1="12" y1="18" x2="12" y2="18.01" strokeWidth="2" />
    </svg>
  );
}

function IconPlay({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="5,3 19,12 5,21" fill="currentColor" stroke="none" />
    </svg>
  );
}

function IconBattery({ level, className = 'w-4 h-4' }: { level: number; className?: string }) {
  const color = level > 50 ? 'text-emerald-500' : level > 20 ? 'text-amber-500' : 'text-red-500';
  return (
    <svg className={`${className} ${color}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="18" height="10" rx="2" />
      <rect x="4" y="9" width={Math.max(1, (level / 100) * 14)} height="6" rx="1" fill="currentColor" stroke="none" />
      <line x1="22" y1="11" x2="22" y2="13" strokeWidth="2" />
    </svg>
  );
}

function IconCopy({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function IconCheck({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20,6 9,17 4,12" />
    </svg>
  );
}

function IconTrash({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3,6 5,6 21,6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

function IconArrowLeft({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 12H5" />
      <path d="M12 19l-7-7 7-7" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Status Config
// ---------------------------------------------------------------------------

const statusConfig: Record<DeviceStatus, {
  bg: string;
  text: string;
  dot: string;
  label: string;
}> = {
  [DeviceStatus.ONLINE]: {
    bg: 'bg-emerald-50 dark:bg-emerald-900/30',
    text: 'text-emerald-700 dark:text-emerald-400',
    dot: 'bg-emerald-500',
    label: 'Online',
  },
  [DeviceStatus.OFFLINE]: {
    bg: 'bg-gray-100 dark:bg-gray-700/50',
    text: 'text-gray-600 dark:text-gray-400',
    dot: 'bg-gray-400 dark:bg-gray-500',
    label: 'Offline',
  },
  [DeviceStatus.IN_USE]: {
    bg: 'bg-sky-50 dark:bg-sky-900/30',
    text: 'text-sky-700 dark:text-sky-400',
    dot: 'bg-sky-500',
    label: 'In Use',
  },
  [DeviceStatus.ERROR]: {
    bg: 'bg-red-50 dark:bg-red-900/30',
    text: 'text-red-700 dark:text-red-400',
    dot: 'bg-red-500',
    label: 'Error',
  },
};

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-48 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
      <div className="h-4 w-72 rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
      <div className="rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5">
        <div className="h-4 w-24 rounded bg-gray-200 dark:bg-gray-700 animate-pulse mb-3" />
        <div className="h-10 w-full rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5">
            <div className="space-y-3">
              <div className="h-5 w-32 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
              <div className="h-3 w-48 rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
              <div className="h-9 w-full rounded-lg bg-gray-200 dark:bg-gray-700 animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ComputerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [computer, setComputer] = useState<Computer | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const fetchData = useCallback(async () => {
    if (!id) return;
    try {
      const res = await api.get<{ data: { computer: Computer; devices: Device[] } }>(`/computers/${id}`);
      setComputer(res.data.computer);
      setDevices(res.data.devices);
    } catch {
      navigate('/computers');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  // Initial load + polling
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const handleCopyAgentKey = () => {
    if (!computer) return;
    navigator.clipboard.writeText(computer.agentKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toast = useToast();

  const handleDelete = async () => {
    if (!id || !confirm('Are you sure you want to remove this computer?')) return;
    await api.delete(`/computers/${id}`);
    toast.success('Computer removed');
    navigate('/computers');
  };

  const handleConnect = async (deviceId: string) => {
    try {
      const res = await api.post<{ data: { id: string } }>(`/devices/${deviceId}/connect`);
      navigate(`/remote/${res.data.id}?deviceId=${deviceId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to connect');
    }
  };

  if (loading) return <DetailSkeleton />;
  if (!computer) return null;

  const isConnected = computer.status === ComputerStatus.CONNECTED;

  return (
    <div className="space-y-6">
      {/* Back link */}
      <button
        onClick={() => navigate('/computers')}
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
      >
        <IconArrowLeft className="w-4 h-4" />
        Back to Computers
      </button>

      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
              {computer.name}
            </h1>
            <span className="relative flex h-2.5 w-2.5">
              {isConnected && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
              )}
              <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                isConnected ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-600'
              }`} />
            </span>
            <span className={`text-sm font-medium ${
              isConnected ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-400 dark:text-gray-500'
            }`}>
              {isConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {computer.hostname} · {computer.ip} · {computer.os}
          </p>
        </div>
        {user?.role === 'admin' && (
          <button
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-red-50 text-red-600 rounded-lg text-sm font-medium hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40 transition-colors"
          >
            <IconTrash className="w-4 h-4" />
            Remove
          </button>
        )}
      </div>

      {/* Agent Key */}
      {user?.role === 'admin' && (
        <div className="rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-3">
            Agent Key
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 px-4 py-2.5 rounded-lg text-sm font-mono text-gray-700 dark:text-gray-300 overflow-x-auto">
              {computer.agentKey}
            </code>
            <button
              onClick={handleCopyAgentKey}
              className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                copied
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600'
              }`}
            >
              {copied ? <IconCheck className="w-4 h-4" /> : <IconCopy className="w-4 h-4" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      {/* Devices section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Connected Devices
          </h2>
          <span className="text-sm text-gray-500 dark:text-gray-400">
            {devices.length} device{devices.length !== 1 ? 's' : ''}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {devices.map((device) => {
            const cfg = statusConfig[device.status];
            const isConnectable = device.status === DeviceStatus.ONLINE;
            const isInUse = device.status === DeviceStatus.IN_USE;

            return (
              <div
                key={device.id}
                className="rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5 transition-all hover:shadow-md"
              >
                {/* Header */}
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-start gap-3 min-w-0 pr-4">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      device.status === DeviceStatus.ERROR
                        ? 'bg-red-50 text-red-500 dark:bg-red-900/30 dark:text-red-400'
                        : 'bg-gray-100 text-gray-500 dark:bg-gray-700/50 dark:text-gray-400'
                    }`}>
                      <IconDevice className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-gray-900 dark:text-white truncate text-sm">
                        {device.model || device.serial}
                      </h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                        {device.manufacturer}{device.manufacturer && ' · '}{device.serial}
                      </p>
                    </div>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium shrink-0 ${cfg.bg} ${cfg.text}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                    {cfg.label}
                  </span>
                </div>

                {/* Specs */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400 mb-4">
                  {device.osVersion && <span>Android {device.osVersion}</span>}
                  {device.screenResolution && <span>{device.screenResolution}</span>}
                  {device.batteryLevel != null && (
                    <span className="inline-flex items-center gap-1">
                      <IconBattery level={device.batteryLevel} className="w-3.5 h-3.5" />
                      {device.batteryLevel}%
                    </span>
                  )}
                </div>

                {/* Connect */}
                <button
                  onClick={() => handleConnect(device.id)}
                  disabled={!isConnectable}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    isConnectable
                      ? 'bg-primary-600 text-white hover:bg-primary-700 active:bg-primary-800 shadow-sm'
                      : isInUse
                      ? 'bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-400 cursor-not-allowed'
                      : 'bg-gray-100 text-gray-400 dark:bg-gray-700/50 dark:text-gray-500 cursor-not-allowed'
                  }`}
                >
                  {isInUse ? (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-pulse" />
                      In Use
                    </>
                  ) : isConnectable ? (
                    <>
                      <IconPlay className="w-3.5 h-3.5" />
                      Connect
                    </>
                  ) : (
                    'Unavailable'
                  )}
                </button>
              </div>
            );
          })}

          {devices.length === 0 && (
            <div className="col-span-full flex flex-col items-center justify-center py-12 text-gray-400 dark:text-gray-500">
              <IconDevice className="w-10 h-10 mb-3 opacity-40" />
              <p className="text-sm font-medium">No devices connected</p>
              <p className="text-xs mt-1">Connect USB devices to this computer.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
