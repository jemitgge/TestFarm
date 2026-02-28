import React from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import RemoteScreen from '../components/remote/RemoteScreen';

export default function RemotePage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const deviceId = searchParams.get('deviceId') || '';

  const handleDisconnect = async () => {
    if (!sessionId) return;
    try {
      await api.post(`/devices/sessions/${sessionId}/disconnect`);
    } catch {
      // Ignore errors on disconnect
    }
    navigate('/devices');
  };

  if (!sessionId || !deviceId) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-8rem)]">
        <p className="text-gray-500">Invalid session.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Remote Control</h1>
        <button
          onClick={handleDisconnect}
          className="px-4 py-2 bg-red-600 text-white rounded-md text-sm font-medium hover:bg-red-700 transition"
        >
          Disconnect
        </button>
      </div>

      <div className="flex-1 bg-gray-900 rounded-lg overflow-hidden">
        <RemoteScreen
          sessionId={sessionId}
          deviceId={deviceId}
          onDisconnected={() => navigate('/devices')}
        />
      </div>
    </div>
  );
}
