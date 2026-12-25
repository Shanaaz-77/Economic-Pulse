import React from 'react';
import { ShieldCheck, Info, FileSearch } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

/**
 * Mandatory provenance strip displayed beneath/above every official chart or card:
 * indicator name, unit, geography, period, source, data vintage, observed vs derived flag.
 */
export default function ProvenanceMetaBar({
  indicatorName,
  unit,
  geography,
  period,
  source,
  vintage,
  baseYear,
  isDerived = false,
  observationId = null,
  onInspectProvenance = null,
}) {
  const { t } = useLanguage();
  return (
    <div className="mt-3 pt-3 border-t border-soft-olive flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-muted-grey">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1 text-olive-800 font-semibold">
          <ShieldCheck className="w-3.5 h-3.5 text-olive-700" />
          <span>{isDerived ? t('cards.derivedAnalytics') : t('cards.officialObserved')}</span>
        </span>
        {indicatorName && (
          <span>
            <strong className="text-charcoal">{t('cards.indicatorLabel')}</strong> {indicatorName}
          </span>
        )}
        {unit && (
          <span>
            <strong className="text-charcoal">{t('cards.unitLabel')}</strong> {unit}
          </span>
        )}
        {geography && (
          <span>
            <strong className="text-charcoal">{t('cards.geographyLabel')}</strong> {geography}
          </span>
        )}
        {period && (
          <span>
            <strong className="text-charcoal">{t('cards.periodLabel')}</strong> {period}
          </span>
        )}
        {source && (
          <span>
            <strong className="text-charcoal">{t('cards.sourceLabel')}</strong> {source}
          </span>
        )}
        {vintage && (
          <span>
            <strong className="text-charcoal">{t('cards.vintageLabel')}</strong> {vintage}
          </span>
        )}
        {baseYear && (
          <span>
            <strong className="text-charcoal">{t('cards.baseYearLabel')}</strong> {baseYear}
          </span>
        )}
      </div>

      {observationId && onInspectProvenance && (
        <button
          type="button"
          onClick={() => onInspectProvenance(observationId)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pale-olive text-olive-800 border border-soft-olive hover:bg-light-olive transition font-semibold text-[10px]"
        >
          <FileSearch className="w-3 h-3" />
          <span>{t('cards.inspectLineage')}</span>
        </button>
      )}
    </div>
  );
}

export function NoDataNotice({ message, detail = null }) {
  const { t, td } = useLanguage();
  return (
    <div className="p-4 rounded-2xl border border-dashed border-olive-400 bg-pale-olive/50 text-xs font-sans text-charcoal flex items-start gap-2.5">
      <Info className="w-4 h-4 text-olive-700 shrink-0 mt-0.5" />
      <div className="space-y-1">
        <div className="font-semibold text-deep-olive">{message ? td(message) : t('home.noOfficialData')}</div>
        {detail && <div className="text-[11px] text-muted-grey">{td(detail)}</div>}
      </div>
    </div>
  );
}
