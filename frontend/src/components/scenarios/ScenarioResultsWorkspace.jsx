import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  BarChart,
  Bar,
  LineChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  Info,
  ShieldAlert,
  Scale,
  Database,
  BarChart3,
  GitBranch,
  Layers,
  History,
  FileText,
} from 'lucide-react';
import ProvenanceModal from '../common/ProvenanceModal';
import TransmissionExplorerPanel from './TransmissionExplorerPanel';
import ImpactExplorerPanel from './ImpactExplorerPanel';
import PolicyDecisionArenaPanel from './PolicyDecisionArenaPanel';
import HistoricalRealityCheckPanel from './HistoricalRealityCheckPanel';
import ResearchBriefPanel from './ResearchBriefPanel';
import { useLanguage } from '../../i18n/LanguageContext';

function fmt(val, digits = 3) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return 'N/A';
  return Number(val).toFixed(digits);
}

function signed(val, digits = 3) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return 'N/A';
  const n = Number(val);
  return `${n >= 0 ? '+' : ''}${n.toFixed(digits)}`;
}

const STUDIO_TABS = [
  { id: 'overview', labelKey: 'scenarios.tabOverview', icon: BarChart3 },
  { id: 'transmission', labelKey: 'scenarios.tabTransmission', icon: GitBranch },
  { id: 'impact', labelKey: 'scenarios.tabImpact', icon: Layers },
  { id: 'policy', labelKey: 'scenarios.tabPolicy', icon: Scale },
  { id: 'reality', labelKey: 'scenarios.tabReality', icon: History },
  { id: 'brief', labelKey: 'scenarios.tabBrief', icon: FileText },
];

export default function ScenarioResultsWorkspace({
  result,
  isStale,
  onSetCompareSlot,
  selectedPolicies = [],
  onTogglePolicy,
  payloadForBrief,
  researchBrief,
  onBriefLoaded,
}) {
  const { t } = useLanguage();
  const [studioTab, setStudioTab] = useState('overview');
  const [chartTab, setChartTab] = useState('trajectory');
  const [provenanceObsId, setProvenanceObsId] = useState(null);

  if (!result) {
    return (
      <div className="bg-card rounded-3xl border border-soft-olive p-8 text-center space-y-2">
        <div className="text-sm font-serif font-bold text-deep-olive">
          Select a Scenario & Click &quot;Run Scenario Simulation&quot;
        </div>
        <p className="text-xs text-muted-grey max-w-lg mx-auto">
          The Macroeconomic Scenario Laboratory evaluates conditional sensitivities strictly against verified Core PostgreSQL and official monthly FRED datasets without inventing synthetic baselines.
        </p>
      </div>
    );
  }

  const primary = result.primary_impact;
  const allTargets = [primary, ...(result.secondary_impacts || [])];
  const canShowProvenance = (obsId) => Boolean(obsId && !String(obsId).startsWith('fred:'));

  const targetBarData = allTargets
    .filter((t) => t.status === 'COMPUTED')
    .map((t) => ({
      name: t.target_indicator_code,
      Baseline: t.baseline_value,
      Hypothetical: t.hypothetical_value,
      Delta: t.delta_in_target_units,
      unit: t.target_unit,
    }));

  return (
    <div className="space-y-5">
      {isStale && (
        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-center gap-2 font-mono">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
          <span>Parameters edited — click &quot;Run Scenario Simulation&quot; to recompute results for updated inputs.</span>
        </div>
      )}

      {/* Header & Outcome Distinction */}
      <div className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-soft-olive">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider">
              <span className="px-2 py-0.5 rounded bg-pale-olive text-olive-900 border border-soft-olive">
                {result.data_distinction}
              </span>
              <span className="px-2 py-0.5 rounded bg-warm-white text-muted-grey border border-soft-olive">
                {result.category_label} • {result.frequency === 'M' ? 'Monthly' : 'Annual'} • {result.region_code}
              </span>
              {result.is_multi_shock && (
                <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200">
                  Multi-Shock ({result.shock_breakdown?.length || 2} simultaneous)
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-1.5">
              {result.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {result.computed && onSetCompareSlot && (
              <>
                <button
                  type="button"
                  onClick={() => onSetCompareSlot('A', result)}
                  className="px-2.5 py-1.5 rounded-xl border border-soft-olive bg-warm-white text-[11px] font-mono text-charcoal hover:border-olive-600 inline-flex items-center gap-1"
                >
                  <Scale className="w-3 h-3" /> Set as A
                </button>
                <button
                  type="button"
                  onClick={() => onSetCompareSlot('B', result)}
                  className="px-2.5 py-1.5 rounded-xl border border-soft-olive bg-warm-white text-[11px] font-mono text-charcoal hover:border-olive-600 inline-flex items-center gap-1"
                >
                  <Scale className="w-3 h-3" /> Set as B
                </button>
              </>
            )}
            <span
              className={`px-3 py-1 rounded-xl text-[11px] font-mono font-bold border ${
                result.computed
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {result.status}
            </span>
          </div>
        </div>

        {/* Studio Workspace Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {STUDIO_TABS.map((tabItem) => {
            const Icon = tabItem.icon;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setStudioTab(tabItem.id)}
                className={`px-3 py-2 rounded-xl text-[11px] font-mono font-semibold border transition inline-flex items-center gap-1.5 ${
                  studioTab === tabItem.id
                    ? 'bg-olive-800 text-white border-olive-800 shadow-xs'
                    : 'bg-warm-white text-charcoal border-soft-olive hover:border-olive-500'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t(tabItem.labelKey)}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: Overview & Charts */}
        {studioTab === 'overview' && (
          <div className="space-y-4">
            {!result.computed ? (
              <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                <div className="text-sm font-bold font-serif text-amber-950 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700" />
                  <span>Scenario Simulation Blocked — Official Domestic Dataset Not Onboarded</span>
                </div>
                <p className="text-xs text-amber-900 leading-relaxed">
                  {result.explanation?.empirical_finding}
                </p>
                <div className="text-[11px] font-mono text-amber-800">
                  Missing required sources: {(result.missing_sources || []).join(', ')}
                </div>
              </div>
            ) : (
              <>
                {/* Executive Summary KPI Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 text-xs font-mono">
                  <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
                    <div className="text-[10px] uppercase text-muted-grey">Driver Observed → Shifted</div>
                    <div className="font-bold text-sm text-charcoal">
                      {fmt(result.driver_baseline_value, 2)} → {fmt(result.driver_hypothetical_value, 2)}{' '}
                      <span className="text-[10px] font-normal">{result.driver_unit}</span>
                    </div>
                    <div className="text-[10px] text-olive-800 flex items-center justify-between">
                      <span>
                        Δ {signed(result.driver_effective_delta, 2)} ({result.driver_baseline_period})
                      </span>
                      {canShowProvenance(result.driver_observation_id) && (
                        <button
                          type="button"
                          onClick={() => setProvenanceObsId(result.driver_observation_id)}
                          className="underline hover:text-deep-olive inline-flex items-center gap-0.5"
                        >
                          <Database className="w-2.5 h-2.5" /> Provenance
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
                    <div className="text-[10px] uppercase text-muted-grey">
                      Observed Target Baseline ({primary.baseline_period})
                    </div>
                    <div className="font-bold text-base text-charcoal">
                      {fmt(primary.baseline_value, 3)}{' '}
                      <span className="text-[10px] font-normal">{primary.target_unit}</span>
                    </div>
                    <div className="text-[10px] text-muted-grey flex items-center justify-between">
                      <span>Official Verified Value</span>
                      {canShowProvenance(primary.baseline_observation_id) && (
                        <button
                          type="button"
                          onClick={() => setProvenanceObsId(primary.baseline_observation_id)}
                          className="underline hover:text-deep-olive"
                        >
                          Provenance
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-pale-olive border border-olive-500 space-y-1">
                    <div className="text-[10px] uppercase text-olive-900 font-bold">
                      Hypothetical Scenario Level
                    </div>
                    <div className="font-bold text-base text-deep-olive flex items-center gap-1.5">
                      <span>{fmt(primary.hypothetical_value, 3)}</span>
                      <span className="text-[10px] font-normal">{primary.target_unit}</span>
                      {(primary.delta_in_target_units || 0) >= 0 ? (
                        <ArrowUpRight className="w-4 h-4 text-emerald-700" />
                      ) : (
                        <ArrowDownRight className="w-4 h-4 text-rose-700" />
                      )}
                    </div>
                    <div className="text-[11px] font-bold text-olive-900">
                      Impact Δ: {signed(primary.delta_in_target_units, 4)} {primary.target_unit}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
                    <div className="text-[10px] uppercase text-muted-grey">95% Conditional Band & Fit</div>
                    <div className="font-bold text-xs text-charcoal">
                      [{fmt(primary.lower_bound_95, 3)}, {fmt(primary.upper_bound_95, 3)}]
                    </div>
                    <div className="text-[10px] text-muted-grey">
                      β={primary.slope_beta} • R²={primary.r_squared} • r={primary.pearson_r} • n={primary.sample_size}
                    </div>
                  </div>
                </div>

                {/* Multi-Shock Attribution Breakdown */}
                {result.is_multi_shock && result.shock_breakdown?.length > 1 && (
                  <div className="p-3.5 rounded-2xl bg-sky-50/60 border border-sky-200 space-y-2 text-xs">
                    <div className="font-mono text-[10px] font-bold uppercase text-sky-900">
                      Simultaneous Multi-Shock Attribution Breakdown (Partial Linear Superposition)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {result.shock_breakdown.map((sb, i) => (
                        <div key={i} className="p-2.5 rounded-xl bg-white border border-sky-200 font-mono text-[11px]">
                          <div className="font-bold text-charcoal">{sb.driver_indicator_code}</div>
                          <div>
                            Assumption: {sb.shock_value >= 0 ? '+' : ''}{sb.shock_value} {sb.shock_unit} (lag {sb.lag_periods})
                          </div>
                          <div className="text-deep-olive font-semibold">
                            Contribution: {sb.target_contribution_delta !== null ? `${signed(sb.target_contribution_delta, 4)} ${primary.target_unit}` : sb.status}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Chart View Tabs */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'trajectory', label: 'Horizon Trajectory (Baseline vs Scenario)' },
                    { id: 'sensitivity', label: 'Shock Sensitivity Curve' },
                    { id: 'multitarget', label: `All Targets (${allTargets.length})` },
                    { id: 'classification', label: 'Input & Metadata Audit' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setChartTab(t.id)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-mono font-semibold border transition ${
                        chartTab === t.id
                          ? 'bg-olive-800 text-white border-olive-800'
                          : 'bg-warm-white text-charcoal border-soft-olive hover:border-olive-500'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Visualization Stage */}
                <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive">
                  {chartTab === 'trajectory' && result.trajectory?.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between text-[11px] font-mono text-muted-grey">
                        <span>
                          Baseline (Observed Hold) vs Hypothetical Path ({primary.target_title})
                        </span>
                        <span>t0 = Observed Official Value • t+1.. = Hypothetical Counterfactual</span>
                      </div>
                      <div className="h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart data={result.trajectory} margin={{ top: 10, right: 20, bottom: 5, left: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E5D8" />
                            <XAxis dataKey="period_label" tick={{ fontSize: 10 }} />
                            <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} width={52} />
                            <Tooltip
                              contentStyle={{ fontSize: '11px', borderRadius: '12px' }}
                              formatter={(v, name) => [`${Number(v).toFixed(4)} ${primary.target_unit}`, name]}
                            />
                            <Legend wrapperStyle={{ fontSize: '11px' }} />
                            <Area
                              type="monotone"
                              dataKey="upper_bound_95"
                              name="95% Upper Bound"
                              stroke="none"
                              fill="#84A98C"
                              fillOpacity={0.18}
                            />
                            <Area
                              type="monotone"
                              dataKey="lower_bound_95"
                              name="95% Lower Bound"
                              stroke="none"
                              fill="#FFFFFF"
                              fillOpacity={0.0}
                            />
                            <Line
                              type="monotone"
                              dataKey="baseline_value"
                              name="Observed Baseline"
                              stroke="#6B7280"
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={{ r: 3 }}
                            />
                            <Line
                              type="monotone"
                              dataKey="hypothetical_value"
                              name="Hypothetical Scenario"
                              stroke="#3B4D1B"
                              strokeWidth={3}
                              dot={{ r: 4 }}
                            />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {chartTab === 'sensitivity' && result.sensitivity_curve?.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between text-[11px] font-mono text-muted-grey">
                        <span>Conditional Response Across Shock Intensities</span>
                        <span>Shows Δ Impact ({primary.target_unit}) with 95% Error Bounds</span>
                      </div>
                      <div className="h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={result.sensitivity_curve} margin={{ top: 10, right: 20, bottom: 5, left: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E5D8" />
                            <XAxis dataKey="shock_label" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} width={52} />
                            <Tooltip
                              contentStyle={{ fontSize: '11px', borderRadius: '12px' }}
                              formatter={(v, name) => [`${Number(v).toFixed(4)} ${primary.target_unit}`, name]}
                            />
                            <Legend wrapperStyle={{ fontSize: '11px' }} />
                            <ReferenceLine y={primary.baseline_value} stroke="#9CA3AF" strokeDasharray="3 3" />
                            <Line
                              type="monotone"
                              dataKey="upper_bound_95"
                              name="Upper 95% Bound"
                              stroke="#84A98C"
                              strokeDasharray="4 4"
                              dot={false}
                            />
                            <Line
                              type="monotone"
                              dataKey="hypothetical_value"
                              name="Scenario Level"
                              stroke="#3B4D1B"
                              strokeWidth={3}
                              dot={{ r: 4 }}
                            />
                            <Line
                              type="monotone"
                              dataKey="lower_bound_95"
                              name="Lower 95% Bound"
                              stroke="#84A98C"
                              strokeDasharray="4 4"
                              dot={false}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {chartTab === 'multitarget' && (
                    <div className="space-y-4">
                      {targetBarData.length > 0 && (
                        <div className="h-60 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={targetBarData} margin={{ top: 10, right: 20, bottom: 5, left: 5 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#E2E5D8" />
                              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                              <YAxis tick={{ fontSize: 10 }} width={50} />
                              <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '12px' }} />
                              <Legend wrapperStyle={{ fontSize: '11px' }} />
                              <Bar dataKey="Baseline" fill="#9CA3AF" radius={[4, 4, 0, 0]} />
                              <Bar dataKey="Hypothetical" fill="#4A5D23" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      )}

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-soft-olive text-[10px] font-mono uppercase text-olive-800">
                              <th className="py-2 pr-3">Target Indicator</th>
                              <th className="py-2 px-2">Role</th>
                              <th className="py-2 px-2">Baseline</th>
                              <th className="py-2 px-2">Scenario</th>
                              <th className="py-2 px-2">Δ Change</th>
                              <th className="py-2 px-2">95% Band</th>
                              <th className="py-2 pl-2">Stats (r / R² / n)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {allTargets.map((t) => (
                              <tr key={t.target_indicator_code} className="border-b border-soft-olive/50">
                                <td className="py-2.5 pr-3">
                                  <div className="font-semibold text-charcoal">{t.target_title}</div>
                                  <div className="text-[10px] font-mono text-muted-grey">
                                    {t.target_indicator_code} ({t.target_unit})
                                  </div>
                                </td>
                                <td className="py-2.5 px-2 font-mono text-[10px] uppercase">{t.target_role}</td>
                                <td className="py-2.5 px-2 font-mono">
                                  {t.status === 'COMPUTED' ? `${fmt(t.baseline_value, 3)}` : 'N/A'}
                                </td>
                                <td className="py-2.5 px-2 font-mono font-bold text-deep-olive">
                                  {t.status === 'COMPUTED' ? `${fmt(t.hypothetical_value, 3)}` : t.status}
                                </td>
                                <td className="py-2.5 px-2 font-mono font-semibold">
                                  {t.status === 'COMPUTED' ? signed(t.delta_in_target_units, 3) : 'Blocked'}
                                </td>
                                <td className="py-2.5 px-2 font-mono text-[11px]">
                                  {t.status === 'COMPUTED'
                                    ? `[${fmt(t.lower_bound_95, 2)}, ${fmt(t.upper_bound_95, 2)}]`
                                    : '—'}
                                </td>
                                <td className="py-2.5 pl-2 font-mono text-[10px] text-muted-grey">
                                  {t.status === 'COMPUTED'
                                    ? `r=${t.pearson_r} | R²=${t.r_squared} | n=${t.sample_size}`
                                    : t.channel_summary}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {chartTab === 'classification' && (
                    <div className="space-y-3 text-xs">
                      <div className="text-[11px] font-mono text-muted-grey">
                        Explicit Input & Output Role Classification + Verified Data Provenance
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-soft-olive text-[10px] font-mono uppercase text-olive-800">
                              <th className="py-2 pr-2">Field</th>
                              <th className="py-2 px-2">Value</th>
                              <th className="py-2 px-2">Classification</th>
                              <th className="py-2 pl-2">Dataset / Methodology / Base Year / Vintage</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(result.input_classifications || []).map((ic, i) => (
                              <tr key={i} className="border-b border-soft-olive/50">
                                <td className="py-2 pr-2 font-semibold text-charcoal">{ic.field_name}</td>
                                <td className="py-2 px-2 font-mono">{ic.display_value}</td>
                                <td className="py-2 px-2 font-mono text-[10px] text-olive-900 font-bold">
                                  {ic.classification_label}
                                </td>
                                <td className="py-2 pl-2 font-mono text-[10px] text-muted-grey">
                                  {ic.metadata
                                    ? `${ic.metadata.source} | ${ic.metadata.dataset} | ${ic.metadata.methodology} | ${ic.metadata.base_year_or_price_basis} | ${ic.metadata.data_vintage}`
                                    : 'User / Model Config'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Plain-English Explanation Panel */}
            {result.explanation && (
              <div className="pt-2 space-y-3">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5" />
                  <span>Plain-English Scenario Explanation & Statistical Boundary</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
                    <div className="font-mono text-[10px] font-bold uppercase text-olive-800">What Changed</div>
                    <p className="text-charcoal leading-relaxed">{result.explanation.what_changed}</p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
                    <div className="font-mono text-[10px] font-bold uppercase text-olive-800">Economic Mechanism (Theory)</div>
                    <p className="text-charcoal leading-relaxed">{result.explanation.economic_mechanism}</p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
                    <div className="font-mono text-[10px] font-bold uppercase text-olive-800">What Official History Shows</div>
                    <p className="text-charcoal leading-relaxed">{result.explanation.empirical_finding}</p>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
                    <div className="font-mono text-[10px] font-bold uppercase text-olive-800">Methodological Basis & ML Status</div>
                    <p className="text-charcoal leading-relaxed">{result.explanation.methodological_basis}</p>
                    <p className="text-[11px] font-mono text-muted-grey mt-1">{result.ml_status_note}</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-pale-olive/50 border border-soft-olive text-xs space-y-1.5">
                  <div className="font-bold text-deep-olive flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-olive-800" />
                    <span>Historical vs Hypothetical Boundary & Confidence Caveats</span>
                  </div>
                  <p className="text-charcoal">{result.explanation.historical_vs_hypothetical_boundary}</p>
                  <p className="text-muted-grey">{result.explanation.confidence_and_caveats}</p>
                  {primary?.diff_slope_beta !== null && primary?.diff_slope_beta !== undefined && (
                    <p className="text-[11px] font-mono text-olive-900">
                      Diagnostic Companion — First-Difference OLS (ΔY on ΔX): slope = {primary.diff_slope_beta}, R² = {primary.diff_r_squared}
                      {primary.residual_ar1 !== null ? `, residual AR(1) = ${primary.residual_ar1}` : ''}.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Interactive Economic Transmission Engine */}
        {studioTab === 'transmission' && (
          <TransmissionExplorerPanel nodes={result.transmission_pathway || []} />
        )}

        {/* TAB 3: Multidimensional Impact Explorer (10 Sectors) */}
        {studioTab === 'impact' && (
          <ImpactExplorerPanel sectoralImpacts={result.sectoral_impacts || []} />
        )}

        {/* TAB 4: Policy Decision Arena */}
        {studioTab === 'policy' && (
          <PolicyDecisionArenaPanel
            policyArena={result.policy_arena || []}
            selectedPolicies={selectedPolicies}
            onTogglePolicy={onTogglePolicy}
          />
        )}

        {/* TAB 5: Historical Reality Check */}
        {studioTab === 'reality' && (
          <HistoricalRealityCheckPanel episodes={result.historical_reality_check || []} />
        )}

        {/* TAB 6: Research Brief & PDF */}
        {studioTab === 'brief' && (
          <ResearchBriefPanel
            payloadForBrief={payloadForBrief}
            brief={researchBrief}
            onBriefLoaded={onBriefLoaded}
          />
        )}
      </div>

      {provenanceObsId && (
        <ProvenanceModal
          observationId={provenanceObsId}
          onClose={() => setProvenanceObsId(null)}
        />
      )}
    </div>
  );
}
