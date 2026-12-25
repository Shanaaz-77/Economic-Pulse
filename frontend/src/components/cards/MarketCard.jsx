import React from 'react';
import { TrendingUp, TrendingDown, ArrowUpRight, ShieldCheck } from 'lucide-react';
import Sparkline from '../Sparkline';
import { useLanguage } from '../../i18n/LanguageContext';

export default function MarketCard({
  item,
  onClick,
  evidenceMode = false
}) {
  const { t } = useLanguage();
  const isUp = item.changePercent > 0;
  const isDown = item.changePercent < 0;

  return (
    <div
      onClick={() => onClick && onClick(item)}
      className="card-premium p-4 sm:p-5 flex flex-col justify-between hover:border-olive-400 transition-all cursor-pointer group"
    >
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="chip-category text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border">
            {item.category}
          </span>
          <span className="text-[10px] font-mono text-muted-grey">
            {item.ticker}
          </span>
        </div>

        <h4 className="text-base font-bold font-serif text-deep-olive group-hover:text-olive-800 transition-colors">
          {item.name}
        </h4>
      </div>

      <div className="my-3 flex items-baseline justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-xl sm:text-2xl font-bold font-display text-charcoal truncate">
            {typeof item.currentPrice === 'number'
              ? (item.currentPrice > 1000 ? item.currentPrice.toLocaleString('en-IN') : item.currentPrice.toFixed(2))
              : item.currentPrice}
            {item.unit && <span className="text-xs font-normal text-muted-grey ml-1 font-mono">{item.unit}</span>}
          </div>
          <div className="flex items-center space-x-1.5 mt-0.5 text-xs font-mono">
            <span
              className={`inline-flex items-center font-semibold ${
                isUp ? 'chip-positive' : isDown ? 'chip-negative' : 'chip-neutral'
              }`}
            >
              {isUp ? <TrendingUp className="w-3.5 h-3.5 mr-0.5 inline" /> : <TrendingDown className="w-3.5 h-3.5 mr-0.5 inline" />}
              {isUp ? '+' : ''}{item.changePercent}%
              {item.changePoints !== undefined && (
                <span className="text-muted-grey text-[10px] ml-1">
                  ({isUp ? '+' : ''}{item.changePoints})
                </span>
              )}
            </span>
          </div>
        </div>

        {item.historical && (
          <div className="w-20 h-8 shrink-0 min-w-0 overflow-hidden">
            <Sparkline
              data={item.historical.map(h => h.value)}
              color={isUp ? '#687747' : '#546237'}
              height={32}
            />
          </div>
        )}
      </div>

      <div className="pt-2.5 border-t border-soft-olive text-[11px] font-sans text-muted-grey line-clamp-2">
        {item.macroLink || t('cards.marketFallbackLink')}
      </div>

      {evidenceMode && item.peRatio && (
        <div className="mt-2 pt-2 border-t border-dashed border-olive-300 text-[10px] font-mono text-muted-grey flex items-center justify-between">
          <span>P/E: <strong>{item.peRatio}</strong></span>
          <span>P/B: <strong>{item.pbRatio}</strong></span>
          <span>Div Yield: <strong>{item.divYield}%</strong></span>
        </div>
      )}
    </div>
  );
}
