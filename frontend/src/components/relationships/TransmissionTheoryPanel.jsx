import React from 'react';
import { BookOpen, Compass, AlertCircle } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export default function TransmissionTheoryPanel({ analysis }) {
  const { t, td } = useLanguage();
  if (!analysis) return null;
  const tv = analysis.theory_vs_observed || {};

  return (
    <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-soft-olive">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <BookOpen className="w-3.5 h-3.5" />
            <span>{t('transmission.badge')}</span>
          </div>
          <h3 className="text-xl font-bold font-serif text-deep-olive mt-0.5">
            {t('transmission.heading')}
          </h3>
        </div>
        {tv.verdict_label && (
          <span className="px-3 py-1 rounded-xl text-[10px] font-mono font-bold bg-pale-olive text-olive-800 border border-soft-olive self-start">
            {td(tv.verdict_label)}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-2">
          <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
            {t('transmission.theoryTitle')}
          </div>
          <p className="text-xs font-sans text-charcoal leading-relaxed">{td(tv.economic_theory)}</p>
          <div className="p-2.5 rounded-xl bg-pale-olive/60 border border-soft-olive text-[11px] font-mono text-deep-olive">
            <strong>{t('transmission.mechanismLabel')}</strong> {td(tv.expected_mechanism)}
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-2">
          <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
            {t('transmission.observedTitle')}
          </div>
          <p className="text-xs font-sans text-charcoal leading-relaxed">{td(tv.observed_vs_theory)}</p>
          {tv.regime_behavior && (
            <p className="text-xs font-sans text-muted-grey leading-relaxed pt-1 border-t border-soft-olive/60">
              {td(tv.regime_behavior)}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-olive-800">
            <Compass className="w-3.5 h-3.5 text-olive-700" />
            <span>{t('transmission.confoundingTitle')}</span>
          </div>
          <ul className="space-y-1.5 text-xs font-sans text-charcoal list-disc pl-5">
            {(tv.confounding_variables || []).map((c, idx) => (
              <li key={idx}>{td(c)}</li>
            ))}
          </ul>
        </div>

        <div className="p-4 rounded-2xl border border-soft-olive bg-pale-olive/45 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-olive-800">
            <AlertCircle className="w-3.5 h-3.5 text-olive-700" />
            <span>{t('transmission.boundariesTitle')}</span>
          </div>
          {tv.missing_domestic_note && (
            <p className="text-xs font-sans text-amber-950 font-medium">{td(tv.missing_domestic_note)}</p>
          )}
          <ul className="space-y-1.5 text-xs font-sans text-charcoal list-disc pl-5">
            {(analysis.limitations || []).map((l, idx) => (
              <li key={idx}>{td(l)}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
