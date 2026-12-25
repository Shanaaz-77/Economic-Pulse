import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, CalendarSearch, Compass, Microscope, AlertCircle } from 'lucide-react';
import { formatSeriesValue } from './comparisonPresets';
import { useLanguage } from '../../i18n/LanguageContext';

export default function EconomicInterpretationPanel({ relationship }) {
  const { t, td } = useLanguage();
  const spotlights = relationship?.historical_spotlights || [];
  const aligned = relationship?.aligned_points || [];
  const metaA = relationship?.indicator_a;
  const metaB = relationship?.indicator_b;
  const interp = relationship?.interpretation || {};

  const validPeriods = useMemo(
    () => aligned.filter((p) => p.value_a !== null || p.value_b !== null),
    [aligned]
  );

  const [selectedPeriod, setSelectedPeriod] = useState('');

  useEffect(() => {
    if (spotlights.length > 0) {
      setSelectedPeriod(spotlights[spotlights.length - 1].period_label);
    } else if (validPeriods.length > 0) {
      setSelectedPeriod(validPeriods[validPeriods.length - 1].period_label);
    } else {
      setSelectedPeriod('');
    }
  }, [spotlights, validPeriods]);

  const activePoint = useMemo(
    () => validPeriods.find((p) => p.period_label === selectedPeriod) || null,
    [validPeriods, selectedPeriod]
  );

  const activeSpotlight = useMemo(
    () => spotlights.find((s) => s.period_label === selectedPeriod) || null,
    [spotlights, selectedPeriod]
  );

  if (!relationship) return null;

  const sixQuestions = [
    {
      num: '1',
      title: t('provenance.qWhatHappened', { label: metaA?.short_label || 'Indicator A' }),
      body: td(interp.summary_a) || t('common.noDataAvailable'),
    },
    {
      num: '2',
      title: t('provenance.qWhatHappened', { label: metaB?.short_label || 'Indicator B' }),
      body: td(interp.summary_b) || t('common.noDataAvailable'),
    },
    {
      num: '3',
      title: t('provenance.qMoveTogether'),
      body: td(interp.co_movement_summary) || t('common.noDataAvailable'),
    },
    {
      num: '4',
      title: t('provenance.qDiverge'),
      body: td(interp.divergence_summary) || t('common.noDataAvailable'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* ── Section 5: Evidence-Grounded Six-Question Interpretation ── */}
      <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-5">
        <div className="pb-3 border-b border-soft-olive">
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <BookOpen className="w-3.5 h-3.5" />
            <span>{t('provenance.interpBadge')}</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-0.5">
            {t('provenance.interpHeading')}
          </h3>
          <p className="text-xs font-sans text-muted-grey mt-0.5">
            {t('provenance.interpSubtitle')}
          </p>
        </div>

        {/* 1-4 Trajectory, Co-movement, Divergence */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sixQuestions.map((item) => (
            <div key={item.num} className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-1.5">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                {item.num}. {item.title}
              </div>
              <p className="text-xs font-sans text-charcoal leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>

        {/* 5-6 Unusual Periods & Limitations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-2">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
              {t('provenance.qUnusual')}
            </div>
            {(interp.unusual_periods || []).length > 0 ? (
              <ul className="space-y-1.5 text-xs font-sans text-charcoal leading-relaxed">
                {interp.unusual_periods.map((u, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-600 mt-1.5 shrink-0" />
                    <span>{td(u)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs font-sans text-muted-grey">
                {t('common.noDataAvailable')}
              </p>
            )}
          </div>

          <div className="p-4 rounded-2xl border border-soft-olive bg-pale-olive/45 space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
              <AlertCircle className="w-3.5 h-3.5 text-olive-700" />
              <span>{t('provenance.qLimitations')}</span>
            </div>
            <ul className="space-y-1.5 text-xs font-sans text-charcoal leading-relaxed">
              {(interp.interpretation_limitations || relationship.limitations || []).map((lim, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-charcoal/60 mt-1.5 shrink-0" />
                  <span>{td(lim)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Economic Context vs Evidence Gaps */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-soft-olive">
          <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
              <Compass className="w-3.5 h-3.5 text-olive-700" />
              <span>{t('provenance.qMechanisms')}</span>
            </div>
            <ul className="space-y-2 text-xs font-sans text-charcoal leading-relaxed">
              {(interp.possible_mechanisms || []).length > 0 ? (
                interp.possible_mechanisms.map((mech, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-olive-700 mt-1.5 shrink-0" />
                    <span>{td(mech)}</span>
                  </li>
                ))
              ) : (
                <li className="text-muted-grey italic">
                  {t('common.noDataAvailable')}
                </li>
              )}
            </ul>
          </div>

          <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
              <Microscope className="w-3.5 h-3.5 text-olive-700" />
              <span>{t('provenance.qCausalNeeded')}</span>
            </div>
            <ul className="space-y-2 text-xs font-sans text-charcoal leading-relaxed">
              {(interp.causal_evidence_required || []).map((req, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-charcoal/60 mt-1.5 shrink-0" />
                  <span>{td(req)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── Section 6: Historical Period Investigation ── */}
      {validPeriods.length > 0 && (
        <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-soft-olive">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
                <CalendarSearch className="w-3.5 h-3.5" />
                <span>{t('provenance.periodInvBadge')}</span>
              </div>
              <h3 className="text-xl font-bold font-serif text-deep-olive mt-0.5">
                {t('provenance.periodInvHeading')}
              </h3>
            </div>

            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              aria-label="Inspect historical period"
              className="text-xs font-mono bg-warm-white border border-soft-olive rounded-xl px-3 py-1.5 text-charcoal outline-none focus:border-olive-600 self-start"
            >
              {[...validPeriods].reverse().map((p) => (
                <option key={p.period_label} value={p.period_label}>
                  Period {p.period_label}
                </option>
              ))}
            </select>
          </div>

          {spotlights.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {spotlights.map((sp) => {
                const active = sp.period_label === selectedPeriod;
                return (
                  <button
                    key={sp.period_label}
                    type="button"
                    onClick={() => setSelectedPeriod(sp.period_label)}
                    className={`px-3 py-1 rounded-xl text-xs font-mono border transition ${
                      active
                        ? 'bg-olive-800 text-white border-olive-800'
                        : 'bg-warm-white text-charcoal border-soft-olive hover:bg-pale-olive'
                    }`}
                  >
                    {sp.period_label}
                  </button>
                );
              })}
            </div>
          )}

          {activePoint && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-1">
                <div className="text-[10px] font-mono uppercase text-olive-800 font-bold">
                  Indicator A • {activePoint.period_label}
                </div>
                <div className="text-xs font-serif font-semibold text-charcoal">{metaA?.title}</div>
                <div className="text-2xl font-bold font-display text-deep-olive">
                  {activePoint.is_missing_a
                    ? 'Missing (NULL)'
                    : formatSeriesValue(activePoint.value_a, metaA?.unit_code, metaA?.unit_symbol)}
                </div>
                <div className="text-[11px] font-mono text-muted-grey">
                  {activePoint.index_a !== null ? `Indexed = ${activePoint.index_a.toFixed(2)}` : 'No index value'}
                  {activePoint.yoy_a !== null
                    ? ` • YoY: ${activePoint.yoy_a >= 0 ? '+' : ''}${activePoint.yoy_a.toFixed(2)}`
                    : ''}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-1">
                <div className="text-[10px] font-mono uppercase text-amber-900 font-bold">
                  Indicator B • {activePoint.period_label}
                </div>
                <div className="text-xs font-serif font-semibold text-charcoal">{metaB?.title}</div>
                <div className="text-2xl font-bold font-display text-amber-900">
                  {activePoint.is_missing_b
                    ? 'Missing (NULL)'
                    : formatSeriesValue(activePoint.value_b, metaB?.unit_code, metaB?.unit_symbol)}
                </div>
                <div className="text-[11px] font-mono text-muted-grey">
                  {activePoint.index_b !== null ? `Indexed = ${activePoint.index_b.toFixed(2)}` : 'No index value'}
                  {activePoint.yoy_b !== null
                    ? ` • YoY: ${activePoint.yoy_b >= 0 ? '+' : ''}${activePoint.yoy_b.toFixed(2)}`
                    : ''}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-soft-olive bg-pale-olive/50 space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-olive-800 font-bold">
                  {t('provenance.periodObsContext')}
                </div>
                <div className="text-xs font-sans text-charcoal leading-relaxed">
                  {td(activeSpotlight?.note) ||
                    `${activePoint.period_label} • ${relationship.region_name}`}
                </div>
                {activePoint.index_a !== null && activePoint.index_b !== null && (
                  <div className="text-[11px] font-mono text-deep-olive font-semibold pt-1">
                    {t('provenance.relativeSpread')} {Math.abs(activePoint.index_a - activePoint.index_b).toFixed(2)}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
