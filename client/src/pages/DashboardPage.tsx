import React from 'react';
import { Link } from 'react-router-dom';
import { ComputerStatus, DeviceStatus } from '@testfarm/shared';
import { useComputers, useDevices } from '../hooks/useDevices';

export default function DashboardPage() {
  const { computers, loading: loadingComputers } = useComputers();
  const { devices, loading: loadingDevices } = useDevices();

  const stats = {
    totalComputers: computers.length,
    connectedComputers: computers.filter((c) => c.status === ComputerStatus.CONNECTED).length,
    totalDevices: devices.length,
    onlineDevices: devices.filter((d) => d.status === DeviceStatus.ONLINE).length,
    inUseDevices: devices.filter((d) => d.status === DeviceStatus.IN_USE).length,
  };

  const isLoading = loadingComputers || loadingDevices;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Dashboard</h1>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
        <StatCard label="Total Computers" value={stats.totalComputers} loading={isLoading} />
        <StatCard label="Connected" value={stats.connectedComputers} color="green" loading={isLoading} />
        <StatCard label="Total Devices" value={stats.totalDevices} loading={isLoading} />
        <StatCard label="Online Devices" value={stats.onlineDevices} color="green" loading={isLoading} />
        <StatCard label="In Use" value={stats.inUseDevices} color="blue" loading={isLoading} />
      </div>

      {/* Recent Computers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Computers</h2>
            <Link to="/computers" className="text-sm text-primary-600 hover:text-primary-700">
              View all
            </Link>
          </div>
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {computers.slice(0, 5).map((computer) => (
              <div key={computer.id} className="p-4 flex justify-between items-center">
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">{computer.name}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{computer.ip} - {computer.os}</p>
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    computer.status === ComputerStatus.CONNECTED
                      ? 'bg-green-100 text-green-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {computer.status}
                </span>
              </div>
            ))}
            {computers.length === 0 && !isLoading && (
              <p className="p-4 text-gray-500 dark:text-gray-400 text-sm">No computers registered.</p>
            )}
          </div>
        </div>

        {/* Recent Devices */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Devices</h2>
            <Link to="/devices" className="text-sm text-primary-600 hover:text-primary-700">
              View all
            </Link>
          </div>
          <div className="divide-y divide-gray-100 dark:divide-gray-700">
            {devices.slice(0, 5).map((device) => (
              <div key={device.id} className="p-4 flex justify-between items-center">
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {device.model || device.serial}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {device.manufacturer} - Android {device.osVersion}
                  </p>
                </div>
                <StatusBadge status={device.status} />
              </div>
            ))}
            {devices.length === 0 && !isLoading && (
              <p className="p-4 text-gray-500 dark:text-gray-400 text-sm">No devices found.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, color, loading }: { label: string; value: number; color?: string; loading?: boolean }) {
  const colorClass = color === 'green'
    ? 'text-green-600'
    : color === 'blue'
      ? 'text-blue-600'
      : 'text-gray-900 dark:text-white';

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      {loading ? (
        <div className="h-9 w-12 bg-gray-200 dark:bg-gray-700 rounded animate-pulse mt-1" />
      ) : (
        <p className={`text-3xl font-bold mt-1 ${colorClass}`}>{value}</p>
      )}
    </div>
  );
}

const statusColorMap: Record<DeviceStatus, string> = {
  [DeviceStatus.ONLINE]: 'bg-green-100 text-green-800',
  [DeviceStatus.OFFLINE]: 'bg-gray-100 text-gray-800',
  [DeviceStatus.IN_USE]: 'bg-blue-100 text-blue-800',
  [DeviceStatus.ERROR]: 'bg-red-100 text-red-800',
};

function StatusBadge({ status }: { status: DeviceStatus }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusColorMap[status]}`}>
      {status}
    </span>
  );
}
