import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { DeviceStatus } from '@testfarm/shared';
import type { Device, SessionWithUser } from '@testfarm/shared';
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

function IconArrowLeft({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 12H5" />
      <path d="M12 19l-7-7 7-7" />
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

function IconEdit({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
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

function IconX({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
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

const sessionStatusConfig: Record<string, {
  bg: string;
  text: string;
  label: string;
}> = {
  active: {
    bg: 'bg-emerald-50 dark:bg-emerald-900/30',
    text: 'text-emerald-700 dark:text-emerald-400',
    label: 'Active',
  },
  ended: {
    bg: 'bg-gray-100 dark:bg-gray-700/50',
    text: 'text-gray-600 dark:text-gray-400',
    label: 'Ended',
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(d?: Date | string): string {
  if (!d) return '-';
  return new Date(d).toLocaleString();
}

function formatDuration(start: Date | string, end?: Date | string): string {
  const s = new Date(start).getTime();
  const e = end ? new Date(end).getTime() : Date.now();
  const diff = Math.floor((e - s) / 1000);
  if (diff < 60) return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ${diff % 60}s`;
  return `${Math.floor(diff / 3600)}h ${Math.floor((diff % 3600) / 60)}m`;
}

function formatCreatedDate(d?: Date | string): string {
  if (!d) return '-';
  return new Date(d).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

function DetailSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-4 w-32 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
      <div className="h-8 w-48 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
      <div className="h-4 w-72 rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5">
          <div className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex justify-between">
                <div className="h-4 w-24 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
                <div className="h-4 w-36 rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5">
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i}>
                <div className="h-3 w-16 rounded bg-gray-200 dark:bg-gray-700 animate-pulse mb-2" />
                <div className="h-9 w-full rounded-lg bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5">
        <div className="h-5 w-32 rounded bg-gray-200 dark:bg-gray-700 animate-pulse mb-4" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-12 w-full rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse mb-2" />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Inline Editable Field
// ---------------------------------------------------------------------------

interface EditableFieldProps {
  label: string;
  value: string;
  placeholder: string;
  onSave: (value: string) => void;
  multiline?: boolean;
}

function EditableField({ label, value, placeholder, onSave, multiline }: EditableFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const handleStartEdit = () => {
    setDraft(value);
    setEditing(true);
  };

  const handleSave = () => {
    onSave(draft.trim());
    setEditing(false);
  };

  const handleCancel = () => {
    setDraft(value);
    setEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !multiline) {
      e.preventDefault();
      handleSave();
    }
    if (e.key === 'Escape') {
      handleCancel();
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
          {label}
        </label>
        {!editing && (
          <button
            onClick={handleStartEdit}
            className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700/50 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            title={`Edit ${label}`}
          >
            <IconEdit className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {editing ? (
        <div className="space-y-2">
          {multiline ? (
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              rows={3}
              autoFocus
              className="w-full px-3 py-2 rounded-lg border border-primary-300 dark:border-primary-600 bg-white dark:bg-gray-900/50 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition resize-none"
            />
          ) : (
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              autoFocus
              className="w-full px-3 py-2 rounded-lg border border-primary-300 dark:border-primary-600 bg-white dark:bg-gray-900/50 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition"
            />
          )}
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleSave}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-primary-600 text-white text-xs font-medium hover:bg-primary-700 transition-colors"
            >
              <IconCheck className="w-3 h-3" />
              Save
            </button>
            <button
              onClick={handleCancel}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300 text-xs font-medium hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
            >
              <IconX className="w-3 h-3" />
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p className={`text-sm ${value ? 'text-gray-900 dark:text-gray-100' : 'text-gray-400 dark:text-gray-500 italic'}`}>
          {value || placeholder}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Info Row
// ---------------------------------------------------------------------------

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-gray-100 dark:border-gray-700/50 last:border-0">
      <span className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
        {label}
      </span>
      <span className="text-sm text-gray-900 dark:text-gray-100 text-right">
        {children}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface DeviceDetailResponse {
  device: Device;
  computerName: string;
  currentUser?: { id: string; name: string };
  reservationCount: number;
  recentSessions: SessionWithUser[];
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function DeviceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [device, setDevice] = useState<Device | null>(null);
  const [computerName, setComputerName] = useState('');
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string } | undefined>();
  const [reservationCount, setReservationCount] = useState(0);
  const [sessions, setSessions] = useState<SessionWithUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reserving, setReserving] = useState(false);

  const fetchData = useCallback(async () => {
    if (!id) return;
    try {
      const res = await api.get<{ data: DeviceDetailResponse }>(`/devices/${id}`);
      setDevice(res.data.device);
      setComputerName(res.data.computerName);
      setCurrentUser(res.data.currentUser);
      setReservationCount(res.data.reservationCount ?? 0);
      setSessions(res.data.recentSessions);
    } catch {
      navigate('/devices');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  // Initial load + polling every 10 seconds
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const handleSaveMetadata = useCallback(async (field: 'nickname' | 'team' | 'notes', value: string) => {
    if (!id || !device) return;
    setSaving(true);
    try {
      const payload = {
        nickname: device.nickname ?? '',
        team: device.team ?? '',
        notes: device.notes ?? '',
        [field]: value,
      };
      await api.patch(`/devices/${id}`, payload);
      setDevice((prev) => prev ? { ...prev, [field]: value } : prev);
      toast.success('Saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }, [id, device, toast]);

  const handleReserve = useCallback(async () => {
    if (!id) return;
    setReserving(true);
    try {
      await api.post(`/devices/${id}/reserve`);
      toast.success('You will be notified when this device becomes available');
      fetchData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to reserve';
      toast.error(message);
    } finally {
      setReserving(false);
    }
  }, [id, toast, fetchData]);

  if (loading) return <DetailSkeleton />;
  if (!device) return null;

  const cfg = statusConfig[device.status];
  const displaySessions = sessions.slice(0, 20);

  return (
    <div className="space-y-6">
      {/* Back link */}
      <button
        onClick={() => navigate('/devices')}
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
      >
        <IconArrowLeft className="w-4 h-4" />
        Back to Devices
      </button>

      {/* Header with action buttons on the right */}
      <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
            device.status === DeviceStatus.ERROR
              ? 'bg-red-50 text-red-500 dark:bg-red-900/30 dark:text-red-400'
              : 'bg-gray-100 text-gray-500 dark:bg-gray-700/50 dark:text-gray-400'
          }`}>
            <IconDevice className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
                {device.nickname || device.model || device.serial}
              </h1>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${cfg.bg} ${cfg.text}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                {cfg.label}
              </span>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {device.manufacturer}{device.manufacturer && ' · '}{device.serial}
            </p>
            {device.status === DeviceStatus.IN_USE && currentUser && (
              <p className="text-sm text-sky-600 dark:text-sky-400 mt-1 font-medium">
                In Use by {currentUser.name}
                {reservationCount > 0 && (
                  <span className="ml-2 text-xs text-gray-500 dark:text-gray-400 font-normal">
                    · {reservationCount} waiting
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {device.status === DeviceStatus.ONLINE && (
            <button
              onClick={async () => {
                try {
                  const res = await api.post<{ data: { id: string } }>(`/devices/${id}/connect`);
                  navigate(`/remote/${res.data.id}?deviceId=${id}`);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : 'Failed to connect');
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary-600 text-white hover:bg-primary-700 text-sm font-medium transition-colors shadow-sm hover:shadow"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="5,3 19,12 5,21" fill="currentColor" stroke="none" />
              </svg>
              Connect
            </button>
          )}
          {device.status === DeviceStatus.IN_USE && (
            <button
              onClick={handleReserve}
              disabled={reserving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800 dark:hover:bg-amber-900/40 text-sm font-medium transition-colors disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {reserving ? 'Reserving...' : 'Notify me'}
            </button>
          )}
        </div>
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Device Info Panel */}
        <div className="lg:col-span-2 rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100 uppercase tracking-wide mb-4">
            Device Information
          </h2>

          <InfoRow label="Model">
            {device.model || '-'}
          </InfoRow>
          <InfoRow label="Serial">
            <code className="text-xs font-mono bg-gray-50 dark:bg-gray-900/50 px-2 py-0.5 rounded">
              {device.serial}
            </code>
          </InfoRow>
          <InfoRow label="Manufacturer">
            {device.manufacturer || '-'}
          </InfoRow>
          <InfoRow label="OS Version">
            {device.osVersion ? `Android ${device.osVersion}` : '-'}
          </InfoRow>
          <InfoRow label="Screen Resolution">
            {device.screenResolution || '-'}
          </InfoRow>
          {device.ramSize && (
            <InfoRow label="RAM">
              {device.ramSize}
            </InfoRow>
          )}
          <InfoRow label="Battery">
            {device.batteryLevel != null ? (
              <span className="inline-flex items-center gap-1.5">
                <IconBattery level={device.batteryLevel} className="w-4 h-4" />
                {device.batteryLevel}%
              </span>
            ) : '-'}
          </InfoRow>
          {device.status === DeviceStatus.IN_USE && currentUser && (
            <InfoRow label="Current User">
              <span className="text-sky-600 dark:text-sky-400 font-medium">{currentUser.name}</span>
            </InfoRow>
          )}
          <InfoRow label="Computer">
            {computerName || '-'}
          </InfoRow>
          <InfoRow label="Registered">
            {formatCreatedDate(device.createdAt)}
          </InfoRow>
        </div>

        {/* Metadata Edit Panel */}
        <div className="rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100 uppercase tracking-wide mb-4">
            Metadata
          </h2>

          <div className="space-y-5">
            <EditableField
              label="Nickname"
              value={device.nickname ?? ''}
              placeholder="No nickname set"
              onSave={(v) => handleSaveMetadata('nickname', v)}
            />
            <EditableField
              label="Team"
              value={device.team ?? ''}
              placeholder="No team assigned"
              onSave={(v) => handleSaveMetadata('team', v)}
            />
            <EditableField
              label="Notes"
              value={device.notes ?? ''}
              placeholder="No notes"
              onSave={(v) => handleSaveMetadata('notes', v)}
              multiline
            />
          </div>

          {saving && (
            <div className="mt-4 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
              <span className="h-3 w-3 rounded-full border-2 border-primary-500 border-t-transparent animate-spin" />
              Saving...
            </div>
          )}
        </div>
      </div>

      {/* Usage History */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-700/50">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100 uppercase tracking-wide">
            Usage History
          </h2>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {displaySessions.length} session{displaySessions.length !== 1 ? 's' : ''}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  User
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Started
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Ended
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Duration
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Inputs
                </th>
                <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {displaySessions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center">
                    <div className="flex flex-col items-center text-gray-400 dark:text-gray-500">
                      <IconDevice className="w-8 h-8 mb-2 opacity-40" />
                      <p className="text-sm font-medium">No usage history</p>
                      <p className="text-xs mt-1">Sessions will appear here once the device is used.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                displaySessions.map((session) => {
                  const sCfg = sessionStatusConfig[session.status] ?? sessionStatusConfig.ended;
                  return (
                    <tr key={session.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {session.userName || 'Unknown'}
                        </p>
                        {session.userEmail && (
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {session.userEmail}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-sm text-gray-600 dark:text-gray-300">
                        {formatDate(session.startedAt)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-sm text-gray-600 dark:text-gray-300">
                        {formatDate(session.endedAt)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-sm text-gray-600 dark:text-gray-300 tabular-nums">
                        {formatDuration(session.startedAt, session.endedAt)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="text-sm text-gray-600 dark:text-gray-300 tabular-nums">
                          {session.inputCount ?? 0}
                        </span>
                        {session.actionSummary && (
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[140px]" title={session.actionSummary}>
                            {session.actionSummary}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${sCfg.bg} ${sCfg.text}`}>
                          {sCfg.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
