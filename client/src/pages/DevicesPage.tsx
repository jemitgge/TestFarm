import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { DeviceStatus } from '@testfarm/shared';
import { useDevices } from '../hooks/useDevices';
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

const filterOptions: { value: 'all' | DeviceStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: DeviceStatus.ONLINE, label: 'Online' },
  { value: DeviceStatus.IN_USE, label: 'In Use' },
  { value: DeviceStatus.OFFLINE, label: 'Offline' },
  { value: DeviceStatus.ERROR, label: 'Error' },
];

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

function DeviceCardSkeleton() {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5">
      <div className="flex justify-between items-start mb-4">
        <div className="space-y-2 flex-1">
          <div className="h-5 w-32 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
          <div className="h-3 w-48 rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
        </div>
        <div className="h-6 w-16 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse" />
      </div>
      <div className="space-y-2 mb-4">
        <div className="h-3 w-24 rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
        <div className="h-3 w-20 rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
      </div>
      <div className="h-9 w-full rounded-lg bg-gray-200 dark:bg-gray-700 animate-pulse" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Device Card
// ---------------------------------------------------------------------------

function SpecItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-gray-50 dark:border-gray-700/30 last:border-0">
      <span className="text-[11px] font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">{label}</span>
      <span className="text-xs text-gray-700 dark:text-gray-300 font-medium">{value}</span>
    </div>
  );
}

function DeviceCard({ device, onConnect, onDetail, onReserve }: {
  device: { id: string; model?: string; serial: string; manufacturer?: string; osVersion?: string; status: DeviceStatus; screenResolution?: string; batteryLevel?: number; ramSize?: string; nickname?: string; currentUser?: { id: string; name: string }; reservationCount?: number };
  onConnect: (id: string) => void;
  onDetail: (id: string) => void;
  onReserve: (id: string) => void;
}) {
  const cfg = statusConfig[device.status];
  const isConnectable = device.status === DeviceStatus.ONLINE;
  const isInUse = device.status === DeviceStatus.IN_USE;

  return (
    <div
      onClick={() => onDetail(device.id)}
      className="group relative rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5 transition-all hover:shadow-md hover:border-gray-300 dark:hover:border-gray-600 cursor-pointer">
      {/* Status badge - top right */}
      <div className="absolute top-4 right-4">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${cfg.bg} ${cfg.text}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
          {cfg.label}
        </span>
      </div>

      {/* Device header */}
      <div className="flex items-start gap-3 mb-3 pr-20">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
          device.status === DeviceStatus.ERROR
            ? 'bg-red-50 text-red-500 dark:bg-red-900/30 dark:text-red-400'
            : 'bg-gray-100 text-gray-500 dark:bg-gray-700/50 dark:text-gray-400'
        }`}>
          <IconDevice className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h3 className="font-semibold text-gray-900 dark:text-white truncate">
            {device.nickname || device.model || device.serial}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
            {device.manufacturer || 'Unknown'}
          </p>
        </div>
      </div>

      {/* Device specs grid */}
      <div className="mb-4 rounded-lg bg-gray-50 dark:bg-gray-900/40 px-3 py-1.5">
        <SpecItem label="Serial" value={device.serial} />
        {device.osVersion && <SpecItem label="OS" value={`Android ${device.osVersion}`} />}
        {device.screenResolution && <SpecItem label="Display" value={device.screenResolution} />}
        {device.ramSize && <SpecItem label="RAM" value={device.ramSize} />}
        {device.batteryLevel != null && (
          <div className="flex items-center justify-between py-1.5">
            <span className="text-[11px] font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">Battery</span>
            <span className="inline-flex items-center gap-1 text-xs font-medium">
              <IconBattery level={device.batteryLevel} className="w-4 h-4" />
              <span className="text-gray-700 dark:text-gray-300">{device.batteryLevel}%</span>
            </span>
          </div>
        )}
      </div>

      {/* Connect / In Use button */}
      <button
        onClick={(e) => { e.stopPropagation(); onConnect(device.id); }}
        disabled={!isConnectable}
        className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
          isConnectable
            ? 'bg-primary-600 text-white hover:bg-primary-700 active:bg-primary-800 shadow-sm hover:shadow'
            : isInUse
            ? 'bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-400 cursor-not-allowed'
            : 'bg-gray-100 text-gray-400 dark:bg-gray-700/50 dark:text-gray-500 cursor-not-allowed'
        }`}
      >
        {isInUse ? (
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-pulse" />
            {device.currentUser ? `In Use · ${device.currentUser.name}` : 'In Use'}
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

      {/* Notify me + waiting count for IN_USE devices */}
      {isInUse && (
        <div className="flex items-center gap-2 mt-2">
          <button
            onClick={(e) => { e.stopPropagation(); onReserve(device.id); }}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-400 dark:hover:bg-amber-900/40 transition-colors"
          >
            Notify me
          </button>
          {(device.reservationCount ?? 0) > 0 && (
            <span className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
              {device.reservationCount} waiting
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function DevicesPage() {
  const { devices, loading } = useDevices();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'all' | DeviceStatus>('all');
  const [search, setSearch] = useState('');

  const filteredDevices = useMemo(() => {
    let result = devices;
    if (filter !== 'all') {
      result = result.filter((d) => d.status === filter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (d) =>
          d.model?.toLowerCase().includes(q) ||
          d.serial.toLowerCase().includes(q) ||
          d.manufacturer?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [devices, filter, search]);

  const counts = useMemo(() => ({
    all: devices.length,
    [DeviceStatus.ONLINE]: devices.filter((d) => d.status === DeviceStatus.ONLINE).length,
    [DeviceStatus.IN_USE]: devices.filter((d) => d.status === DeviceStatus.IN_USE).length,
    [DeviceStatus.OFFLINE]: devices.filter((d) => d.status === DeviceStatus.OFFLINE).length,
    [DeviceStatus.ERROR]: devices.filter((d) => d.status === DeviceStatus.ERROR).length,
  }), [devices]);

  const toast = useToast();

  const handleConnect = async (deviceId: string) => {
    try {
      const res = await api.post<{ data: { id: string } }>(`/devices/${deviceId}/connect`);
      navigate(`/remote/${res.data.id}?deviceId=${deviceId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to connect');
    }
  };

  const handleReserve = async (deviceId: string) => {
    try {
      await api.post(`/devices/${deviceId}/reserve`);
      toast.success('You will be notified when this device is available');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reserve');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
          Devices
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          All connected mobile devices across test computers
        </p>
      </div>

      {/* Search + Filter */}
      <div className="relative">
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
        </svg>
        <input
          type="text"
          placeholder="Search by model, serial, manufacturer..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition"
        />
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {filterOptions.map((opt) => {
          const count = counts[opt.value];
          const isActive = filter === opt.value;
          return (
            <button
              key={opt.value}
              onClick={() => setFilter(opt.value)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300'
                  : 'bg-white text-gray-600 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700/50 border border-gray-200 dark:border-gray-700'
              }`}
            >
              {opt.label}
              <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                isActive
                  ? 'bg-primary-100 text-primary-700 dark:bg-primary-800 dark:text-primary-300'
                  : 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Device grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {loading ? (
          Array.from({ length: 8 }).map((_, i) => <DeviceCardSkeleton key={i} />)
        ) : filteredDevices.length > 0 ? (
          filteredDevices.map((device) => (
            <DeviceCard key={device.id} device={device} onConnect={handleConnect} onDetail={(id) => navigate(`/devices/${id}`)} onReserve={handleReserve} />
          ))
        ) : (
          <div className="col-span-full flex flex-col items-center justify-center py-16 text-gray-400 dark:text-gray-500">
            <IconDevice className="w-12 h-12 mb-3 opacity-40" />
            <p className="text-sm font-medium">
              {filter === 'all'
                ? 'No devices found'
                : `No ${filterOptions.find((o) => o.value === filter)?.label.toLowerCase()} devices`}
            </p>
            <p className="text-xs mt-1">
              {filter === 'all'
                ? 'Connect phones to a registered computer to get started.'
                : 'Try a different filter.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
