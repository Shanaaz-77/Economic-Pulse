import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { Layers, Info } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

const COVERAGE_BADGE = {
  OFFICIAL_AGGREGATE_EMPIRICAL: {
    label: 'Official Aggregate OLS',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  AGGREGATE_PROXY_ONLY: {
    label: 'Shock Driver Proxy',
    cls: 'bg-sky-50 text-sky-900 border-sky-200',
  },
  QUALITATIVE_MECHANISM_ONLY: {
    label: 'Qualitative Only (No Disaggregated Series)',
    cls: 'bg-amber-50 text-amber-900 border-amber-200',
  },
};

export default function ImpactExplorerPanel({ sectoralImpacts = [] }) {
  const { t, td } = useLanguage();
  const chartRows = sectoralImpacts
    .filter((s) => s.data_coverage_level === 'OFFICIAL_AGGREGATE_EMPIRICAL' && s.delta_in_units !== null)
    .map((s) => ({
      name: s.sector_code.replace('_', ' '),
      Delta: s.delta_in_units,
      unit: s.unit_symbol,
      title: td(s.sector_label),
    }));

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl bg-pale-olive/50 border border-soft-olive text-xs flex items-start gap-2.5">
        <Layers className="w-4 h-4 text-olive-800 shrink-0 mt-0.5" />
        <div className="text-charcoal leading-relaxed">
          <strong className="font-serif text-deep-olive">{t('scenarios.impactExplorerTitle', 'Multidimensional Real-Economy & Macro Exposure (10 Dimensions):')}</strong>{' '}
          {t('scenarios.impactExplorerDesc', 'Empirical figures below use strictly official aggregate PostgreSQL/FRED indicators matching your scenario frequency. Where disaggregations (household deciles, freight tariffs, firm margins, quarterly PLFS wages) are absent, Economic Pulse reports mechanisms transparently without fabricating sub-sector values.')}
        </div>
      </div>

      {chartRows.length > 0 && (
        <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive space-y-2">
          <div className="text-[11px] font-mono text-muted-grey">
            {t('scenarios.empiricalAggregateDeltaChart', 'Empirical Aggregate Delta Across Covered Sectors (in Native Units per Indicator)')}
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartRows} margin={{ top: 10, right: 20, bottom: 15, left: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E5D8" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip
                  contentStyle={{ fontSize: '11px', borderRadius: '12px' }}
                  formatter={(v, _n, props) => [`${Number(v) >= 0 ? '+' : ''}${Number(v).toFixed(4)} ${props.payload.unit}`, props.payload.title]}
                />
                <ReferenceLine y={0} stroke="#6B7280" />
                <Bar dataKey="Delta" fill="#3B4D1B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {sectoralImpacts.map((sec) => {
          const badge = COVERAGE_BADGE[sec.data_coverage_level] || COVERAGE_BADGE.QUALITATIVE_MECHANISM_ONLY;
          return (
            <div key={sec.sector_code} className="p-4 rounded-2xl bg-card border border-soft-olive space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-bold font-serif text-sm text-deep-olive">{td(sec.sector_label)}</div>
                  {sec.indicator_code && (
                    <div className="text-[10px] font-mono text-muted-grey">
                      {t('scenarios.proxyLabel', 'Proxy')}: {sec.indicator_code}
                    </div>
                  )}
                </div>
                <span className={`px-2 py-0.5 rounded-lg border text-[9px] font-mono font-bold ${badge.cls}`}>
                  {td(badge.label)}
                </span>
              </div>

              {sec.delta_in_units !== null && sec.delta_in_units !== undefined ? (
                <div className="p-2.5 rounded-xl bg-warm-white border border-soft-olive font-mono text-[11px] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {t('scenarios.baselineLabel', 'Baseline')} ({sec.baseline_period}): <strong>{sec.baseline_value}</strong> → {t('scenarios.scenarioLabel', 'Scenario')}:{' '}
                    <strong className="text-deep-olive">{sec.hypothetical_value} {sec.unit_symbol}</strong>
                  </span>
                  <span className="font-bold text-olive-900">
                    Δ {sec.delta_in_units >= 0 ? '+' : ''}{sec.delta_in_units} [{sec.lower_bound_95}, {sec.upper_bound_95}]
                  </span>
                </div>
              ) : null}

              <p className="text-charcoal leading-snug">{td(sec.mechanism_note)}</p>

              <div className="text-[10px] text-muted-grey flex items-start gap-1.5 pt-1 border-t border-soft-olive/50">
                <Info className="w-3 h-3 text-olive-700 shrink-0 mt-0.5" />
                <span>{td(sec.limitation_note)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
