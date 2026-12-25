import React, { useState } from 'react';
import { History, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export default function HistoricalRealityCheckPanel({ episodes = [] }) {
  const { t, td } = useLanguage();
  const [selectedCode, setSelectedCode] = useState(episodes[0]?.event_code || null);
  const active = episodes.find((e) => e.event_code === selectedCode) || episodes[0];

  if (!episodes.length) {
    return (
      <div className="p-6 text-xs font-mono text-muted-grey">
        {t('scenarios.noHistoricalEpisodes', 'No historical episodes available for comparison.')}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl bg-pale-olive/50 border border-soft-olive text-xs flex items-start gap-2.5">
        <History className="w-4 h-4 text-olive-800 shrink-0 mt-0.5" />
        <div className="text-charcoal leading-relaxed">
          <strong className="font-serif text-deep-olive">{t('scenarios.historicalRealityCheckTitle', 'Historical Reality Check:')}</strong>{' '}
          {t('scenarios.historicalRealityCheckDesc', "Inspect how India's verified macro indicators actually behaved during past crisis and tightening episodes—preserving original units, frequencies, base years, methodologies, and data vintages. Historical correlation never proves causality.")}
        </div>
      </div>

      {/* Episode Picker */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {episodes.map((ep) => {
          const isSel = active?.event_code === ep.event_code;
          return (
            <button
              key={ep.event_code}
              type="button"
              onClick={() => setSelectedCode(ep.event_code)}
              className={`p-3 rounded-2xl border text-left transition ${
                isSel
                  ? 'bg-pale-olive border-olive-700 shadow-xs'
                  : 'bg-warm-white border-soft-olive hover:border-olive-500'
              }`}
            >
              <div className="text-[10px] font-mono font-bold text-olive-800">{ep.period_label}</div>
              <div className="text-xs font-bold font-serif text-deep-olive mt-0.5">{td(ep.title)}</div>
              <div className="text-[10px] font-mono text-muted-grey mt-1">
                {ep.observed_metrics?.length || 0} {t('scenarios.observedSpansRecorded', 'observed spans recorded')}
              </div>
            </button>
          );
        })}
      </div>

      {active && (
        <div className="p-5 rounded-2xl bg-card border border-soft-olive space-y-4 text-xs">
          <div className="pb-2 border-b border-soft-olive">
            <div className="text-[10px] font-mono uppercase text-olive-800 font-bold">{active.period_label}</div>
            <h4 className="text-lg font-bold font-serif text-deep-olive">{td(active.title)}</h4>
            <p className="text-charcoal mt-1 leading-relaxed">{td(active.description)}</p>
          </div>

          {active.observed_metrics?.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-soft-olive text-[10px] font-mono uppercase text-olive-800">
                    <th className="py-2 pr-2">{t('common.indicator', 'Indicator')}</th>
                    <th className="py-2 px-2">{t('scenarios.spanFreqCol', 'Span (Freq)')}</th>
                    <th className="py-2 px-2">{t('scenarios.startExtremeEndCol', 'Start → Extreme → End')}</th>
                    <th className="py-2 px-2">{t('scenarios.netShiftCol', 'Net Shift')}</th>
                    <th className="py-2 pl-2">{t('scenarios.baseYearVintageCol', 'Base Year / Methodology / Vintage')}</th>
                  </tr>
                </thead>
                <tbody>
                  {active.observed_metrics.map((m) => (
                    <tr key={m.indicator_code} className="border-b border-soft-olive/50">
                      <td className="py-2.5 pr-2">
                        <div className="font-semibold text-charcoal">{td(m.indicator_title)}</div>
                        <div className="text-[10px] font-mono text-muted-grey">{m.indicator_code} ({m.unit})</div>
                      </td>
                      <td className="py-2.5 px-2 font-mono text-[11px]">
                        {m.period_span} • {td(m.frequency)}
                      </td>
                      <td className="py-2.5 px-2 font-mono">
                        {m.start_value} → <strong>{m.peak_or_trough_value}</strong> → {m.end_value}
                      </td>
                      <td className="py-2.5 px-2 font-mono font-bold text-deep-olive">
                        {m.period_change >= 0 ? '+' : ''}{m.period_change} {m.unit}
                      </td>
                      <td className="py-2.5 pl-2 font-mono text-[10px] text-muted-grey">
                        <div>{td(m.base_year_or_price_basis)}</div>
                        <div>{td(m.methodology)} • {m.data_vintage}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-mono text-[11px]">
              {t('scenarios.noOverlappingObsFreq', { period: active.period_label })}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
              <div className="font-mono text-[10px] font-bold uppercase text-emerald-800 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Comparable Conditions
              </div>
              <ul className="list-disc pl-4 text-charcoal space-y-0.5">
                {active.comparable_conditions.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </div>
            <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-1">
              <div className="font-mono text-[10px] font-bold uppercase text-amber-800 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Important Structural Differences
              </div>
              <ul className="list-disc pl-4 text-charcoal space-y-0.5">
                {active.important_differences.map((d, i) => <li key={i}>{d}</li>)}
              </ul>
            </div>
          </div>

          {active.data_gaps?.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] font-mono text-amber-900">
              <strong>Data Gaps:</strong> {active.data_gaps.join(' | ')}
            </div>
          )}

          <div className="text-[11px] text-muted-grey flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 text-olive-700 shrink-0 mt-0.5" />
            <span>{active.methodological_limitations}</span>
          </div>
        </div>
      )}
    </div>
  );
}
