import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { healthAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from './Card';
import { Badge } from './Badge';
import { Button } from './Button';
import { AlertBanner } from './AlertBanner';
import { SkeletonBlock } from './Loader';

export function SystemDiagnosticsPanel({ compact = false }) {
  const [healthData, setHealthData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const toast = useToast();

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const response = await healthAPI.getStatus();
      setHealthData(response.data);
    } catch (err) {
      setErrorMsg(err.message);
      setHealthData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  const handleLiveRoundtripTest = async () => {
    setVerifying(true);
    setErrorMsg('');
    try {
      const result = await healthAPI.verifyDatabase();
      toast.success(result.message, 'Database Verified');
      await fetchHealth();
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message, 'Verification Failed');
    } finally {
      setVerifying(false);
    }
  };

  const dbConnected = Boolean(healthData?.database?.connected);

  return (
    <Card className="relative overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-concrete-200">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-navy-900 text-gold-400">
              <Activity className="w-4 h-4" />
            </span>
            <h3 className="text-base sm:text-lg font-bold text-navy-900">
              Platform Connectivity &amp; Stack Verification
            </h3>
          </div>
          <p className="text-xs sm:text-sm text-concrete-500 mt-1">
            Live verification across React Frontend, Express REST API, and MongoDB Database.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            leftIcon={RefreshCw}
            loading={loading}
            onClick={fetchHealth}
          >
            Refresh
          </Button>
          <Button
            variant="gold"
            size="sm"
            leftIcon={Database}
            loading={verifying}
            onClick={handleLiveRoundtripTest}
          >
            Verify DB Write/Read
          </Button>
        </div>
      </div>

      {errorMsg && (
        <AlertBanner
          type="error"
          title="Connection Check Alert"
          message={errorMsg}
          className="mt-4"
        />
      )}

      {loading && !healthData ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-28" />
        </div>
      ) : (
        <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-3' : 'lg:grid-cols-3'} gap-4 mt-5`}>
          {/* Backend Status */}
          <div className="rounded-xl bg-concrete-50 border border-concrete-200 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-navy-900 font-semibold text-sm">
                <Server className="w-4 h-4 text-navy-700" />
                <span>Express.js API</span>
              </div>
              <Badge tone={healthData ? 'success' : 'error'} dot>
                {healthData ? 'Online' : 'Offline'}
              </Badge>
            </div>
            <div className="mt-3 space-y-1 text-xs text-concrete-600 font-mono">
              <p>Node: {healthData?.backend?.nodeVersion || 'N/A'}</p>
              <p>Env: {healthData?.environment || 'development'}</p>
              <p>Uptime: {healthData ? `${healthData.uptimeSeconds}s` : '—'}</p>
            </div>
          </div>

          {/* MongoDB Status */}
          <div className="rounded-xl bg-concrete-50 border border-concrete-200 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-navy-900 font-semibold text-sm">
                <Database className="w-4 h-4 text-gold-600" />
                <span>MongoDB Engine</span>
              </div>
              <Badge tone={dbConnected ? 'success' : 'warning'} dot>
                {dbConnected ? 'Connected' : 'Disconnected'}
              </Badge>
            </div>
            <div className="mt-3 space-y-1 text-xs text-concrete-600 font-mono">
              <p>DB: {healthData?.database?.database || 'Not connected'}</p>
              <p>Host: {healthData?.database?.host || '—'}</p>
              <p>
                Ping:{' '}
                {healthData?.database?.latencyMs != null
                  ? `${healthData.database.latencyMs} ms`
                  : '—'}
              </p>
            </div>
          </div>

          {/* Security & Auth Foundation */}
          <div className="rounded-xl bg-concrete-50 border border-concrete-200 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-navy-900 font-semibold text-sm">
                <ShieldCheck className="w-4 h-4 text-navy-700" />
                <span>JWT &amp; bcrypt Core</span>
              </div>
              <Badge tone={dbConnected ? 'navy' : 'neutral'} dot>
                {dbConnected ? 'Configured' : 'Standby'}
              </Badge>
            </div>
            <div className="mt-3 space-y-1 text-xs text-concrete-600">
              <p className="flex items-center gap-1.5">
                {dbConnected ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                )}
                <span>Role-segregated Admin &amp; Customer routes</span>
              </p>
              <p className="font-mono text-[11px] text-concrete-500">
                Platform Runtime: {healthData?.foundation?.version || 'v2.0 Active'}
              </p>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
