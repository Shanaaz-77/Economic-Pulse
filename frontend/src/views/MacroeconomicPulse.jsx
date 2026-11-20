import React, { useState } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, LineChart, Line, XAxis, YAxis, Tooltip,
  CartesianGrid, Legend, ReferenceLine
} from 'recharts';
import {
  Activity, TrendingUp, TrendingDown, Minus, Info, ArrowRight, ShieldCheck,
  Calendar, Layers, Filter, Compass, ChevronDown, ChevronUp, BarChart3,
  ExternalLink, Sparkles, AlertCircle
} from 'lucide-react';
import { MACRO_PULSE_INDICATORS, MACRO_TREND_DATA } from '../data/macroPulseData';
import Sparkline from '../components/Sparkline';
import useThemeColors from '../hooks/useThemeColors';

const TIME_RANGES = ['1M', '3M', '6M', '1Y', '5Y', 'MAX'];

// Custom Tooltip for White + Olive Green Theme
const CustomMacroTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-soft-olive rounded-xl p-3.5 text-xs shadow-lg min-w-[200px]">
      <div className="text-[11px] font-mono text-muted-grey mb-2 border-b border-soft-olive pb-1.5 flex items-center justify-between">
        <span className="font-semibold text-deep-olive">{label}</span>
        <span className="text-[9px] text-olive-700 bg-pale-olive px-1.5 py-0.5 rounded font-mono">Observation</span>
      </div>
      <div className="space-y-1.5 font-mono">
        {payload.map((entry, i) => (
          <div key={i} className="flex items-center justify-between space-x-3">
            <span style={{ color: entry.color }} className="font-medium text-[11px] truncate max-w-[150px]">
              {entry.name}:
            </span>
            <span className="font-bold text-charcoal">
              {typeof entry.value === 'number' ? entry.value.toFixed(1) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default function MacroeconomicPulse({ setCurrentTab, evidenceMode }) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [activeTrendMetric, setActiveTrendMetric] = useState('gdp');
  const [timeRange, setTimeRange] = useState('5Y');
  const [expandedCardId, setExpandedCardId] = useState('gdp');

  const categories = [
    { id: 'all', label: 'All Indicators' },
    { id: 'Output & Real Growth', label: 'Output & Growth' },
    { id: 'Prices & Purchasing Power', label: 'Prices & Inflation' },
    { id: 'Labour Market', label: 'Labour Market' },
    { id: 'Manufacturing & Industrial Output', label: 'Industrial Output' },
    { id: 'External Sector & Trade', label: 'Trade & External' },
    { id: 'Public Finance', label: 'Public Finance' },
    { id: 'Regional Economy', label: 'Regional Dynamics' }
  ];

  const filteredIndicators = selectedCategory === 'all'
    ? MACRO_PULSE_INDICATORS
    : MACRO_PULSE_INDICATORS.filter(ind => ind.category === selectedCategory);

  const activeTrendDataset = MACRO_TREND_DATA[activeTrendMetric]?.[timeRange] || MACRO_TREND_DATA.gdp['5Y'];

  return (
    <div className="space-y-8">
      {/* ── TOP EDITORIAL HEADER (WHITE + OLIVE) ── */}
      <div className="card-premium p-6 sm:p-8 bg-white border border-soft-olive relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-pale-olive rounded-full blur-3xl pointer-events-none opacity-60" />

        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <span className="section-label text-olive-700 bg-pale-olive px-2.5 py-0.5 rounded-full border border-soft-olive">
                REAL ECONOMY INTELLIGENCE
              </span>
              <span className="flex items-center space-x-1.5 text-xs text-muted-grey font-mono">
                <span className="live-pulse" />
                <span>Q2 2026 BENCHMARK</span>
              </span>
            </div>

            <button
              onClick={() => setCurrentTab('market_pulse')}
              className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-pale-olive hover:bg-light-olive text-deep-olive transition border border-soft-olive"
            >
              <span>Switch to Market Pulse</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div>
            <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-tight text-deep-olive">
              Macroeconomic Pulse
            </h1>
            <p className="text-muted-grey text-sm sm:text-base max-w-3xl leading-relaxed mt-1.5 font-sans">
              A comprehensive, non-partisan view of India's real economy. Tracking output, price stability,
              employment quality, industrial capacity, and external trade balances without simplistic labels.
            </p>
          </div>

          <div className="pt-3 border-t border-soft-olive flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-muted-grey">
            <div className="flex items-center space-x-4">
              <span><strong>Primary Source:</strong> MoSPI / NSO / RBI / DGCI&S</span>
              <span><strong>Frequency:</strong> Monthly & Quarterly</span>
            </div>
            <div className="text-deep-olive font-medium">
              ⚡ Principle: Don't just show the number. Show the story behind the number.
            </div>
          </div>
        </div>
      </div>

      {/* ── FILTER & SUMMARY BAR ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-soft-olive shadow-2xs">
        <div className="flex items-center space-x-1.5 overflow-x-auto custom-scrollbar pb-1 sm:pb-0">
          <Filter className="w-4 h-4 text-muted-grey shrink-0 mr-1" />
          <span className="text-xs font-mono font-bold text-muted-grey uppercase shrink-0 mr-1">Filter:</span>
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition ${
                selectedCategory === cat.id
                  ? 'bg-olive-900 text-white shadow-xs font-semibold'
                  : 'text-charcoal hover:bg-pale-olive border border-transparent hover:border-soft-olive'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-muted-grey font-mono text-right shrink-0">
          Showing <strong>{filteredIndicators.length}</strong> dynamic macro series
        </div>
      </div>

      {/* ── DYNAMIC INDICATOR CARDS GRID ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredIndicators.map((ind) => {
          const isExpanded = expandedCardId === ind.id;
          const isUp = ind.direction === 'up';
          const isDown = ind.direction === 'down';

          return (
            <div
              key={ind.id}
              className={`bg-white rounded-2xl border transition-all duration-300 flex flex-col justify-between ${
                isExpanded
                  ? 'border-olive-600 shadow-md ring-1 ring-olive-600/20'
                  : 'border-soft-olive hover:border-olive-400 hover:shadow-xs'
              }`}
            >
              {/* Card Header */}
              <div className="p-5">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div>
                    <span className="section-label text-olive-700 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
                      {ind.category}
                    </span>
                    <h3 className="text-lg font-serif font-bold text-deep-olive mt-1.5">
                      {ind.name}
                    </h3>
                  </div>

                  <div className="text-right">
                    <span className="text-2xl font-bold font-mono tracking-tight text-deep-olive">
                      {ind.current}
                    </span>
                    <div className="flex items-center justify-end space-x-1 text-xs font-mono mt-0.5">
                      {isUp && <TrendingUp className="w-3.5 h-3.5 text-olive-700" />}
                      {isDown && <TrendingDown className="w-3.5 h-3.5 text-accent-blue" />}
                      {ind.direction === 'flat' && <Minus className="w-3.5 h-3.5 text-muted-grey" />}
                      <span className={isUp ? 'text-olive-700 font-semibold' : isDown ? 'text-accent-blue font-semibold' : 'text-muted-grey'}>
                        {ind.change}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sparkline & Prev Value */}
                <div className="my-3 py-2 px-3 bg-pale-olive/60 rounded-xl border border-soft-olive flex items-center justify-between">
                  <div className="text-[11px] font-mono text-muted-grey">
                    <div>Prev: <strong className="text-charcoal">{ind.previous}</strong></div>
                    <div className="text-[10px] text-muted-grey">Trend: {ind.trend}</div>
                  </div>
                  <div className="w-28 h-8 shrink-0 min-w-0 overflow-hidden">
                    <Sparkline
                      data={ind.sparkline}
                      color="#687747"
                      height={32}
                    />
                  </div>
                </div>

                {/* Short Narrative */}
                <p className="text-xs text-charcoal/85 leading-relaxed line-clamp-2 font-sans">
                  {ind.shortDesc}
                </p>

                {/* Expandable Section */}
                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-soft-olive space-y-3 page-enter">
                    {/* The Story Behind the Number */}
                    <div className="p-3.5 bg-pale-olive rounded-xl border border-soft-olive">
                      <div className="flex items-center space-x-1.5 text-[11px] font-bold text-deep-olive mb-1 font-mono">
                        <Sparkles className="w-3.5 h-3.5 text-olive-600" />
                        <span>The Story Behind the Number</span>
                      </div>
                      <p className="text-xs text-charcoal leading-relaxed font-sans">
                        {ind.story}
                      </p>
                    </div>

                    {/* Breakdown Metrics */}
                    {ind.breakdown && (
                      <div className="space-y-1.5">
                        <div className="section-label text-muted-grey">
                          Component Breakdown
                        </div>
                        {ind.breakdown.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-lg bg-pale-olive/50 border border-soft-olive/60 font-mono">
                            <span className="text-muted-grey truncate mr-2">{item.label}</span>
                            <span className="font-bold text-charcoal">{item.value}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Metadata Table */}
                    <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-muted-grey bg-pale-olive/40 p-2.5 rounded-xl border border-soft-olive">
                      <div>
                        <span className="text-muted-grey block">Data Period:</span>
                        <strong className="text-charcoal">{ind.dataPeriod}</strong>
                      </div>
                      <div>
                        <span className="text-muted-grey block">Frequency:</span>
                        <strong className="text-charcoal">{ind.frequency}</strong>
                      </div>
                      <div className="col-span-2 pt-1 border-t border-soft-olive">
                        <span className="text-muted-grey block">Official Source:</span>
                        <strong className="text-charcoal truncate block">{ind.source}</strong>
                      </div>
                      <div className="col-span-2">
                        <span className="text-muted-grey block">Last Updated:</span>
                        <strong className="text-charcoal">{ind.lastUpdated}</strong>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Card Footer Actions */}
              <div className="px-5 py-3 bg-pale-olive/40 border-t border-soft-olive rounded-b-2xl flex items-center justify-between">
                <button
                  onClick={() => setExpandedCardId(isExpanded ? null : ind.id)}
                  className="text-xs font-semibold text-charcoal hover:text-deep-olive flex items-center space-x-1 transition"
                >
                  <span>{isExpanded ? 'Hide Details' : 'Explore Story & Metadata'}</span>
                  {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>

                <button
                  onClick={() => {
                    setActiveTrendMetric(ind.id === 'cpi' ? 'inflation' : ind.id === 'employment' ? 'employment' : ind.id === 'exports' || ind.id === 'trade_balance' ? 'trade' : 'gdp');
                    const el = document.getElementById('macro-trend-section');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="text-xs font-mono text-olive-800 hover:text-olive-950 font-semibold flex items-center space-x-1"
                >
                  <span>View Chart</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── SECTION 3: MACROECONOMIC TREND ANALYSIS (INTERACTIVE CHARTS) ── */}
      <div id="macro-trend-section" className="card-premium p-6 sm:p-7 space-y-6 bg-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
          <div>
            <div className="flex items-center space-x-2 section-label text-olive-700">
              <BarChart3 className="w-4 h-4 text-olive-600" />
              <span>MACROECONOMIC TREND ANALYSIS</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-deep-olive mt-1">
              Historical Movement & Structural Trends
            </h2>
            <p className="text-xs text-muted-grey mt-0.5">
              Inspect historical cadence across GDP growth, inflation components, employment shifts, and trade flows.
            </p>
          </div>

          {/* Time Range Selector */}
          <div className="flex items-center space-x-1 bg-pale-olive p-1 rounded-xl border border-soft-olive self-start md:self-auto">
            {TIME_RANGES.map(range => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition ${
                  timeRange === range
                    ? 'bg-olive-900 text-white shadow-xs'
                    : 'text-muted-grey hover:text-charcoal hover:bg-light-olive'
                }`}
              >
                {range}
              </button>
            ))}
          </div>
        </div>

        {/* Metric Selector Tabs */}
        <div className="flex flex-wrap gap-2.5">
          {[
            { id: 'gdp', label: 'Real GDP & GVA Growth', desc: 'Output & Sectoral Value Added' },
            { id: 'inflation', label: 'CPI, Food & Core Inflation', desc: 'Headline vs Volatile vs Underlying Basket' },
            { id: 'employment', label: 'Unemployment, Wages & LFPR', desc: 'Labour Market & Real Wage Purchasing Power' },
            { id: 'trade', label: 'Exports, Imports & Trade Deficit', desc: 'Merchandise & Invisible Services External Flows' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTrendMetric(tab.id)}
              className={`flex-1 min-w-[210px] p-3.5 rounded-xl border text-left transition ${
                activeTrendMetric === tab.id
                  ? 'bg-pale-olive border-olive-600 ring-1 ring-olive-600/20 text-charcoal shadow-2xs'
                  : 'bg-warm-white border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
              }`}
            >
              <div className="text-xs font-bold text-deep-olive">{tab.label}</div>
              <div className="text-[11px] text-muted-grey font-mono mt-0.5">{tab.desc}</div>
            </button>
          ))}
        </div>

        {/* Interactive Chart Container */}
        <div className="h-80 w-full min-w-0 overflow-hidden relative pt-2">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            {activeTrendMetric === 'gdp' ? (
              <AreaChart data={activeTrendDataset} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                <defs>
                  <linearGradient id="macroGdpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#687747" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#687747" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="macroGvaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4A6B82" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#4A6B82" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1E5D8" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="#74786E" />
                <YAxis width={45} unit="%" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="#74786E" domain={['auto', 'auto']} />
                <Tooltip content={<CustomMacroTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', paddingTop: '10px' }} />
                <Area type="monotone" dataKey="gdp" name="Real GDP Growth (% YoY)" stroke="#687747" strokeWidth={2.5} fillOpacity={1} fill="url(#macroGdpGrad)" />
                <Area type="monotone" dataKey="gva" name="Gross Value Added (GVA % YoY)" stroke="#4A6B82" strokeWidth={2} fillOpacity={1} fill="url(#macroGvaGrad)" />
                {activeTrendDataset[0]?.services && (
                  <Line type="monotone" dataKey="services" name="Services Growth" stroke="#7D8D5C" strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
                )}
                {activeTrendDataset[0]?.industry && (
                  <Line type="monotone" dataKey="industry" name="Industry Growth" stroke="#C87D32" strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
                )}
              </AreaChart>
            ) : activeTrendMetric === 'inflation' ? (
              <LineChart data={activeTrendDataset} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1E5D8" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="#74786E" />
                <YAxis width={45} unit="%" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="#74786E" domain={[0, 10]} />
                <Tooltip content={<CustomMacroTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', paddingTop: '10px' }} />
                <ReferenceLine y={4} stroke="#687747" strokeDasharray="3 3" label={{ value: 'RBI Target 4.0%', fill: '#414B32', fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                <ReferenceLine y={6} stroke="#C87D32" strokeDasharray="3 3" label={{ value: 'Upper Tolerance 6.0%', fill: '#C87D32', fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                <Line type="monotone" dataKey="cpi" name="CPI Headline (% YoY)" stroke="#687747" strokeWidth={3} dot={{ r: 3 }} activeDot={{ r: 6 }} />
                <Line type="monotone" dataKey="food" name="Food CPI (CFPI)" stroke="#C87D32" strokeWidth={2} strokeDasharray="5 5" />
                <Line type="monotone" dataKey="core" name="Core CPI (Ex-Food & Fuel)" stroke="#4A6B82" strokeWidth={2} strokeDasharray="3 3" />
              </LineChart>
            ) : activeTrendMetric === 'employment' ? (
              <LineChart data={activeTrendDataset} margin={{ top: 10, right: 35, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1E5D8" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="#74786E" />
                <YAxis yAxisId="left" width={42} unit="%" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="#74786E" domain={[0, 12]} />
                <YAxis yAxisId="right" width={42} orientation="right" unit="%" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="#687747" domain={[-3, 5]} />
                <Tooltip content={<CustomMacroTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', paddingTop: '10px' }} />
                <Line yAxisId="left" type="monotone" dataKey="unemployment" name="Unemployment Rate (%)" stroke="#934844" strokeWidth={2.5} />
                <Line yAxisId="right" type="monotone" dataKey="wages" name="Real Wage Growth (% YoY)" stroke="#687747" strokeWidth={2.5} />
                {activeTrendDataset[0]?.lfpr && (
                  <Line yAxisId="left" type="monotone" dataKey="lfpr" name="LFPR (% Working Age)" stroke="#4A6B82" strokeWidth={1.5} strokeDasharray="4 4" />
                )}
              </LineChart>
            ) : (
              <AreaChart data={activeTrendDataset} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                <defs>
                  <linearGradient id="macroExpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#687747" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#687747" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="macroImpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C87D32" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#C87D32" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1E5D8" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="#74786E" />
                <YAxis width={50} unit=" $B" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="#74786E" domain={['auto', 'auto']} />
                <Tooltip content={<CustomMacroTooltip />} />
                <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', paddingTop: '10px' }} />
                <Area type="monotone" dataKey="exports" name="Exports ($ Billion)" stroke="#687747" strokeWidth={2.5} fillOpacity={1} fill="url(#macroExpGrad)" />
                <Area type="monotone" dataKey="imports" name="Imports ($ Billion)" stroke="#C87D32" strokeWidth={2.5} fillOpacity={1} fill="url(#macroImpGrad)" />
                <Line type="monotone" dataKey="balance" name="Trade Balance ($ Billion)" stroke="#4A6B82" strokeWidth={2} strokeDasharray="3 3" />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Narrative Box below Chart */}
        <div className="p-4 bg-pale-olive/60 rounded-xl border border-soft-olive flex items-start space-x-3 text-xs text-charcoal">
          <Info className="w-4 h-4 text-olive-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <strong className="text-deep-olive font-semibold font-serif">Analytical Context ({timeRange} Window):</strong>
            <p className="text-muted-grey leading-relaxed font-sans">
              {activeTrendMetric === 'gdp' && "India's real GDP has maintained a 7.2%–8.7% trajectory post-2021, supported by public infrastructure investment outlays and digital services exports, while agricultural GVA exhibits seasonal harvest variation."}
              {activeTrendMetric === 'inflation' && "Headline CPI inflation has steadily decelerated from 2022 peaks (>7.0%) toward 3.8% in 2026. Notice how Food Inflation (CFPI) drives almost 70% of total headline volatility, while Core CPI has remained consistently anchored between 3.3% and 5.0%."}
              {activeTrendMetric === 'employment' && "Unemployment has moderated towards 5.3% as economic activity expanded. Real wage growth rebounded into positive territory (+2.4%) as inflation cooled down, illustrating how price stability directly protects wage-earner purchasing power."}
              {activeTrendMetric === 'trade' && "Merchandise imports exceed merchandise exports, but India's invisibles services surplus (+$12B/mo) cushions the trade deficit, maintaining the current account deficit within a safe threshold (<1.2% of GDP)."}
            </p>
          </div>
        </div>
      </div>

      {/* ── BRIDGE TO RELATIONSHIP EXPLORER ── */}
      <div className="card-premium p-6 sm:p-7 bg-pale-olive border border-soft-olive flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="section-label text-olive-700">
            NEXT ANALYTICAL STEP
          </span>
          <h3 className="text-lg font-serif font-bold mt-1 text-deep-olive">
            “What is Moving Together with the Real Economy?”
          </h3>
          <p className="text-xs text-muted-grey mt-0.5 max-w-xl font-sans">
            Examine how these real indicators correlate and interact with interest rates, currency valuation, and financial markets.
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          <button
            onClick={() => setCurrentTab('explorer')}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-olive-900 hover:bg-olive-800 text-white transition flex items-center space-x-2 shadow-xs"
          >
            <span>Open Relationship Explorer</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentTab('market_pulse')}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-white hover:bg-light-olive text-deep-olive transition border border-soft-olive shadow-2xs"
          >
            <span>Explore Market Pulse</span>
          </button>
        </div>
      </div>
    </div>
  );
}
