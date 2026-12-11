import React, { useEffect, useMemo, useState } from 'react';
import {
  GitBranch, AlertTriangle, CheckCircle2, Info, ShieldAlert, RefreshCw, Scale
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import EconomyService from '../../services/economyService';
import MlService from '../../services/mlService';
import ProvenanceMetaBar, { NoDataNotice } from '../../components/common/ProvenanceMetaBar';
import useThemeColors from '../../hooks/useThemeColors';

const REGIONS = [
  { code: 'IND', name: 'India' },
  { code: 'WLD', name: 'World' },
  { code: 'USA', name: 'United States' },
];

export default function ForecastsPage() {
  const themeColors = useThemeColors();
  const [regionCode, setRegionCode] = useState('IND');
  const [indicators, setIndicators] = useState([]);
  const [selectedCode, setSelectedCode] = useState('WB_GDP_CURRENT_USD');
  const [operationalOnly, setOperationalOnly] = useState(false);

  const [forecastResp, setForecastResp] = useState(null);
  const [compareResp, setCompareResp] = useState(null);
  const [historyObs, setHistoryObs] = useState([]);
  const [selectedModelKey, setSelectedModelKey] = useState('');
  const [governanceInfo, setGovernanceInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    EconomyService.listIndicators({ region_code: regionCode, page_size: 50 })
      .then((res) => {
        if (!active) return;
        const items = res.items || [];
        setIndicators(items);
        if (items.length && !items.some((i) => i.indicator_code === selectedCode)) {
          setSelectedCode(items[0].indicator_code);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [regionCode]);

  useEffect(() => {
    if (!selectedCode) return;
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      MlService.listForecasts({ indicator_code: selectedCode, region_code: regionCode, operational_only: operationalOnly }),
      MlService.compareForecasts({ indicator_code: selectedCode, region_code: regionCode }),
      EconomyService.getIndicatorObservations(selectedCode, { region_code: regionCode, page_size: 100 }),
      MlService.getGovernanceMonitoring().catch(() => null),
    ])
      .then(([fRes, cmpRes, obsRes, govRes]) => {
        if (!active) return;
        setForecastResp(fRes);
        setCompareResp(cmpRes);
        setGovernanceInfo(govRes);
        const seg = obsRes?.segments?.[0];
        setHistoryObs(seg ? seg.observations.filter((o) => !o.is_missing) : []);
        const keys = Object.keys(cmpRes?.forecasts_by_model || {});
        setSelectedModelKey(keys[0] || '');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load ML forecasts.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCode, regionCode, operationalOnly]);

  const activeModelSummary = useMemo(() => {
    const models = compareResp?.compared_models || [];
    return models.find((m) => `${m.model_code}:${m.version_tag}` === selectedModelKey) || models[0] || null;
  }, [compareResp, selectedModelKey]);

  const activeValidation = useMemo(() => {
    if (!activeModelSummary || !governanceInfo?.models) return null;
    return governanceInfo.models.find((m) => m.model_id === activeModelSummary.model_id) || null;
  }, [activeModelSummary, governanceInfo]);

  const chartData = useMemo(() => {
    const histPts = historyObs.map((o) => ({
      period: o.reference_period_label,
      observed: Number(o.normalized_value ?? o.original_value),
      predicted: null,
      lower80: null,
      upper80: null,
      lower95: null,
      upper95: null,
      isForecast: false,
    }));

    const modelPoints = selectedModelKey && compareResp?.forecasts_by_model?.[selectedModelKey]
      ? compareResp.forecasts_by_model[selectedModelKey]
      : (forecastResp?.forecasts || []);

    const fPts = modelPoints.map((f) => {
      const i80 = f.uncertainty_intervals?.find((u) => u.confidence_level_pct === 80);
      const i95 = f.uncertainty_intervals?.find((u) => u.confidence_level_pct === 95);
      return {
        period: `${f.forecast_reference_start.slice(0, 4)} (Est.)`,
        observed: null,
        predicted: Number(f.point_forecast),
        lower80: i80 ? Number(i80.lower_bound) : null,
        upper80: i80 ? Number(i80.upper_bound) : null,
        lower95: i95 ? Number(i95.lower_bound) : null,
        upper95: i95 ? Number(i95.upper_bound) : null,
        isForecast: true,
      };
    });

    return [...histPts, ...fPts];
  }, [historyObs, selectedModelKey, compareResp, forecastResp]);

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <GitBranch className="w-3.5 h-3.5" />
            <span>ML FORECASTING, WALK-FORWARD EVALUATION & UNCERTAINTY</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Macroeconomic Forecasts & Model Comparison
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans">
            Distinguishes verified historical observations from model-generated estimates (`Derived_Model`), showing honest coverage gates and walk-forward intervals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCode}
            onChange={(e) => setSelectedCode(e.target.value)}
            className="text-xs font-mono bg-card border border-soft-olive rounded-xl px-3 py-1.5"
          >
            {indicators.map((i) => (
              <option key={i.indicator_code} value={i.indicator_code}>{i.title}</option>
            ))}
          </select>
          <select
            value={regionCode}
            onChange={(e) => setRegionCode(e.target.value)}
            className="text-xs font-mono bg-card border border-soft-olive rounded-xl px-3 py-1.5"
          >
            {REGIONS.map((r) => (
              <option key={r.code} value={r.code}>{r.name}</option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 text-[11px] font-mono bg-card border border-soft-olive rounded-xl px-3 py-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={operationalOnly}
              onChange={(e) => setOperationalOnly(e.target.checked)}
              className="accent-olive-700"
            />
            <span>Deployed/Approved Only</span>
          </label>
        </div>
      </div>

      {/* Explicit Observed vs Estimate Boundary */}
      <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive flex items-start space-x-3 text-xs">
        <AlertTriangle className="w-5 h-5 text-olive-800 shrink-0 mt-0.5" />
        <div className="text-muted-grey leading-relaxed">
          <strong className="text-deep-olive font-serif">Mandatory Scientific Separation:</strong>{' '}
          Solid historical points are <strong>Observed Official Truth</strong> (`core.economic_observations`); forecasted values are <strong>Derived Model Estimates</strong> (`ml.forecast_records`). Unapproved `EVALUATED` baseline candidates are labeled accordingly and not treated as deployed operational forecasts.
        </div>
      </div>

      {loading ? (
        <div className="p-8 rounded-2xl border border-soft-olive bg-card text-center text-xs font-mono text-muted-grey flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
          <span>Loading historical observations, walk-forward backtests, and forecasts...</span>
        </div>
      ) : error ? (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      ) : (
        <div className="space-y-6">
          {/* Dataset Suitability Banner */}
          {forecastResp?.suitability && (
            <div className="p-4 rounded-2xl bg-pale-olive/60 border border-soft-olive text-xs font-mono flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-olive-800">DATA SUITABILITY ({forecastResp.suitability.suitability_status}): </span>
                <span className="text-charcoal">{forecastResp.suitability.required_observations_note}</span>
              </div>
              <span className="text-[11px] text-muted-grey">
                Usable: {forecastResp.suitability.usable_observations} • Missing: {forecastResp.suitability.missing_periods} • Quarantined: {forecastResp.suitability.quarantined_periods}
              </span>
            </div>
          )}

          {/* Main Forecast Chart Card */}
          <div className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-soft-olive">
              <div>
                <h2 className="text-xl font-bold font-serif text-deep-olive">
                  Observed Trajectory vs. Model Forecasts ({selectedCode})
                </h2>
                {activeModelSummary && (
                  <div className="text-xs font-mono text-muted-grey mt-0.5">
                    Model: {activeModelSummary.model_name} ({activeModelSummary.version_tag}) • State: <strong>{activeModelSummary.lifecycle_state}</strong>
                  </div>
                )}
              </div>

              {compareResp?.compared_models?.length > 0 && (
                <select
                  value={selectedModelKey}
                  onChange={(e) => setSelectedModelKey(e.target.value)}
                  className="text-xs font-mono bg-warm-white border border-soft-olive rounded-xl px-3 py-1.5"
                >
                  {compareResp.compared_models.map((m) => {
                    const k = `${m.model_code}:${m.version_tag}`;
                    return (
                      <option key={k} value={k}>
                        {m.model_name} [{m.lifecycle_state}]
                      </option>
                    );
                  })}
                </select>
              )}
            </div>

            {forecastResp?.availability_message && chartData.every((d) => !d.isForecast) ? (
              <NoDataNotice message={forecastResp.availability_message} />
            ) : null}

            <div className="w-full h-80">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                  <XAxis dataKey="period" tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }} />
                  <YAxis tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }} width={70} />
                  <Tooltip />
                  <Area type="monotone" dataKey="upper95" stroke="none" fill="#9fb078" fillOpacity={0.2} name="95% Upper" />
                  <Area type="monotone" dataKey="lower95" stroke="none" fill="#ffffff" fillOpacity={0.0} name="95% Lower" />
                  <Area type="monotone" dataKey="observed" stroke="#47542d" strokeWidth={2.5} fill="#b7c694" fillOpacity={0.25} name="Observed Official" />
                  <Area type="monotone" dataKey="predicted" stroke="#a66321" strokeDasharray="5 5" strokeWidth={2.5} fill="#e8b88a" fillOpacity={0.2} name="Model Estimate (Derived)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <ProvenanceMetaBar
              indicatorName={selectedCode}
              unit={forecastResp?.suitability?.unit_code || ''}
              geography={regionCode}
              period={activeModelSummary ? `Train ${activeModelSummary.training_period_start}..${activeModelSummary.training_period_end}` : 'N/A'}
              source={activeModelSummary ? `${activeModelSummary.model_code} (${activeModelSummary.version_tag})` : 'No active model'}
              vintage={activeModelSummary?.training_data_vintage}
              baseYear={forecastResp?.suitability?.base_year}
              isDerived={true}
            />

            {activeValidation && (
              <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div>
                  <div className="text-[10px] text-muted-grey">Validation Verdict</div>
                  <div className="font-bold text-olive-800">{activeValidation.validation_verdict}</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-grey">95% Interval Coverage</div>
                  <div className="font-bold text-charcoal">{activeValidation.interval_95_coverage_pct ?? 'N/A'}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-grey">Drift Status</div>
                  <div className="font-bold text-charcoal">{activeValidation.drift_detected ? `ALERT (${activeValidation.drift_z_score} SD)` : 'Stable'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-muted-grey">Retraining</div>
                  <div className="font-bold text-charcoal">{activeValidation.retraining_eligible ? 'Eligible' : 'Current'}</div>
                </div>
              </div>
            )}
          </div>

          {/* Model Comparison & Backtest Leaderboard */}
          {compareResp?.compared_models?.length > 0 && (
            <div className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-olive-800">
                <Scale className="w-4 h-4" />
                <span>Walk-Forward Backtest Comparison vs. Naive Baseline</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="border-b border-soft-olive text-[10px] text-muted-grey uppercase">
                    <tr>
                      <th className="py-2 pr-3">Model</th>
                      <th className="py-2 pr-3">Lifecycle</th>
                      <th className="py-2 pr-3">Folds</th>
                      <th className="py-2 pr-3">MAE</th>
                      <th className="py-2 pr-3">RMSE</th>
                      <th className="py-2 pr-3">sMAPE %</th>
                      <th className="py-2">Beats Naive Baseline?</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-soft-olive/60">
                    {compareResp.compared_models.map((m) => {
                      const ev = m.evaluation_summary?.expanding_window;
                      const cmp = m.baseline_comparison;
                      return (
                        <tr key={m.model_id}>
                          <td className="py-2 pr-3 font-bold text-charcoal">{m.model_name}</td>
                          <td className="py-2 pr-3">{m.lifecycle_state}</td>
                          <td className="py-2 pr-3">{ev?.folds ?? 0}</td>
                          <td className="py-2 pr-3">{ev?.mae ?? 'N/A'}</td>
                          <td className="py-2 pr-3">{ev?.rmse ?? 'N/A'}</td>
                          <td className="py-2 pr-3">{ev?.smape ?? 'N/A'}</td>
                          <td className="py-2">
                            {cmp?.beats_or_matches_baseline ? (
                              <span className="text-olive-700 font-bold inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Yes
                              </span>
                            ) : (
                              <span className="text-callout-amber-text font-bold">No (Below Baseline)</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
