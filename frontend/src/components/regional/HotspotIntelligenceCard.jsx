import React from 'react';
import { MapPin, ShieldAlert, X, Building2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export default function HotspotIntelligenceCard({ hotspot, onClose }) {
  const { t, td } = useLanguage();
  if (!hotspot) return null;

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-pale-olive/50 border border-olive-600 space-y-3 animate-fadeIn">
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-soft-olive">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-olive-900">
            <MapPin className="w-3.5 h-3.5 text-olive-800" />
            <span>{td(hotspot.category)}</span>
            <span>•</span>
            <span>{td(hotspot.district_hint)} {t('regional.districtLabel', 'District')}</span>
          </div>
          <h4 className="text-base sm:text-lg font-bold font-serif text-deep-olive mt-1">
            {td(hotspot.name)}
          </h4>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white text-muted-grey"
            aria-label="Close hotspot briefing"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2 text-[10px] font-mono">
        <span className="px-2 py-0.5 rounded bg-white border border-soft-olive text-charcoal font-semibold">
          {td(hotspot.classification.replace(/_/g, ' '))}
        </span>
        <span className="px-2 py-0.5 rounded bg-white border border-soft-olive text-muted-grey">
          {t('regional.coords', 'Coords')}: {hotspot.lat.toFixed(4)}°N, {hotspot.lon.toFixed(4)}°E
        </span>
        <span className="px-2 py-0.5 rounded bg-white border border-soft-olive text-muted-grey">
          {t('regional.period', 'Period')}: {hotspot.reference_period}
        </span>
      </div>

      <div className="space-y-2 text-xs">
        <p className="text-charcoal leading-relaxed">
          <strong className="text-deep-olive">{t('regional.profile', 'Profile')}:</strong> {td(hotspot.factual_description)}
        </p>
        <p className="text-charcoal leading-relaxed">
          <strong className="text-deep-olive">{t('regional.economicSignificance', 'Economic Significance')}:</strong> {td(hotspot.economic_significance)}
        </p>
      </div>

      <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-[11px] text-amber-950 flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <strong className="font-mono uppercase text-[10px]">{t('regional.quantitativeBoundary', 'Quantitative Boundary')}: </strong>
          {td(hotspot.quantitative_note)}
        </div>
      </div>

      <div className="text-[10px] font-mono text-muted-grey flex items-center gap-1.5 pt-1">
        <Building2 className="w-3.5 h-3.5 text-olive-700 shrink-0" />
        <span>{t('regional.supportingSource', 'Supporting Source')}: {td(hotspot.supporting_source)}</span>
      </div>
    </div>
  );
}
