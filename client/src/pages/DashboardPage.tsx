import { Link } from 'react-router-dom';
import { ComputerStatus, DeviceStatus } from '@testfarm/shared';
import { useComputers, useDevices } from '../hooks/useDevices';
import type { Computer, Device } from '@testfarm/shared';

// ---------------------------------------------------------------------------
// SVG Icon Components
// ---------------------------------------------------------------------------

function IconServer({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="8" rx="2" />
      <rect x="2" y="14" width="20" height="8" rx="2" />
      <circle cx="6" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="6" cy="18" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function IconLink({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

function IconDevice({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="2" width="14" height="20" rx="2" />
      <line x1="12" y1="18" x2="12" y2="18.01" strokeWidth="2" />
    </svg>
  );
}

function IconSignal({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 20h.01" />
      <path d="M7 20v-4" />
      <path d="M12 20v-8" />
      <path d="M17 20V8" />
    </svg>
  );
}

function IconPlay({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polygon points="10,8 16,12 10,16" fill="currentColor" stroke="none" />
    </svg>
  );
}

function IconArrowRight({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14" />
      <path d="M12 5l7 7-7 7" />
    </svg>
  );
}

function IconMonitor({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  );
}

function IconAlertCircle({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Skeleton Components
// ---------------------------------------------------------------------------

function StatCardSkeleton() {
  return (
    <div className="relative overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5">
      <div className="flex items-start justify-between">
        <div className="space-y-3 flex-1">
          <div className="h-3 w-24 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
          <div className="h-8 w-16 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
        </div>
        <div className="h-10 w-10 rounded-lg bg-gray-200 dark:bg-gray-700 animate-pulse" />
      </div>
    </div>
  );
}

function ListItemSkeleton() {
  return (
    <div className="flex items-center justify-between px-5 py-4">
      <div className="flex items-center gap-3 flex-1">
        <div className="h-9 w-9 rounded-lg bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
        <div className="space-y-2 flex-1">
          <div className="h-4 w-32 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
          <div className="h-3 w-48 rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
        </div>
      </div>
      <div className="h-5 w-16 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse" />
    </div>
  );
}

function ListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="divide-y divide-gray-100 dark:divide-gray-700/50">
      {Array.from({ length: count }).map((_, i) => (
        <ListItemSkeleton key={i} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stat Card
// ---------------------------------------------------------------------------

interface StatCardProps {
  label: string;
  value: number;
  icon: JSX.Element;
  accentColor: 'slate' | 'emerald' | 'sky' | 'amber';
  loading?: boolean;
}

const accentStyles: Record<StatCardProps['accentColor'], {
  iconBg: string;
  iconText: string;
  valueTxt: string;
  bar: string;
}> = {
  slate: {
    iconBg: 'bg-gray-100 dark:bg-gray-700/50',
    iconText: 'text-gray-600 dark:text-gray-300',
    valueTxt: 'text-gray-900 dark:text-white',
    bar: 'bg-gray-300 dark:bg-gray-600',
  },
  emerald: {
    iconBg: 'bg-emerald-50 dark:bg-emerald-900/30',
    iconText: 'text-emerald-600 dark:text-emerald-400',
    valueTxt: 'text-emerald-700 dark:text-emerald-400',
    bar: 'bg-emerald-400 dark:bg-emerald-500',
  },
  sky: {
    iconBg: 'bg-sky-50 dark:bg-sky-900/30',
    iconText: 'text-sky-600 dark:text-sky-400',
    valueTxt: 'text-sky-700 dark:text-sky-400',
    bar: 'bg-sky-400 dark:bg-sky-500',
  },
  amber: {
    iconBg: 'bg-amber-50 dark:bg-amber-900/30',
    iconText: 'text-amber-600 dark:text-amber-400',
    valueTxt: 'text-amber-700 dark:text-amber-400',
    bar: 'bg-amber-400 dark:bg-amber-500',
  },
};

function StatCard({ label, value, icon, accentColor, loading }: StatCardProps) {
  const s = accentStyles[accentColor];

  if (loading) return <StatCardSkeleton />;

  return (
    <div className="relative overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5 transition-shadow hover:shadow-md">
      {/* Subtle top accent bar */}
      <div className={`absolute top-0 left-0 right-0 h-0.5 ${s.bar}`} />

      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
            {label}
          </p>
          <p className={`mt-2 text-3xl font-semibold tabular-nums ${s.valueTxt}`}>
            {value}
          </p>
        </div>
        <div className={`flex items-center justify-center h-10 w-10 rounded-lg ${s.iconBg}`}>
          <span className={s.iconText}>{icon}</span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Status Indicators
// ---------------------------------------------------------------------------

function ComputerStatusDot({ status }: { status: ComputerStatus }) {
  const isConnected = status === ComputerStatus.CONNECTED;
  return (
    <span className="relative flex h-2.5 w-2.5">
      {isConnected && (
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
      )}
      <span
        className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
          isConnected ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-600'
        }`}
      />
    </span>
  );
}

const deviceStatusConfig: Record<DeviceStatus, {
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

function DeviceStatusBadge({ status }: { status: DeviceStatus }) {
  const config = deviceStatusConfig[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${config.bg} ${config.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Computer List Item
// ---------------------------------------------------------------------------

function ComputerRow({ computer }: { computer: Computer }) {
  const isConnected = computer.status === ComputerStatus.CONNECTED;
  return (
    <div className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/30">
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
        isConnected
          ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400'
          : 'bg-gray-100 text-gray-400 dark:bg-gray-700/50 dark:text-gray-500'
      }`}>
        <IconMonitor className="w-4 h-4" />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
          {computer.name}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
          {computer.ip} &middot; {computer.os}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <ComputerStatusDot status={computer.status} />
        <span className={`text-xs font-medium ${
          isConnected
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-gray-400 dark:text-gray-500'
        }`}>
          {isConnected ? 'Connected' : 'Disconnected'}
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Device List Item
// ---------------------------------------------------------------------------

function DeviceRow({ device }: { device: Device }) {
  const hasError = device.status === DeviceStatus.ERROR;
  return (
    <div className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/30">
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
        hasError
          ? 'bg-red-50 text-red-500 dark:bg-red-900/30 dark:text-red-400'
          : 'bg-gray-100 text-gray-500 dark:bg-gray-700/50 dark:text-gray-400'
      }`}>
        <IconDevice className="w-4 h-4" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
            {device.model || device.serial}
          </p>
          {hasError && <IconAlertCircle className="w-3.5 h-3.5 text-red-500 dark:text-red-400 shrink-0" />}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
          {device.manufacturer}{device.osVersion ? ` \u00b7 Android ${device.osVersion}` : ''}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <DeviceStatusBadge status={device.status} />
        {device.currentUser && (
          <span className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[100px]">
            {device.currentUser.name}
          </span>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Empty State
// ---------------------------------------------------------------------------

function EmptyState({ icon, message }: { icon: JSX.Element; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400 dark:text-gray-500">
      <span className="mb-2 opacity-50">{icon}</span>
      <p className="text-sm">{message}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section Panel
// ---------------------------------------------------------------------------

function SectionPanel({
  title,
  linkTo,
  linkLabel,
  loading,
  isEmpty,
  emptyIcon,
  emptyMessage,
  children,
}: {
  title: string;
  linkTo: string;
  linkLabel: string;
  loading: boolean;
  isEmpty: boolean;
  emptyIcon: JSX.Element;
  emptyMessage: string;
  children: JSX.Element | JSX.Element[];
}) {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-700/50">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100 uppercase tracking-wide">
          {title}
        </h2>
        <Link
          to={linkTo}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary-600 dark:text-primary-500 hover:text-primary-700 dark:hover:text-primary-400 transition-colors"
        >
          {linkLabel}
          <IconArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Body */}
      {loading ? (
        <ListSkeleton />
      ) : isEmpty ? (
        <EmptyState icon={emptyIcon} message={emptyMessage} />
      ) : (
        <div className="divide-y divide-gray-100 dark:divide-gray-700/50">
          {children}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dashboard Page
// ---------------------------------------------------------------------------

export default function DashboardPage() {
  const { computers, loading: loadingComputers } = useComputers();
  const { devices, loading: loadingDevices } = useDevices();

  const stats = {
    totalComputers: computers.length,
    connectedComputers: computers.filter((c) => c.status === ComputerStatus.CONNECTED).length,
    totalDevices: devices.length,
    onlineDevices: devices.filter((d) => d.status === DeviceStatus.ONLINE || d.status === DeviceStatus.IN_USE).length,
    inUseDevices: devices.filter((d) => d.status === DeviceStatus.IN_USE).length,
  };

  const isLoading = loadingComputers || loadingDevices;

  const disconnectedCount = stats.totalComputers - stats.connectedComputers;
  const errorDevices = devices.filter((d) => d.status === DeviceStatus.ERROR).length;

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Infrastructure overview &mdash; computers and connected devices
        </p>
      </div>

      {/* Alert banner (only when there are issues) */}
      {!isLoading && (disconnectedCount > 0 || errorDevices > 0) && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-900/20 px-4 py-3">
          <IconAlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
          <div className="text-sm text-amber-800 dark:text-amber-300">
            {disconnectedCount > 0 && (
              <span>{disconnectedCount} computer{disconnectedCount > 1 ? 's' : ''} disconnected</span>
            )}
            {disconnectedCount > 0 && errorDevices > 0 && <span> &middot; </span>}
            {errorDevices > 0 && (
              <span>{errorDevices} device{errorDevices > 1 ? 's' : ''} in error state</span>
            )}
          </div>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard
          label="Computers"
          value={stats.totalComputers}
          icon={<IconServer />}
          accentColor="slate"
          loading={isLoading}
        />
        <StatCard
          label="Connected"
          value={stats.connectedComputers}
          icon={<IconLink />}
          accentColor="emerald"
          loading={isLoading}
        />
        <StatCard
          label="Devices"
          value={stats.totalDevices}
          icon={<IconDevice />}
          accentColor="slate"
          loading={isLoading}
        />
        <StatCard
          label="Online"
          value={stats.onlineDevices}
          icon={<IconSignal />}
          accentColor="emerald"
          loading={isLoading}
        />
        <StatCard
          label="In Use"
          value={stats.inUseDevices}
          icon={<IconPlay />}
          accentColor="sky"
          loading={isLoading}
        />
      </div>

      {/* Lists */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Computers panel */}
        <SectionPanel
          title="Computers"
          linkTo="/computers"
          linkLabel="View all"
          loading={loadingComputers}
          isEmpty={computers.length === 0}
          emptyIcon={<IconServer className="w-8 h-8" />}
          emptyMessage="No computers registered yet."
        >
          {computers.slice(0, 6).map((computer) => (
            <ComputerRow key={computer.id} computer={computer} />
          ))}
        </SectionPanel>

        {/* Devices panel */}
        <SectionPanel
          title="Devices"
          linkTo="/devices"
          linkLabel="View all"
          loading={loadingDevices}
          isEmpty={devices.length === 0}
          emptyIcon={<IconDevice className="w-8 h-8" />}
          emptyMessage="No devices found."
        >
          {devices.slice(0, 6).map((device) => (
            <DeviceRow key={device.id} device={device} />
          ))}
        </SectionPanel>
      </div>
    </div>
  );
}
