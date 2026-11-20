import React, { useState } from 'react';
import { TrendingUp, TrendingDown, Minus, Info, ChevronRight, ExternalLink } from 'lucide-react';
import Sparkline from '../Sparkline';

export default function IndicatorCard({
  indicator,
  onClick,
  evidenceMode = false
}) {
  const [expanded, setExpanded] = useState(false);

  const isUp = indicator.direction === 'up';
  const isDown = indicator.direction === 'down';
  const isNeutral = indicator.direction === 'neutral';

  // Light: olive-tinted chips. Dark: chip-positive / chip-negative / chip-neutral class flips via CSS.
  const directionClass = isUp
    ? 'chip-positive text-olive-700 bg-olive-50 border-olive-200'
    : isDown
    ? 'chip-negative text-olive-800 bg-pale-olive border-soft-olive'
    : 'chip-neutral text-muted-grey bg-pale-olive border-soft-olive';

  return (
    <div
      className="card-premium p-5 flex flex-col justify-between relative group cursor-pointer transition-all duration-300 hover:shadow-md"
      onClick={() => onClick ? onClick(indicator) : setExpanded(prev => !prev)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          onClick ? onClick(indicator) : setExpanded(prev => !prev);
        }
      }}
    >
      {/* Top Header Row */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          {/* Category chip */}
          <span className="chip-category text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
            {indicator.category || 'Macro Metric'}
          </span>
          {/* Frequency label */}
          <span className="chip-category text-[10px] font-mono text-muted-grey">
            {indicator.frequency}
          </span>
        </div>

        <h4 className="text-base font-bold font-serif text-deep-olive group-hover:text-olive-800 transition-colors line-clamp-1">
          {indicator.name}
        </h4>
        <p className="text-xs text-muted-grey mt-0.5 line-clamp-2 font-sans">
          {indicator.shortExplanation || indicator.shortDesc}
        </p>
      </div>

      {/* Main Metric Value & Direction */}
      <div className="my-4 flex items-baseline justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-2xl sm:text-3xl font-bold font-display text-charcoal tracking-tight">
            {indicator.displayValue || indicator.current}
          </div>
          <div className="flex items-center space-x-1.5 mt-1 text-xs font-mono">
            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold border ${directionClass}`}>
              {isUp && <TrendingUp className="w-3 h-3 mr-1 inline" />}
              {isDown && <TrendingDown className="w-3 h-3 mr-1 inline" />}
              {isNeutral && <Minus className="w-3 h-3 mr-1 inline" />}
              {indicator.change}
            </span>
            <span className="text-muted-grey text-[10px] truncate">
              vs prev {indicator.previousValue ?? indicator.previous}
            </span>
          </div>
        </div>

        {/* Sparkline Visual */}
        {indicator.sparkline && (
          <div className="w-24 h-10 shrink-0 min-w-0 overflow-hidden">
            <Sparkline data={indicator.sparkline} color="#687747" height={36} />
          </div>
        )}
      </div>

      {/* Provenance & Benchmark Footer */}
      <div className="pt-3 border-t border-soft-olive text-[11px] font-mono text-muted-grey flex items-center justify-between">
        <span className="truncate max-w-[170px]" title={indicator.source}>
          {indicator.source?.split('(')[0] || 'MoSPI / RBI'}
        </span>
        <span className="text-olive-700 font-semibold group-hover:translate-x-0.5 transition-transform flex items-center">
          Explore <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
        </span>
      </div>

      {/* Evidence Mode Panel */}
      {evidenceMode && (
        <div className="mt-3 pt-2.5 border-t border-dashed border-olive-300 text-[10px] font-mono text-charcoal bg-pale-olive/70 p-2.5 rounded-lg space-y-1 animate-fadeIn">
          <div className="flex items-center justify-between text-olive-800 font-bold">
            <span>CONFIDENCE SCORE:</span>
            <span>{indicator.confidenceScore || 'High (95% Official Release)'}</span>
          </div>
          <div className="text-muted-grey line-clamp-2">
            <strong>Methodology:</strong> {indicator.methodologyNote || 'Official seasonal adjustment using X-13ARIMA-SEATS.'}
          </div>
          <div className="text-[9px] text-olive-700">
            Base: {indicator.baseYear || '2011-12'} • Released: {indicator.lastPublished || indicator.lastUpdated}
          </div>
        </div>
      )}
    </div>
  );
}
