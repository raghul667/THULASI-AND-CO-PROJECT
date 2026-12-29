import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { healthAPI } from '../../services/api';

export function SystemHealthBadge({ dark = false }) {
  const [status, setStatus] = useState('checking');

  const checkHealth = async () => {
    setStatus('checking');
    try {
      const res = await healthAPI.getStatus();
      setStatus(res.success && res.data?.database?.connected ? 'online' : 'degraded');
    } catch {
      setStatus('offline');
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  const stateConfig = {
    checking: {
      dot: 'bg-amber-400 animate-pulse',
      label: 'Checking API & DB...',
    },
    online: {
      dot: 'bg-emerald-500',
      label: 'API & MongoDB Live',
    },
    degraded: {
      dot: 'bg-amber-500',
      label: 'API Up • DB Offline',
    },
    offline: {
      dot: 'bg-red-500',
      label: 'Backend Unreachable',
    },
  };

  const current = stateConfig[status];

  return (
    <button
      type="button"
      onClick={checkHealth}
      title="Click to re-check Backend API and MongoDB connection"
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
        dark
          ? 'bg-navy-800/80 border-white/15 text-concrete-100 hover:border-gold-400/50'
          : 'bg-white border-concrete-200 text-navy-900 hover:border-navy-400 shadow-sm'
      }`}
    >
      <span className={`w-2 h-2 rounded-full ${current.dot}`} />
      <span>{current.label}</span>
      <RefreshCw
        className={`w-3 h-3 opacity-60 ${status === 'checking' ? 'animate-spin' : ''}`}
      />
    </button>
  );
}
