import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Database, Activity, RefreshCw, AlertCircle, Cpu, Lock } from 'lucide-react';
import AdminService from '../../services/adminService';
import { useLanguage } from '../../i18n/LanguageContext';

export default function AdminMonitoringPanel() {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMonitoring = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await AdminService.getSystemMonitoring();
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load system monitoring telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMonitoring();
  }, [loadMonitoring]);

  if (loading) {
    return (
      <div className="p-8 rounded-3xl border border-soft-olive bg-card text-center text-xs font-mono text-muted-grey flex items-center justify-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
        <span>Querying PostgreSQL, API latency, ETL & ML drift health...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
          {t('admin.infraTitle', { env: data.environment })}
        </div>
        <button
          type="button"
          onClick={loadMonitoring}
          className="px-3 py-1 rounded-xl border border-soft-olive text-xs font-mono hover:bg-pale-olive inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t('admin.refreshTelemetry')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
        <div className="p-4 rounded-2xl bg-card border border-soft-olive space-y-1">
          <div className="text-[10px] text-muted-grey uppercase flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-olive-700" /> PostgreSQL
          </div>
          <div className="text-lg font-bold text-deep-olive">{data.database?.status}</div>
          <div className="text-[11px] text-muted-grey">Ping latency: {data.database?.ping_latency_ms} ms</div>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-soft-olive space-y-1">
          <div className="text-[10px] text-muted-grey uppercase flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-olive-700" /> {t('admin.apiLatencyErrors')}
          </div>
          <div className="text-lg font-bold text-deep-olive">p95 {data.api_metrics?.latency_p95_ms} ms</div>
          <div className="text-[11px] text-muted-grey">
            Req: {data.api_metrics?.total_requests} • 4xx: {data.api_metrics?.error_4xx_count} • 5xx: {data.api_metrics?.error_5xx_count}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-soft-olive space-y-1">
          <div className="text-[10px] text-muted-grey uppercase flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-olive-700" /> {t('admin.mlPortfolioDrift')}
          </div>
          <div className="text-lg font-bold text-deep-olive">
            {data.ml_monitoring?.production_count} Prod / {data.ml_monitoring?.total_models} Total
          </div>
          <div className="text-[11px] text-muted-grey">
            Eligible: {data.ml_monitoring?.eligible_candidates_count} • Drift Alerts: {data.ml_monitoring?.drift_alerts_count}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-card border border-soft-olive space-y-1">
          <div className="text-[10px] text-muted-grey uppercase flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-olive-700" /> {t('admin.securityPosture')}
          </div>
          <div className="text-lg font-bold text-deep-olive">SameSite={data.security_posture?.cookie_samesite}</div>
          <div className="text-[11px] text-muted-grey">
            Cookie Secure: {String(data.security_posture?.cookie_secure)} • CORS Origins: {data.security_posture?.cors_origins_configured}
          </div>
        </div>
      </div>

      <section className="bg-card rounded-3xl border border-soft-olive p-5 space-y-3 font-mono text-xs">
        <div className="text-[10px] font-bold uppercase text-olive-800 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Ingestion & Quarantine Pipeline Status</span>
        </div>
        <div className="flex flex-wrap gap-3">
          {Object.entries(data.ingestion_monitoring?.jobs_by_status || {}).map(([st, cnt]) => (
            <span key={st} className="px-3 py-1 rounded-xl bg-pale-olive/60 border border-soft-olive">
              {st}: <strong>{cnt}</strong>
            </span>
          ))}
          <span className="px-3 py-1 rounded-xl bg-warm-white border border-soft-olive">
            Quarantined Backlog: <strong>{data.ingestion_monitoring?.quarantined_backlog ?? 0}</strong>
          </span>
        </div>
      </section>
    </div>
  );
}
