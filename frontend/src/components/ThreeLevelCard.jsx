import React, { useState } from 'react';
import { ArrowUpRight, ArrowDownRight, Minus, Info, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';
import Sparkline from './Sparkline';

export default function ThreeLevelCard({ item }) {
  const [expanded, setExpanded] = useState(false);

  const getDirectionBadge = () => {
    if (item.direction === 'up') {
      return (
        <span className="chip-positive inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded border">
          <ArrowUpRight className="w-3.5 h-3.5 mr-0.5 text-olive-600" />
          <span>↑ vs prev ({item.prevValue})</span>
        </span>
      );
    }
    if (item.direction === 'down') {
      return (
        <span className="chip-negative inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded border">
          <ArrowDownRight className="w-3.5 h-3.5 mr-0.5 text-callout-amber-text" />
          <span>↓ vs prev ({item.prevValue})</span>
        </span>
      );
    }
    return (
      <span className="chip-neutral inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded border">
        <Minus className="w-3.5 h-3.5 mr-0.5" />
        <span>→ vs prev ({item.prevValue})</span>
      </span>
    );
  };

  return (
    <div className="bg-card rounded-2xl border border-soft-olive hover:border-olive-300 shadow-sm hover:shadow transition-all overflow-hidden flex flex-col">
      {/* Top Card Section */}
      <div className="p-4 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-grey">
              {item.category}
            </span>
            <h3 className="text-sm font-bold text-charcoal tracking-tight mt-0.5 font-serif truncate" title={item.title}>
              {item.title}
            </h3>
          </div>
          <div className="w-24 h-9 shrink-0 bg-pale-olive/40 p-0.5 rounded-lg border border-soft-olive/60">
            <Sparkline data={item.sparkline} color={item.direction === 'up' ? '#687747' : '#3F4A30'} height={32} />
          </div>
        </div>

        {/* Value Display */}
        <div className="mt-3 flex items-baseline justify-between">
          <div className="text-2xl font-bold font-mono tracking-tight text-charcoal">
            {item.value}
          </div>
          {getDirectionBadge()}
        </div>

        {/* Level 1: WHAT */}
        <div className="mt-3 pt-3 border-t border-soft-olive">
          <div className="text-[10px] font-mono font-bold uppercase text-olive-600">LEVEL 1 — WHAT IS THIS?</div>
          <p className="text-xs text-muted-grey leading-relaxed mt-1">
            {item.level1}
          </p>
        </div>
      </div>

      {/* Expandable Disclosure for Level 2 & Level 3 */}
      <div className="bg-pale-olive/60 border-t border-soft-olive">
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full px-4 py-2 text-left text-xs font-medium text-muted-grey hover:text-charcoal flex items-center justify-between transition"
        >
          <span className="flex items-center space-x-1.5">
            <Info className="w-3.5 h-3.5 text-olive-600" />
            <span>{expanded ? 'Hide Drivers & Household Impact' : 'Why this matters & Household Impact'}</span>
          </span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {expanded && (
          <div className="px-4 pb-4 pt-1 space-y-3 text-xs border-t border-soft-olive bg-card">
            
            {/* Level 2: WHY */}
            <div>
              <div className="text-[10px] font-mono font-bold uppercase text-deep-olive">LEVEL 2 — WHY IS IT MOVING?</div>
              <p className="text-muted-grey mt-0.5 leading-relaxed">
                {item.level2}
              </p>
            </div>

            {/* Level 3: SO WHAT */}
            <div>
              <div className="text-[10px] font-mono font-bold uppercase text-olive-600">LEVEL 3 — SO WHAT FOR HOUSEHOLDS & REGIONS?</div>
              <p className="text-muted-grey mt-0.5 leading-relaxed font-medium">
                {item.level3}
              </p>
            </div>

            {/* Nuance Warning */}
            <div className="nuance-callout p-2.5 rounded-xl text-[11px] flex items-start space-x-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-callout-amber-text shrink-0 mt-0.5" />
              <span><strong>Contextual Nuance:</strong> {item.nuance}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
