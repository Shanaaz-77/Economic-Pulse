import React, { useCallback, useEffect, useState } from 'react';
import { Cpu, CheckCircle2, RefreshCw, AlertCircle, Play, Rocket, Archive, ShieldCheck } from 'lucide-react';
import AdminService from '../../services/adminService';
import MlService from '../../services/mlService';
import { useLanguage } from '../../i18n/LanguageContext';

export default function AdminMlPanel({ onActionBanner }) {
  const { t } = useLanguage();
  const [models, setModels] = useState([]);
  const [monitoring, setMonitoring] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Quick train form state
  const [indicatorCode, setIndicatorCode] = useState('WB_GDP_CURRENT_USD');
  const [modelCode, setModelCode] = useState('STAT_EXP_SMOOTHING');
  const [training, setTraining] = useState(false);

  const loadModels = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [list, mon] = await Promise.all([
        AdminService.listMlModels(),
        MlService.getGovernanceMonitoring().catch(() => null),
      ]);
      setModels(list || []);
      setMonitoring(mon);
    } catch (err) {
      setError(err.message || 'Unable to load ML model registry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  const handleTrain = async () => {
    setTraining(true);
    try {
      const res = await AdminService.trainMlModel({
        indicator_code: indicatorCode,
        region_code: 'IND',
        model_code: modelCode,
        horizon_steps: 2,
      });
      onActionBanner?.({
        type: 'success',
        text: `Trained & evaluated ${res.model_code} (${res.version_tag}) -> ${res.lifecycle_state}.`,
      });
      await loadModels();
    } catch (err) {
      onActionBanner?.({ type: 'error', text: err.message || 'Training failed.' });
    } finally {
      setTraining(false);
    }
  };

  const handleApprove = async (modelId) => {
    try {
      const res = await AdminService.approveMlModel(modelId, {
        notes: 'Approved via Admin Console after verifying walk-forward baseline comparison.',
      });
      onActionBanner?.({ type: 'success', text: `Approved model ${res.model_code}:${res.version_tag}.` });
      await loadModels();
    } catch (err) {
      onActionBanner?.({ type: 'error', text: err.message || 'Approval blocked.' });
    }
  };

  const handleDeploy = async (modelId) => {
    try {
      const res = await AdminService.deployMlModel(modelId);
      onActionBanner?.({ type: 'success', text: `Deployed model ${res.model_code}:${res.version_tag} to production.` });
      await loadModels();
    } catch (err) {
      onActionBanner?.({ type: 'error', text: err.message || 'Deployment blocked.' });
    }
  };

  const handleRetire = async (modelId) => {
    try {
      const res = await AdminService.retireMlModel(modelId, {
        reason: 'Retired manually via Admin Governance Console.',
      });
      onActionBanner?.({ type: 'success', text: `Retired model ${res.model_code}:${res.version_tag}.` });
      await loadModels();
    } catch (err) {
      onActionBanner?.({ type: 'error', text: err.message || 'Retirement failed.' });
    }
  };

  if (loading) {
    return (
      <div className="p-8 rounded-3xl border border-soft-olive bg-card text-center text-xs font-mono text-muted-grey flex items-center justify-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
        <span>{t('admin.loadingMl')}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {/* Controlled Training Trigger */}
      <section className="bg-card rounded-3xl border border-soft-olive p-5 space-y-3">
        <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
          {t('admin.mlTrainBadge')}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={indicatorCode}
            onChange={(e) => setIndicatorCode(e.target.value)}
            className="text-xs font-mono bg-warm-white border border-soft-olive rounded-xl px-3 py-2"
          >
            <option value="WB_GDP_CURRENT_USD">WB_GDP_CURRENT_USD</option>
            <option value="WB_GDP_CONSTANT_2015_USD">WB_GDP_CONSTANT_2015_USD</option>
            <option value="WB_GDP_PER_CAPITA_CURRENT_USD">WB_GDP_PER_CAPITA_CURRENT_USD</option>
            <option value="WB_INFLATION_CPI_PCT">WB_INFLATION_CPI_PCT</option>
            <option value="WB_POPULATION_TOTAL">WB_POPULATION_TOTAL</option>
            <option value="WB_GDP_GROWTH_PCT">WB_GDP_GROWTH_PCT</option>
            <option value="WB_FX_INR_PER_USD">WB_FX_INR_PER_USD</option>
            <option value="WB_LENDING_INTEREST_RATE_PCT">WB_LENDING_INTEREST_RATE_PCT</option>
            <option value="WB_GFCF_PCT_GDP">WB_GFCF_PCT_GDP</option>
            <option value="WB_EXPORTS_PCT_GDP">WB_EXPORTS_PCT_GDP</option>
            <option value="WB_UNEMPLOYMENT_ILO_PCT">WB_UNEMPLOYMENT_ILO_PCT</option>
          </select>
          <select
            value={modelCode}
            onChange={(e) => setModelCode(e.target.value)}
            className="text-xs font-mono bg-warm-white border border-soft-olive rounded-xl px-3 py-2"
          >
            <option value="BASELINE_NAIVE">BASELINE_NAIVE</option>
            <option value="STAT_MOVING_AVG">STAT_MOVING_AVG</option>
            <option value="STAT_EXP_SMOOTHING">STAT_EXP_SMOOTHING</option>
            <option value="STAT_ARIMA_210">STAT_ARIMA_210</option>
            <option value="ML_RANDOM_FOREST">ML_RANDOM_FOREST (Requires &gt;= 20 obs)</option>
            <option value="ML_GRADIENT_BOOSTING">ML_GRADIENT_BOOSTING (Requires &gt;= 20 obs)</option>
            <option value="ML_XGBOOST_REG">ML_XGBOOST_REG (Requires &gt;= 20 obs)</option>
          </select>
          <button
            type="button"
            disabled={training}
            onClick={handleTrain}
            className="px-4 py-2 rounded-xl bg-olive-800 text-white text-xs font-semibold hover:bg-olive-900 disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{training ? t('admin.training') : t('admin.trainAndBacktest')}</span>
          </button>
        </div>
      </section>

      {/* Portfolio Validation, Drift & Retraining Summary */}
      {monitoring && (
        <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-2xl bg-card border border-soft-olive font-mono">
            <div className="text-[10px] text-muted-grey uppercase">Models</div>
            <div className="text-lg font-bold text-deep-olive">{monitoring.total_models}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-card border border-soft-olive font-mono">
            <div className="text-[10px] text-muted-grey uppercase">Production</div>
            <div className="text-lg font-bold text-olive-800">{monitoring.production_count}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-card border border-soft-olive font-mono">
            <div className="text-[10px] text-muted-grey uppercase">Eligible Candidates</div>
            <div className="text-lg font-bold text-olive-700">{monitoring.eligible_candidates_count}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-card border border-soft-olive font-mono">
            <div className="text-[10px] text-muted-grey uppercase">Retrain Eligible</div>
            <div className="text-lg font-bold text-charcoal">{monitoring.retraining_eligible_count}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-card border border-soft-olive font-mono">
            <div className="text-[10px] text-muted-grey uppercase">Drift Alerts</div>
            <div className="text-lg font-bold text-charcoal">{monitoring.drift_alerts_count}</div>
          </div>
        </section>
      )}

      {/* Model Registry Governance Table */}
      <section className="bg-card rounded-3xl border border-soft-olive p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-[10px] font-mono font-bold uppercase text-olive-800 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" />
            <span>ML MODEL REGISTRY & DEPLOYMENT GATES ({models.length})</span>
          </div>
          <button
            type="button"
            onClick={loadModels}
            className="px-2.5 py-1 rounded-lg border border-soft-olive text-[11px] font-mono hover:bg-pale-olive"
          >
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="border-b border-soft-olive text-[10px] text-muted-grey uppercase">
              <tr>
                <th className="py-2 pr-3">Model / Version</th>
                <th className="py-2 pr-3">Target</th>
                <th className="py-2 pr-3">Lifecycle</th>
                <th className="py-2 pr-3">MAE / Beats Baseline</th>
                <th className="py-2">Governance Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-soft-olive/60">
              {models.map((m) => {
                const monRow = monitoring?.models?.find((x) => x.model_id === m.model_id);
                return (
                <tr key={m.model_id}>
                  <td className="py-2.5 pr-3">
                    <div className="font-bold text-charcoal">{m.model_name}</div>
                    <div className="text-[10px] text-muted-grey">{m.version_tag}</div>
                  </td>
                  <td className="py-2.5 pr-3">{m.target_indicator_code} ({m.region_code})</td>
                  <td className="py-2.5 pr-3">
                    <div className="font-bold text-olive-800">{m.lifecycle_state}</div>
                    {monRow && (
                      <div className="text-[10px] text-muted-grey flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-olive-700" />
                        <span>{monRow.validation_verdict}</span>
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <div>
                      {m.evaluation_summary?.expanding_window?.mae ?? 'N/A'} /{' '}
                      {m.baseline_comparison?.beats_or_matches_baseline ? 'Yes' : 'No'}
                    </div>
                    {monRow && (
                      <div className="text-[10px] text-muted-grey">
                        95% Cov: {monRow.interval_95_coverage_pct ?? 'N/A'}% • {monRow.drift_detected ? 'DRIFT' : 'Stable'}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 flex flex-wrap gap-1.5">
                    {m.lifecycle_state === 'EVALUATED' && (
                      <button
                        type="button"
                        onClick={() => handleApprove(m.model_id)}
                        className="px-2.5 py-1 rounded-lg bg-olive-700 text-white text-[10px] font-semibold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3" /> Approve
                      </button>
                    )}
                    {m.lifecycle_state === 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => handleDeploy(m.model_id)}
                        className="px-2.5 py-1 rounded-lg bg-deep-olive text-white text-[10px] font-semibold inline-flex items-center gap-1"
                      >
                        <Rocket className="w-3 h-3" /> Deploy
                      </button>
                    )}
                    {m.lifecycle_state !== 'RETIRED' && (
                      <button
                        type="button"
                        onClick={() => handleRetire(m.model_id)}
                        className="px-2.5 py-1 rounded-lg border border-soft-olive text-muted-grey hover:text-charcoal text-[10px] inline-flex items-center gap-1"
                      >
                        <Archive className="w-3 h-3" /> Retire
                      </button>
                    )}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
