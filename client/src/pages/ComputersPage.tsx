import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { Computer, ComputerStatus } from '@testfarm/shared';

export default function ComputersPage() {
  const [computers, setComputers] = useState<Computer[]>([]);

  useEffect(() => {
    api.get<{ data: Computer[] }>('/computers').then((res) => setComputers(res.data));
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Computers</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {computers.map((computer) => (
          <Link
            key={computer.id}
            to={`/computers/${computer.id}`}
            className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 hover:shadow-md transition"
          >
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {computer.name}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  {computer.hostname} - {computer.ip}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {computer.os}
                </p>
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
          </Link>
        ))}

        {computers.length === 0 && (
          <p className="text-gray-500 dark:text-gray-400 col-span-full text-center py-12">
            No computers registered yet. Install the agent on a computer to get started.
          </p>
        )}
      </div>
    </div>
  );
}
