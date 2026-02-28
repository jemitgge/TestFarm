import { Link } from 'react-router-dom';
import { ComputerStatus } from '@testfarm/shared';
import { useComputers } from '../hooks/useDevices';

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------

function IconMonitor({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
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

// ---------------------------------------------------------------------------
// Status Dot
// ---------------------------------------------------------------------------

function StatusDot({ connected }: { connected: boolean }) {
  return (
    <span className="relative flex h-2.5 w-2.5">
      {connected && (
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
      )}
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
        connected ? 'bg-emerald-500' : 'bg-gray-300 dark:bg-gray-600'
      }`} />
    </span>
  );
}

// ---------------------------------------------------------------------------
// Skeleton
// ---------------------------------------------------------------------------

function ComputerCardSkeleton() {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-lg bg-gray-200 dark:bg-gray-700 animate-pulse" />
        <div className="space-y-2 flex-1">
          <div className="h-5 w-32 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
          <div className="h-3 w-48 rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
          <div className="h-3 w-20 rounded bg-gray-100 dark:bg-gray-700/50 animate-pulse" />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Computer Card
// ---------------------------------------------------------------------------

function ComputerCard({ computer }: {
  computer: { id: string; name: string; hostname: string; ip: string; os: string; status: ComputerStatus };
}) {
  const isConnected = computer.status === ComputerStatus.CONNECTED;

  return (
    <Link
      to={`/computers/${computer.id}`}
      className="group relative rounded-xl border border-gray-200 dark:border-gray-700/60 bg-white dark:bg-gray-800/80 p-5 transition-all hover:shadow-md hover:border-gray-300 dark:hover:border-gray-600"
    >
      {/* Arrow indicator on hover */}
      <div className="absolute top-5 right-5 opacity-0 group-hover:opacity-100 transition-opacity">
        <IconArrowRight className="w-4 h-4 text-gray-400 dark:text-gray-500" />
      </div>

      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
          isConnected
            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400'
            : 'bg-gray-100 text-gray-400 dark:bg-gray-700/50 dark:text-gray-500'
        }`}>
          <IconMonitor className="w-5 h-5" />
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0 pr-6">
          <h3 className="font-semibold text-gray-900 dark:text-white truncate">
            {computer.name}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">
            {computer.hostname} · {computer.ip}
          </p>

          {/* Status + OS */}
          <div className="flex items-center gap-3 mt-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium">
              <StatusDot connected={isConnected} />
              <span className={isConnected
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-gray-400 dark:text-gray-500'
              }>
                {isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </span>
            <span className="text-xs text-gray-400 dark:text-gray-500">
              {computer.os}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ComputersPage() {
  const { computers, loading } = useComputers();

  const connectedCount = computers.filter((c) => c.status === ComputerStatus.CONNECTED).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            Computers
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Agent-registered test machines
          </p>
        </div>
        {!loading && computers.length > 0 && (
          <span className="text-sm text-gray-500 dark:text-gray-400">
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">{connectedCount}</span>
            {' / '}
            {computers.length} connected
          </span>
        )}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => <ComputerCardSkeleton key={i} />)
        ) : computers.length > 0 ? (
          computers.map((computer) => (
            <ComputerCard key={computer.id} computer={computer} />
          ))
        ) : (
          <div className="col-span-full flex flex-col items-center justify-center py-16 text-gray-400 dark:text-gray-500">
            <IconMonitor className="w-12 h-12 mb-3 opacity-40" />
            <p className="text-sm font-medium">No computers registered</p>
            <p className="text-xs mt-1">Install the agent on a test computer to get started.</p>
          </div>
        )}
      </div>
    </div>
  );
}
