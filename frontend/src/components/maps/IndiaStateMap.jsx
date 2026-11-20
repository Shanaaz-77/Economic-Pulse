import React, { useState } from 'react';
import { REGIONAL_DATA } from '../../data/regionalData';
import { INDIA_SVG_STATES } from '../../data/indiaMapSvgData';
import useThemeColors from '../../hooks/useThemeColors';

export default function IndiaStateMap({
  selectedStateId = 'mh',
  onSelectState,
  selectedMetric = 'gsdpGrowth'
}) {
  const [hoveredStateId, setHoveredStateId] = useState(null);
  const themeColors = useThemeColors();

  // Retrieve economic metric values for a given state
  const getMetricData = (stateId) => {
    const found = REGIONAL_DATA.states.find(s => s.id === stateId);
    if (!found) {
      return { val: 7.0, display: '7.0%', name: stateId.toUpperCase() };
    }
    const val = found[selectedMetric] ?? found.gsdpGrowth ?? 7.0;
    let display = `${val}%`;
    if (selectedMetric === 'perCapitaIncome') display = `₹${val} Lakhs`;
    if (selectedMetric === 'population') display = `${val} Cr`;
    if (selectedMetric === 'infraIndex') display = `${val}/100`;

    return {
      val,
      display,
      name: found.name,
      capital: found.capital,
      gsdp: found.gsdp,
      unemployment: found.unemployment
    };
  };

  // Cohesive Olive Green Color Scale for authentic choropleth
  const getFillColor = (stateId, isSelected, isHovered) => {
    if (isSelected) return themeColors.mapSelected;
    if (isHovered) return themeColors.mapHover;

    const m = getMetricData(stateId);
    const v = Number(m.val) || 7.0;
    const { tier1, tier2, tier3, tier4, tier5 } = themeColors.mapScale;

    if (selectedMetric === 'gsdpGrowth') {
      if (v >= 8.2) return tier5;
      if (v >= 7.8) return tier4;
      if (v >= 7.4) return tier3;
      if (v >= 7.0) return tier2;
      return tier1;
    }
    if (selectedMetric === 'perCapitaIncome') {
      if (v >= 3.0) return tier5;
      if (v >= 2.2) return tier4;
      if (v >= 1.5) return tier2;
      return tier1;
    }
    if (selectedMetric === 'unemployment') {
      // lower is better
      if (v <= 4.5) return tier5;
      if (v <= 5.5) return tier4;
      if (v <= 6.5) return tier2;
      return tier1;
    }
    if (selectedMetric === 'infraIndex') {
      if (v >= 84) return tier5;
      if (v >= 78) return tier4;
      if (v >= 72) return tier2;
      return tier1;
    }
    return tier3;
  };

  const hoveredObj = hoveredStateId ? getMetricData(hoveredStateId) : null;

  return (
    <div className="relative w-full flex flex-col items-center bg-white rounded-3xl border border-soft-olive p-4 sm:p-6 shadow-sm">
      {/* Map Header with Legend & Quick State Jump */}
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-2 border-b border-soft-olive">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-olive-700 font-bold">
            OFFICIAL SURVEY BOUNDARIES (37 STATES & UNION TERRITORIES)
          </span>
          <h4 className="text-base sm:text-lg font-bold font-serif text-deep-olive">
            Geographic Economic Convergence
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Quick State Select Jump */}
          <select
            value={selectedStateId}
            onChange={(e) => onSelectState && onSelectState(e.target.value)}
            className="text-xs font-mono font-medium text-charcoal bg-warm-white border border-soft-olive rounded-xl px-2.5 py-1.5 outline-none focus:border-olive-600 shadow-2xs"
            aria-label="Select state or union territory"
          >
            {REGIONAL_DATA.states.map(s => (
              <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
            ))}
          </select>

          {/* Olive Gradient Legend */}
          <div className="flex items-center space-x-1.5 text-xs font-mono text-muted-grey">
            <span className="text-[10px]">Min</span>
            <div className="flex items-center h-3 rounded overflow-hidden border border-soft-olive">
              <span className="w-4 h-full bg-[#CBD3BD]" title="Lower" />
              <span className="w-4 h-full bg-[#9EAE82]" title="Moderate" />
              <span className="w-4 h-full bg-[#7D8D5C]" title="High" />
              <span className="w-4 h-full bg-[#687747]" title="Higher" />
              <span className="w-4 h-full bg-[#546237]" title="Peak" />
            </div>
            <span className="text-[10px]">Max</span>
          </div>
        </div>
      </div>

      {/* SVG Canvas with Authentic Boundaries */}
      <div className="relative w-full max-w-[560px] aspect-[600/680] flex items-center justify-center py-2">
        <svg
          viewBox="0 0 600 680"
          className="w-full h-full drop-shadow-sm transition-all"
          style={{ overflow: 'visible' }}
        >
          {/* Authentic Indian State Polygons */}
          {INDIA_SVG_STATES.map((st) => {
            const isSelected = selectedStateId === st.id;
            const isHovered = hoveredStateId === st.id;
            const fillColor = getFillColor(st.id, isSelected, isHovered);

            // Hide tiny island labels if centroid would clutter
            const showLabel = !['an', 'ld', 'dd', 'dn', 'ch', 'py'].includes(st.id);

            return (
              <g
                key={st.id}
                className="cursor-pointer group"
                onClick={() => onSelectState && onSelectState(st.id)}
                onMouseEnter={() => setHoveredStateId(st.id)}
                onMouseLeave={() => setHoveredStateId(null)}
              >
                {/* State Vector Boundary Path */}
                <path
                  d={st.path}
                  fill={fillColor}
                  stroke={isSelected ? '#C5A059' : themeColors.mapStroke}
                  strokeWidth={isSelected ? '2.5' : '0.9'}
                  strokeLinejoin="round"
                  className="transition-all duration-150"
                  style={{
                    filter: isSelected ? 'drop-shadow(0 4px 10px rgba(63, 74, 48, 0.45))' : undefined,
                  }}
                />

                {/* State Code Label */}
                {showLabel && st.centroid && (
                  <text
                    x={st.centroid[0]}
                    y={st.centroid[1]}
                    fill={isSelected ? themeColors.mapLabelSelected : themeColors.mapLabelDefault}
                    fontSize={isSelected ? '10' : '8.5'}
                    fontWeight={isSelected ? '800' : '600'}
                    fontFamily="'JetBrains Mono', monospace"
                    textAnchor="middle"
                    dominantBaseline="central"
                    pointerEvents="none"
                    className="select-none transition-all"
                    style={{
                      textShadow: isSelected
                        ? '0 1px 2px rgba(0,0,0,0.7)'
                        : (themeColors.isDark ? '0 1px 2px rgba(0,0,0,0.9)' : '0 1px 2px rgba(255,255,255,0.9), 0 0 2px rgba(255,255,255,0.9)')
                    }}
                  >
                    {st.code}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Floating Tooltip upon State Hover */}
        {hoveredObj && (
          <div className="absolute top-2 right-2 bg-white/95 backdrop-blur-md border border-soft-olive text-charcoal px-3.5 py-2.5 rounded-xl shadow-lg text-xs max-w-[210px] pointer-events-none animate-fadeIn z-20">
            <div className="font-bold text-deep-olive font-serif text-sm">
              {hoveredObj.name}
            </div>
            {hoveredObj.capital && (
              <div className="text-[10px] text-muted-grey font-sans mb-1">
                Capital: {hoveredObj.capital}
              </div>
            )}
            <div className="mt-1 pt-1 border-t border-soft-olive flex items-center justify-between text-[11px] font-mono">
              <span className="text-muted-grey">Metric Value:</span>
              <span className="text-olive-700 font-bold">{hoveredObj.display}</span>
            </div>
            {hoveredObj.gsdp && (
              <div className="flex items-center justify-between text-[10px] font-mono text-muted-grey mt-0.5">
                <span>GSDP:</span>
                <span className="font-semibold text-charcoal">{hoveredObj.gsdp}</span>
              </div>
            )}
            <div className="text-[9px] text-olive-600 mt-1 italic font-sans text-right">
              Click to inspect state dossier →
            </div>
          </div>
        )}
      </div>

      {/* Map Footer helper */}
      <div className="w-full flex items-center justify-between text-[11px] font-mono text-muted-grey pt-3 border-t border-soft-olive mt-2">
        <span>Official Survey of India boundaries (37 States & UTs)</span>
        <span className="hidden sm:inline bg-pale-olive text-olive-800 px-2 py-0.5 rounded border border-soft-olive">
          Active: {selectedStateId.toUpperCase()}
        </span>
      </div>
    </div>
  );
}
