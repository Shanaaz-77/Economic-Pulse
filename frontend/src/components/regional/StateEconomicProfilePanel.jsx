import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Compass,
  BarChart3,
  Database,
  CheckCircle2,
  AlertTriangle,
  FileSearch,
  Scale,
  Plus,
  X,
} from 'lucide-react';
import useThemeColors from '../../hooks/useThemeColors';

function fmt(v, d = 2) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return 'N/A';
  return Number(v).toLocaleString(undefined, { maximumFractionDigits: d });
}

export default function StateEconomicProfilePanel({
  selectedGeo,
  stateProfile,
  profileLoading,
  comparedRegions = [],
  onToggleCompareRegion,
  onSelectHotspot,
  onInspectProvenance,
}) {
  const themeColors = useThemeColors();
  const [sectionTab, setSectionTab] = useState('trends'); // 'trends' | 'peers' | 'availability'
  const [activeTimelineCode, setActiveTimelineCode] = useState('IN_STATE_NSDP_CURRENT_INR');

  const timelines = stateProfile?.timelines || [];
  const activeTimeline = useMemo(
    () => timelines.find((t) => t.indicator_code === activeTimelineCode) || timelines[0] || null,
    [timelines, activeTimelineCode]
  );

  const chartSeries = useMemo(() => {
    if (!activeTimeline) return [];
    return (activeTimeline.points || []).map((pt) => ({
      period: pt.period_label,
      value: pt.value,
      yoy: pt.yoy_pct_change,
    }));
  }, [activeTimeline]);

  const peerBarData = useMemo(() => {
    return (stateProfile?.peer_benchmarks || []).map((pb) => ({
      name: pb.indicator_code.replace('IN_STATE_', '').replace('_CURRENT_INR', '').replace('_PCT', ''),
      State: pb.state_latest_value,
      Median: pb.peer_median_value,
      unit: pb.unit_symbol,
      samePeriod: pb.same_period_comparable,
      fullLabel: pb.label,
    }));
  }, [stateProfile]);

  const inComparison = comparedRegions.includes(selectedGeo?.regionCode);

  return (
    <div className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-6 shadow-xs space-y-5 animate-fadeIn">
      {/* Header Identity */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
            <span className="uppercase font-bold text-olive-800 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
              {selectedGeo.level} • {selectedGeo.regionCode}
            </span>
            {selectedGeo.lgdCode && (
              <span className="text-muted-grey bg-warm-white px-2 py-0.5 rounded border border-soft-olive">
                LGD: {selectedGeo.lgdCode}
              </span>
            )}
            {selectedGeo.validFrom && (
              <span className="text-muted-grey">Valid From: {selectedGeo.validFrom}</span>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1.5">
            {selectedGeo.name}
          </h2>
          <p className="text-xs text-muted-grey mt-0.5">
            {selectedGeo.observationCount > 0
              ? `${selectedGeo.observationCount} verified official sub-national observations across ${timelines.length} indicator series.`
              : `No Core observations ingested yet for ${selectedGeo.name}; genuine geographic & hotspot boundaries displayed cleanly.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onToggleCompareRegion && onToggleCompareRegion(selectedGeo.regionCode)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold border transition shrink-0 ${
            inComparison
              ? 'bg-olive-800 text-white border-olive-800'
              : 'bg-pale-olive hover:bg-light-olive text-olive-800 border-soft-olive'
          }`}
        >
          {inComparison ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{inComparison ? 'In Comparison' : 'Add to Compare'}</span>
        </button>
      </div>

      {/* Structural Discontinuity Disclosure (2014 AP/TG, 2019 JK/LA, 2020 DNH/DD) */}
      {selectedGeo.structuralNote && (
        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>{selectedGeo.structuralNote}</span>
        </div>
      )}

      {/* Tailored Discovery Prompts */}
      {stateProfile?.discovery_prompts?.length > 0 && (
        <div className="space-y-2">
          <div className="text-[10px] font-mono font-bold uppercase text-olive-800 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            <span>Contextual Discovery Prompts for {selectedGeo.name}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {stateProfile.discovery_prompts.map((pr) => (
              <button
                key={pr.prompt_code}
                type="button"
                onClick={() => {
                  if (pr.target_action === 'hotspots' && stateProfile.hotspots?.[0]) {
                    onSelectHotspot && onSelectHotspot(stateProfile.hotspots[0]);
                  } else if (pr.target_action === 'trends' || pr.target_action === 'availability') {
                    setSectionTab(pr.target_action);
                  }
                }}
                className="text-left p-3 rounded-2xl bg-warm-white border border-soft-olive hover:border-olive-600 transition space-y-1"
              >
                <div className="text-xs font-bold font-serif text-deep-olive leading-snug">{pr.title}</div>
                <p className="text-[10px] text-muted-grey leading-snug">{pr.description}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Section Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 pt-1">
        {[
          { id: 'trends', label: `State Economic Timelines (${timelines.length})`, icon: BarChart3 },
          { id: 'peers', label: `Peer Median Benchmarks (${peerBarData.length})`, icon: Scale },
          { id: 'availability', label: 'Data Availability & Gaps Matrix', icon: Database },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSectionTab(t.id)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-mono font-semibold border transition inline-flex items-center gap-1.5 ${
                sectionTab === t.id
                  ? 'bg-olive-800 text-white border-olive-800'
                  : 'bg-warm-white text-charcoal border-soft-olive hover:border-olive-500'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {profileLoading ? (
        <div className="p-6 text-center text-xs font-mono text-muted-grey">
          Loading {selectedGeo.name} verified state series from Core PostgreSQL...
        </div>
      ) : (
        <>
          {/* TAB 1: Tailored Official State Timelines */}
          {sectionTab === 'trends' && (
            <div className="space-y-4">
              {timelines.length === 0 ? (
                <div className="p-5 rounded-2xl bg-warm-white border border-soft-olive text-xs text-muted-grey">
                  No verified state-level time series exist in Core PostgreSQL for {selectedGeo.name} ({selectedGeo.regionCode}). Check the <strong>Data Availability &amp; Gaps Matrix</strong> tab for exact institutional explanations.
                </div>
              ) : (
                <>
                  {/* Metric Switcher Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {timelines.map((tl) => {
                      const active = activeTimeline?.indicator_code === tl.indicator_code;
                      return (
                        <button
                          key={tl.indicator_code}
                          type="button"
                          onClick={() => setActiveTimelineCode(tl.indicator_code)}
                          className={`text-left p-3.5 rounded-2xl border transition space-y-1 ${
                            active
                              ? 'bg-pale-olive border-olive-700 shadow-xs'
                              : 'bg-warm-white border-soft-olive hover:border-olive-400'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-olive-800 font-bold">
                            <span>{tl.indicator_code.replace('IN_STATE_', '')}</span>
                            <span>{tl.latest_period}</span>
                          </div>
                          <div className="text-xs font-serif font-bold text-charcoal truncate" title={tl.title}>
                            {tl.title}
                          </div>
                          <div className="flex items-baseline justify-between font-mono text-xs pt-0.5">
                            <span className="font-bold text-deep-olive text-sm">
                              {fmt(tl.latest_value)} {tl.unit_symbol}
                            </span>
                            <span className="text-[10px] text-muted-grey">
                              {tl.observation_count} obs ({tl.earliest_period}–{tl.latest_period})
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active State Timeline Chart + Full Provenance */}
                  {activeTimeline && chartSeries.length > 0 && (
                    <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-mono uppercase text-olive-800 font-bold">
                            {activeTimeline.frequency_name} • {activeTimeline.methodology_code}
                            {activeTimeline.base_year ? ` • Base ${activeTimeline.base_year}` : ''}
                          </div>
                          <h4 className="text-sm font-bold font-serif text-deep-olive">
                            {activeTimeline.title} ({activeTimeline.unit_symbol})
                          </h4>
                        </div>
                        {activeTimeline.latest_observation_id && onInspectProvenance && (
                          <button
                            type="button"
                            onClick={() => onInspectProvenance(activeTimeline.latest_observation_id)}
                            className="px-2.5 py-1 rounded-lg bg-pale-olive text-olive-900 border border-soft-olive text-[10px] font-mono font-semibold inline-flex items-center gap-1 hover:bg-light-olive"
                          >
                            <FileSearch className="w-3 h-3" /> Inspect Lineage
                          </button>
                        )}
                      </div>

                      <div className="h-56 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={chartSeries} margin={{ top: 8, right: 16, bottom: 5, left: 5 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} />
                            <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} width={58} />
                            <Tooltip
                              contentStyle={{ fontSize: '11px', borderRadius: '12px' }}
                              formatter={(val) => [`${fmt(val)} ${activeTimeline.unit_symbol}`, activeTimeline.title]}
                            />
                            <Area
                              type="monotone"
                              dataKey="value"
                              name={activeTimeline.title}
                              stroke="#3B4D1B"
                              fill="#84A98C"
                              fillOpacity={0.22}
                              strokeWidth={2.5}
                              connectNulls={false}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="text-[10px] font-mono text-muted-grey flex flex-wrap justify-between gap-2 pt-1 border-t border-soft-olive/60">
                        <span>Source: {activeTimeline.institution_name} ({activeTimeline.dataset_code})</span>
                        <span>Vintage: {activeTimeline.vintage_tag} • Missing periods remain gaps</span>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 2: Compatible State vs Peer Median Benchmarks */}
          {sectionTab === 'peers' && (
            <div className="space-y-3 text-xs">
              {peerBarData.length === 0 ? (
                <div className="p-5 rounded-2xl bg-warm-white border border-soft-olive text-muted-grey font-mono">
                  Insufficient compatible state observations to compute peer-median positioning for {selectedGeo.name}.
                </div>
              ) : (
                <>
                  <div className="p-3 rounded-xl bg-pale-olive/50 border border-soft-olive text-[11px] text-charcoal">
                    Compares {selectedGeo.name} strictly against verified states sharing identical frequency, base year (2011-12 / current), and methodology. Indicators missing for {selectedGeo.name} are omitted rather than zero-filled or ranked.
                  </div>

                  <div className="space-y-2.5">
                    {(stateProfile?.peer_benchmarks || []).map((pb) => (
                      <div key={pb.indicator_code} className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive flex flex-wrap items-center justify-between gap-3 font-mono">
                        <div>
                          <div className="font-bold font-serif text-sm text-deep-olive">{pb.label}</div>
                          <div className="text-[10px] text-muted-grey mt-0.5">
                            State Period: {pb.state_period} vs {pb.peer_state_count}-State Median ({pb.peer_period})
                            {!pb.same_period_comparable ? ' • Period mismatch caution' : ''}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs">
                            <span className="font-bold text-deep-olive">{fmt(pb.state_latest_value)}</span>
                            {' vs Median '}
                            <span className="font-semibold text-charcoal">{fmt(pb.peer_median_value)}</span>{' '}
                            <span className="text-[10px] text-muted-grey">{pb.unit_symbol}</span>
                          </div>
                          <div className="text-[11px] font-bold text-olive-800">
                            Spread: {pb.spread_vs_median >= 0 ? '+' : ''}{fmt(pb.spread_vs_median)} {pb.unit_symbol}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: Honest 7-Dimension Data Availability & Gaps Matrix */}
          {sectionTab === 'availability' && (
            <div className="space-y-2.5 text-xs">
              {(stateProfile?.availability_matrix || []).map((row) => {
                const isAvail = row.status === 'AVAILABLE';
                return (
                  <div key={row.dimension_key} className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold font-serif text-sm text-deep-olive">
                        {row.dimension_title}
                      </span>
                      {isAvail ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-mono font-bold">
                          <CheckCircle2 className="w-3 h-3" /> AVAILABLE ({row.observation_count} obs)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-mono font-bold">
                          UNAVAILABLE / PENDING
                        </span>
                      )}
                    </div>
                    {isAvail ? (
                      <div className="text-[11px] font-mono text-charcoal">
                        Latest ({row.latest_period}): <strong>{fmt(row.latest_value)} {row.unit_symbol}</strong> • {row.frequency} • Base: {row.base_year || 'N/A'} • {row.source_institution}
                      </div>
                    ) : (
                      <div className="text-[11px] text-muted-grey leading-snug">
                        {row.missing_periods_note}
                      </div>
                    )}
                  </div>
                );
              })}

              {selectedGeo.quarantinedCount > 0 && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs space-y-1">
                  <div className="font-mono font-bold text-amber-950 text-[11px]">
                    QUARANTINED / STAGED ROWS ({selectedGeo.quarantinedCount}) — EXCLUDED FROM ANALYTICS
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedGeo.quarantinedPeriods.map((qp, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded bg-white border border-amber-300 font-mono text-[10px]">
                        {qp.indicator_code.replace('IN_STATE_', '')} ({qp.period}: {qp.value ?? 'NA'})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
