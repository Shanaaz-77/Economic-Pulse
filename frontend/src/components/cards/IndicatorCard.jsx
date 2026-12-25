import React from 'react';
import { TrendingUp, TrendingDown, Minus, ChevronRight, ShieldCheck, AlertTriangle, Clock } from 'lucide-react';
import Sparkline from '../Sparkline';
import { useLanguage } from '../../i18n/LanguageContext';

const AVAILABILITY_PILLS = {
  AVAILABLE: {
    labelKey: 'cards.availAvailable',
    cls: 'text-olive-800 bg-pale-olive border-soft-olive',
    Icon: ShieldCheck,
  },
  QUARANTINED: {
    labelKey: 'cards.availQuarantined',
    cls: 'text-amber-900 bg-amber-50 border-amber-300',
    Icon: AlertTriangle,
  },
  SOURCE_NOT_ONBOARDED: {
    labelKey: 'cards.availNotOnboarded',
    cls: 'text-muted-grey bg-warm-white border-soft-olive',
    Icon: Clock,
  },
  AWAITING_OFFICIAL_DATA: {
    labelKey: 'cards.availAwaiting',
    cls: 'text-muted-grey bg-warm-white border-soft-olive',
    Icon: Clock,
  },
};

export default function IndicatorCard({
  indicator,
  onClick,
  evidenceMode = false
}) {
  const { t, td } = useLanguage();
  const isUp = indicator.direction === 'up';
  const isDown = indicator.direction === 'down';
  const isNeutral = indicator.direction === 'neutral';
  const isAvailable = indicator.dataAvailable !== false && indicator.availabilityStatus === 'AVAILABLE';
  const availMeta = AVAILABILITY_PILLS[indicator.availabilityStatus] || AVAILABILITY_PILLS.AWAITING_OFFICIAL_DATA;
  const StatusIcon = availMeta.Icon;

  // Light: olive-tinted chips. Dark: chip-positive / chip-negative / chip-neutral class flips via CSS.
  const directionClass = isUp
    ? 'chip-positive text-olive-700 bg-olive-50 border-olive-200'
    : isDown
    ? 'chip-negative text-olive-800 bg-pale-olive border-soft-olive'
    : 'chip-neutral text-muted-grey bg-pale-olive border-soft-olive';

  return (
    <div
      className="card-premium p-5 flex flex-col justify-between relative group cursor-pointer transition-all duration-300 hover:shadow-md"
      onClick={() => onClick && onClick(indicator)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && onClick) {
          onClick(indicator);
        }
      }}
    >
      {/* Top Header Row */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="chip-category text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
              {td(indicator.category) || t('cards.macroMetric')}
            </span>
            {indicator.scopeBadge && (
              <span className="text-[10px] font-mono text-olive-800 bg-warm-white px-1.5 py-0.5 rounded border border-soft-olive truncate">
                {td(indicator.scopeBadge)}
              </span>
            )}
          </div>
          <span className={`inline-flex items-center gap-1 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border ${availMeta.cls}`}>
            <StatusIcon className="w-2.5 h-2.5 shrink-0" />
            <span>{t(availMeta.labelKey)}</span>
          </span>
        </div>

        <h4 className="text-base font-bold font-serif text-deep-olive group-hover:text-olive-800 transition-colors line-clamp-1" title={td(indicator.name)}>
          {td(indicator.name)}
        </h4>
        <p className="text-xs text-muted-grey mt-0.5 line-clamp-2 font-sans">
          {td(indicator.shortExplanation || indicator.shortDesc)}
        </p>
      </div>

      {/* Main Metric Value & Direction */}
      <div className="my-4 flex items-baseline justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div
            className={`${
              isAvailable
                ? 'text-2xl sm:text-3xl font-bold font-display text-charcoal tracking-tight'
                : 'text-sm font-semibold font-sans text-muted-grey italic py-1'
            }`}
          >
            {td(indicator.displayValue || indicator.current)}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs font-mono">
            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold border ${directionClass}`}>
              {isUp && <TrendingUp className="w-3 h-3 mr-1 inline" />}
              {isDown && <TrendingDown className="w-3 h-3 mr-1 inline" />}
              {isNeutral && <Minus className="w-3 h-3 mr-1 inline" />}
              {td(indicator.change)}
            </span>
            <span className="text-muted-grey text-[10px] truncate">
              {isAvailable
                ? `${td(indicator.previousValue)}${indicator.unitSymbol ? ` • ${indicator.unitSymbol}` : ''} • ${td(indicator.frequency)}`
                : `${td(indicator.frequency)}${indicator.unitSymbol ? ` • ${indicator.unitSymbol}` : ''}`}
            </span>
          </div>
        </div>

        {/* Sparkline Visual */}
        {isAvailable && indicator.sparkline && (
          <div className="w-24 h-10 shrink-0 min-w-0 overflow-hidden">
            <Sparkline data={indicator.sparkline} color="#687747" height={36} />
          </div>
        )}
      </div>

      {/* Quarantine transparency tag if newer rows sit in staging */}
      {indicator.quarantinedCount > 0 && (
        <div className="mb-2.5 text-[10px] font-mono text-amber-900 bg-amber-50/70 border border-amber-200 rounded-lg px-2 py-1">
          {t('cards.quarantinedNotice', { count: indicator.quarantinedCount })}
        </div>
      )}

      {/* Provenance & Benchmark Footer */}
      <div className="pt-3 border-t border-soft-olive text-[11px] font-mono text-muted-grey flex items-center justify-between gap-2">
        <span className="truncate max-w-[195px]" title={indicator.source}>
          {indicator.source || 'MoSPI / World Bank'}
        </span>
        <span className="text-olive-700 font-semibold group-hover:translate-x-0.5 transition-transform flex items-center shrink-0">
          {t('cards.explore')} <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
        </span>
      </div>

      {/* Evidence Mode Panel */}
      {evidenceMode && (
        <div className="mt-3 pt-2.5 border-t border-dashed border-olive-300 text-[10px] font-mono text-charcoal bg-pale-olive/70 p-2.5 rounded-lg space-y-1 animate-fadeIn">
          <div className="flex items-center justify-between text-olive-800 font-bold">
            <span>{t('cards.verification')}</span>
            <span>{indicator.confidenceScore || 'Official_Verified'}</span>
          </div>
          <div className="text-muted-grey line-clamp-2">
            <strong>{t('cards.methodology')}</strong> {indicator.methodologyNote}
          </div>
          <div className="text-[9px] text-olive-700">
            {t('cards.base')} {indicator.baseYear || 'Current / Unindexed'} • {t('cards.vintage')} {indicator.lastPublished || 'N/A'}
          </div>
        </div>
      )}
    </div>
  );
}
