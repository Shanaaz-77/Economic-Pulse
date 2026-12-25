import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Scale, X, RefreshCw } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

function fmt(val, d = 3) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return 'N/A';
  return Number(val).toFixed(d);
}

export default function ScenarioComparatorPanel({
  slotA,
  slotB,
  comparisonData,
  comparing,
  onRunCompare,
  onClearSlot,
}) {
  const { t, td } = useLanguage();
  if (!slotA && !slotB) return null;

  const comparableTargets = comparisonData?.comparable_targets || [];
  const barData = comparableTargets.map((row) => ({
    name: row.target_indicator_code,
    Baseline: row.baseline_value,
    'Scenario A': row.scenario_a_value,
    'Scenario B': row.scenario_b_value,
  }));

  return (
    <div className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-soft-olive">
        <div className="flex items-center gap-2 text-sm font-bold font-serif text-deep-olive">
          <Scale className="w-4 h-4 text-olive-800" />
          <span>{t('scenarios.comparatorHeader', 'Multi-Scenario Side-by-Side Comparison (A vs B)')}</span>
        </div>
        {slotA && slotB && (
          <button
            type="button"
            disabled={comparing}
            onClick={onRunCompare}
            className="px-3.5 py-1.5 rounded-xl bg-olive-800 text-white text-xs font-semibold hover:bg-olive-900 disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${comparing ? 'animate-spin' : ''}`} />
            <span>{comparing ? t('scenarios.comparingLabel', 'Comparing...') : t('scenarios.computeComparison', 'Compute Comparison')}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {[
          { label: t('scenarios.scenarioALabel', 'Scenario A'), slot: slotA, key: 'A' },
          { label: t('scenarios.scenarioBLabel', 'Scenario B'), slot: slotB, key: 'B' },
        ].map(({ label, slot, key }) => (
          <div key={key} className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive flex items-start justify-between gap-2">
            {slot ? (
              <div>
                <div className="text-[10px] font-mono font-bold uppercase text-olive-800">{label}</div>
                <div className="font-bold text-charcoal mt-0.5">{td(slot.title)}</div>
                <div className="text-[11px] font-mono text-muted-grey mt-1">
                  {t('scenarios.shockLabel', 'Shock')}: {slot.shock_input?.shock_value} {slot.shock_input?.shock_unit} •{' '}
                  {slot.primary_impact?.target_indicator_code}: Δ {fmt(slot.primary_impact?.delta_in_target_units, 3)}{' '}
                  {slot.primary_impact?.target_unit}
                </div>
              </div>
            ) : (
              <div className="text-muted-grey font-mono text-[11px]">
                {t('scenarios.emptySlotPrompt', { label, key })}
              </div>
            )}
            {slot && (
              <button
                type="button"
                onClick={() => onClearSlot(key)}
                className="p-1 rounded-lg hover:bg-pale-olive text-muted-grey"
                aria-label={`Clear ${label}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {comparisonData && (
        <div className="space-y-4 pt-2">
          {comparisonData.comparison_notes?.length > 0 && (
            <div className="p-3 rounded-2xl bg-pale-olive/60 border border-soft-olive text-xs space-y-1">
              {comparisonData.comparison_notes.map((n, idx) => (
                <div key={idx} className="text-charcoal">{td(n)}</div>
              ))}
            </div>
          )}

          {barData.length > 0 && (
            <div className="h-56 w-full bg-warm-white p-3 rounded-2xl border border-soft-olive">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E5D8" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Baseline" fill="#9CA3AF" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Scenario A" fill="#3B4D1B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Scenario B" fill="#D97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-soft-olive text-[10px] font-mono uppercase text-olive-800">
                  <th className="py-2">Indicator</th>
                  <th className="py-2">Baseline</th>
                  <th className="py-2">Scenario A (Δ)</th>
                  <th className="py-2">Scenario B (Δ)</th>
                </tr>
              </thead>
              <tbody>
                {comparableTargets.map((row) => (
                  <tr key={row.target_indicator_code} className="border-b border-soft-olive/50">
                    <td className="py-2 font-medium text-charcoal">
                      {row.target_title} <span className="text-[10px] font-mono text-muted-grey">({row.target_unit})</span>
                    </td>
                    <td className="py-2 font-mono">{fmt(row.baseline_value, 3)}</td>
                    <td className="py-2 font-mono">
                      {row.scenario_a_value !== null ? `${fmt(row.scenario_a_value, 3)} (${fmt(row.scenario_a_delta, 3)})` : '—'}
                    </td>
                    <td className="py-2 font-mono">
                      {row.scenario_b_value !== null ? `${fmt(row.scenario_b_value, 3)} (${fmt(row.scenario_b_delta, 3)})` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {comparisonData.dimension_matrix?.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-soft-olive">
              <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
                Comprehensive 9-Dimension Scenario Comparison Matrix
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-soft-olive text-[10px] font-mono uppercase text-olive-800">
                      <th className="py-2 pr-2">Dimension</th>
                      <th className="py-2 px-2">Scenario A</th>
                      <th className="py-2 pl-2">Scenario B</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisonData.dimension_matrix.map((dm, idx) => (
                      <tr key={idx} className="border-b border-soft-olive/50">
                        <td className="py-2 pr-2 font-semibold text-deep-olive">{dm.dimension}</td>
                        <td className="py-2 px-2 font-mono text-[11px] text-charcoal">{dm.scenario_a}</td>
                        <td className="py-2 pl-2 font-mono text-[11px] text-charcoal">{dm.scenario_b}</td>
                      </tr>
                    ))}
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
