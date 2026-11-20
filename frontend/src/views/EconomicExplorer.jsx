import React, { useState } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip,
  CartesianGrid, Legend, ReferenceLine
} from 'recharts';
import {
  BarChart3, Info, BookOpen, ArrowRight, TrendingUp, TrendingDown,
  Zap, AlertCircle, ShieldAlert, Sparkles, Sliders, CheckCircle2, GitCompare
} from 'lucide-react';
import { TIME_SERIES_DATA } from '../data/macroData';
import useThemeColors from '../hooks/useThemeColors';

const METRIC_OPTIONS = [
  { id: 'gdp', name: 'Real GDP Growth', unit: '% YoY', color: '#687747', category: 'Output (Macro)' },
  { id: 'cpi', name: 'CPI Inflation Rate', unit: '% YoY', color: '#C87D32', category: 'Prices (Macro)' },
  { id: 'repoRate', name: 'Policy Repo Rate', unit: '%', color: '#414B32', category: 'Monetary' },
  { id: 'wacr', name: 'Interbank Call Rate (WACR)', unit: '%', color: '#537A6A', category: 'Monetary' },
  { id: 'bondYield', name: '10Y G-Sec Sovereign Yield', unit: '%', color: '#7D8D5C', category: 'Financial' },
  { id: 'usdinr', name: 'USD / INR Spot Rate', unit: '₹ / $', color: '#385A6E', category: 'Currency' },
  { id: 'nifty', name: 'NIFTY 50 Stock Benchmark', unit: 'Index Pts', color: '#3F4A30', category: 'Market' },
  { id: 'unemployment', name: 'Unemployment Rate', unit: '%', color: '#934844', category: 'Labour' },
  { id: 'realWages', name: 'Real Wage Growth', unit: '% YoY', color: '#4A6B82', category: 'Household' },
  { id: 'exports', name: 'Exports Index', unit: 'Base 100', color: '#687747', category: 'External' },
  { id: 'imports', name: 'Imports Index', unit: 'Base 100', color: '#74786E', category: 'External' },
  { id: 'capEx', name: 'Public CapEx Growth', unit: '% YoY', color: '#414B32', category: 'Fiscal' },
  { id: 'fiscalDeficit', name: 'Fiscal Deficit', unit: '% GDP', color: '#934844', category: 'Fiscal' },
];

const PRESET_RELATIONSHIPS = [
  {
    id: 'gdp-cpi',
    name: 'GDP + Inflation',
    m1: 'gdp',
    m2: 'cpi',
    tag: 'Output vs Price Pressure',
    observation: 'These indicators moved together during rapid post-pandemic recovery, followed by growth-disinflation decoupling in 2024-2026.',
    association: 'Moderate Historical Association (r = +0.42 during shock phases)',
    simultaneousPeriods: [
      { period: '2021-2022', desc: 'Synchronized acceleration: GDP rebounded to 8.4% while CPI accelerated to 7.1% on global commodity shocks.' },
      { period: '2024-2026', desc: 'Growth sustained above 7.3% while CPI moderated toward 3.8% due to logistics improvements and grain buffer stocks.' }
    ],
    plainLanguage: 'Historical data shows an association between aggregate demand expansion and price pressure when factories approach maximum capacity. However, supply-side logistics and agriculture can decouple this relationship without proving one directly caused the other.'
  },
  {
    id: 'cpi-repoRate',
    name: 'Inflation + Repo Rate',
    m1: 'cpi',
    m2: 'repoRate',
    tag: 'Price Stability & Policy Stance',
    observation: 'The repo rate moved with CPI inflation with a characteristic 1 to 2 quarter reaction offset.',
    association: 'Strong Association (r = +0.78)',
    simultaneousPeriods: [
      { period: '2022 Q2 – 2023 Q1', desc: 'Simultaneous upward movement: Repo rate was raised from 4.0% to 6.50% as inflation exceeded 6.0%.' },
      { period: '2025 Q1 – 2026 Q2', desc: 'Simultaneous downward moderation: Calibrated rate cuts to 5.75% as CPI securely settled below 4.0%.' }
    ],
    plainLanguage: 'Historical data indicates that the central bank adjusts policy repo rates in response to sustained inflation movements to anchor medium-term price expectations.'
  },
  {
    id: 'usdinr-cpi',
    name: 'USD/INR + Inflation',
    m1: 'usdinr',
    m2: 'cpi',
    tag: 'Imported Price Pass-Through',
    observation: 'Rupee depreciation periods coincided with elevated landed import bills for crude oil and fertilizers.',
    association: 'Moderate Positive Association during Dollar Surges (r = +0.51)',
    simultaneousPeriods: [
      { period: '2022 H2', desc: 'USD/INR moved from ₹78 to ₹82.8 alongside headline CPI reaching 6.8%.' },
      { period: '2024-2026', desc: 'Controlled rupee adjustment (₹83 to ₹84.15) with low volatility allowed domestic CPI to cool.' }
    ],
    plainLanguage: 'When the rupee weakens against the dollar, procurement costs for essential imported inputs rise, contributing to domestic wholesale and consumer price pressure.'
  },
  {
    id: 'gdp-unemployment',
    name: 'GDP + Employment',
    m1: 'gdp',
    m2: 'unemployment',
    tag: 'Okun-Style Activity & Slack',
    observation: 'Sustained GDP growth above 7.0% has coincided with gradual declines in headline unemployment from 7.9% to 5.3%.',
    association: 'Inverse Association (r = -0.74)',
    simultaneousPeriods: [
      { period: '2021 – 2023', desc: 'Unemployment dropped from 7.9% to 6.1% as industrial activity and construction resumed.' },
      { period: '2024 – 2026', desc: 'Unemployment stabilized near 5.3%–5.5% alongside high-tech services export absorption.' }
    ],
    plainLanguage: 'Higher aggregate production expands enterprise labour demand across formal and semi-formal sectors, absorbing active jobseekers over time.'
  },
  {
    id: 'exports-usdinr',
    name: 'Exports + USD/INR',
    m1: 'exports',
    m2: 'usdinr',
    tag: 'Exchange Rate & External Trade',
    observation: 'Export volume index expanded from 85.4 to 126.2 alongside gradual rupee adjustment from ₹74 to ₹84.',
    association: 'Positive Co-movement (r = +0.86)',
    simultaneousPeriods: [
      { period: '2021 – 2024', desc: 'Steady export invoicing growth in IT, engineering, and chemicals during rupee consolidation.' },
      { period: '2025 – 2026', desc: 'High-value services and electronics manufacturing export scaling.' }
    ],
    plainLanguage: 'A competitive, orderly exchange rate supports rupee revenue realizations for exporters; however, global customer demand remains the primary driver of export volumes.'
  },
  {
    id: 'nifty-cpi',
    name: 'NIFTY 50 + Inflation',
    m1: 'nifty',
    m2: 'cpi',
    tag: 'Financial Markets vs Input Costs',
    observation: 'Equity markets experienced compression during peak 2022 inflation, followed by strong multi-year compounding as inflation moderated.',
    association: 'Cyclical Decoupling / Negative during Extreme Spikes',
    simultaneousPeriods: [
      { period: '2022 Q2', desc: 'NIFTY corrected to 15,780 as CPI spiked to 7.1% and global central banks tightened.' },
      { period: '2024 – 2026', desc: 'NIFTY advanced from 22,000 to 25,400+ as CPI anchored under 4.0%, expanding corporate margins.' }
    ],
    plainLanguage: 'High unexpected inflation creates uncertainty over interest rates and input costs, dampening equity valuations. Moderate, predictable inflation creates a stable operating environment for corporate earnings.'
  },
  {
    id: 'wacr-bondYield',
    name: 'WACR + 10Y Bond Yield',
    m1: 'wacr',
    m2: 'bondYield',
    tag: 'Money Market & Sovereign Curve',
    observation: 'Interbank overnight call rates and 10Y sovereign yields anchored together across monetary policy cycles.',
    association: 'High Yield Curve Transmission (r = +0.82)',
    simultaneousPeriods: [
      { period: '2022 – 2023', desc: 'WACR rose from 3.4% to 6.6%; 10Y G-Sec yield rose from 6.0% to 7.4%.' },
      { period: '2025 – 2026', desc: 'WACR eased to 5.68%; 10Y G-Sec yield stabilized around 6.78%.' }
    ],
    plainLanguage: 'Changes in short-term overnight money market rates transmit across the sovereign yield curve, modulating long-term borrowing costs for government and corporate issuers.'
  }
];

const TRANSMISSION_MODELS = [
  {
    id: 'inflation_flow',
    title: 'Transmission 1: Inflation Shock → Rates → Markets → Sectors',
    trigger: 'CPI Inflation Accelerates (↑)',
    nodes: [
      { id: 'n1', title: '1. Food / Commodity Shock Hits CPI', desc: 'Headline inflation moves above the 4% target corridor.' },
      { id: 'n2', title: '2. Interest-Rate Expectations Shift', desc: 'Bond markets price in an RBI rate tightening pause or hike.' },
      { id: 'n3', title: '3. Financial Conditions Tighten', desc: 'Interbank WACR rises; bank borrowing and mortgage rates climb.' },
      { id: 'n4', title: '4. Sectoral Equity Differentiation', desc: 'Rate-sensitives (Real Estate, Auto, NBFCs) soften; Cash-rich Defensives (IT, Pharma) outperform.' },
      { id: 'n5', title: '5. Real Economy Demand Adjusts', desc: 'Discretionary household demand cools, restoring price balance over 4-6 quarters.' }
    ]
  },
  {
    id: 'currency_flow',
    title: 'Transmission 2: Rupee Depreciation → Import Costs → Sector Divergence',
    trigger: 'Rupee Weakens Against USD (₹84 → ₹90)',
    nodes: [
      { id: 'n1', title: '1. Exchange Rate Shifts', desc: 'External dollar strength or trade account pressure weakens USD/INR spot.' },
      { id: 'n2', title: '2. Landed Import Costs Surge', desc: 'Crude oil, semiconductor components, and industrial machinery become costlier.' },
      { id: 'n3', title: '3. Inflationary Pass-Through', desc: 'Higher transport freight and raw material bills pass into wholesale WPI and CPI.' },
      { id: 'n4', title: '4. Sectoral Winners & Losers', desc: 'Exporters (IT, Pharma) gain on dollar billings; Importers (Aviation, OMCs) face margin squeeze.' },
      { id: 'n5', title: '5. Central Bank Buffer Deployment', desc: 'RBI deploys foreign exchange reserves to anchor speculative volatility.' }
    ]
  },
  {
    id: 'gdp_flow',
    title: 'Transmission 3: GDP Acceleration → Earnings → Market Re-Rating',
    trigger: 'Real GDP Growth Accelerates (+7.4% → +8.0%)',
    nodes: [
      { id: 'n1', title: '1. Real Economic Output Expands', desc: 'High public capex and service exports stimulate aggregate demand.' },
      { id: 'n2', title: '2. High Capacity Utilization', desc: 'Factory operating rates exceed 76%, triggering private corporate investments.' },
      { id: 'n3', title: '3. Corporate Earnings PAT Growth', desc: 'Operating leverage boosts net corporate profit margins across cyclicals.' },
      { id: 'n4', title: '4. Stock Market Capital Formation', desc: 'Equity indices re-rate higher; primary IPO and debt capital markets expand.' },
      { id: 'n5', title: '5. Virtuous Job & Tax Cycle', desc: 'Corporate tax collections surge, expanding public fiscal infrastructure room.' }
    ]
  }
];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-soft-olive rounded-xl p-3.5 text-xs shadow-lg min-w-[190px]">
      <div className="text-[11px] font-mono text-muted-grey mb-2 border-b border-soft-olive pb-1 flex items-center justify-between">
        <span className="font-semibold text-deep-olive">{label}</span>
        <span className="text-[9px] text-olive-700 bg-pale-olive px-1.5 py-0.5 rounded font-mono">Series</span>
      </div>
      <div className="space-y-1 font-mono">
        {payload.map((entry, i) => (
          <div key={i} className="flex items-center justify-between space-x-3">
            <span style={{ color: entry.color }} className="font-medium text-[11px] truncate max-w-[140px]">{entry.name}</span>
            <span className="font-bold text-charcoal">
              {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default function RelationshipExplorer({ setCurrentTab, evidenceMode }) {
  const [metric1, setMetric1] = useState('gdp');
  const [metric2, setMetric2] = useState('cpi');
  const [activeTransmissionIdx, setActiveTransmissionIdx] = useState(0);

  const metric1Obj = METRIC_OPTIONS.find(m => m.id === metric1) || METRIC_OPTIONS[0];
  const metric2Obj = METRIC_OPTIONS.find(m => m.id === metric2) || METRIC_OPTIONS[1];

  const activePreset = PRESET_RELATIONSHIPS.find(
    p => (p.m1 === metric1 && p.m2 === metric2) || (p.m1 === metric2 && p.m2 === metric1)
  ) || {
    name: `${metric1Obj.name} + ${metric2Obj.name}`,
    observation: 'These indicators show varying historical co-movement patterns over the quarterly timeline.',
    association: 'Dynamic Historical Association',
    simultaneousPeriods: [
      { period: '2021 – 2023', desc: 'Multi-quarter cyclical transition across policy, external, and real economy regimes.' },
      { period: '2024 – 2026', desc: 'Current macroeconomic stabilization and calibrated growth phase.' }
    ],
    plainLanguage: 'Historical data shows an association between these variables during specific macro phases. Remember: correlation between indicators does not prove causal direction.'
  };

  const activeTransmission = TRANSMISSION_MODELS[activeTransmissionIdx];
  const isRightAxisNeeded = metric1Obj.id === 'nifty' || metric2Obj.id === 'nifty' || metric1Obj.unit !== metric2Obj.unit;

  return (
    <div className="space-y-8">
      {/* ── TOP EDITORIAL HEADER (WHITE + OLIVE) ── */}
      <div className="card-premium p-6 sm:p-8 bg-white border border-soft-olive relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-pale-olive rounded-full blur-3xl pointer-events-none opacity-60" />

        <div className="relative z-10 space-y-4">
          <div className="flex items-center space-x-2">
            <span className="section-label text-olive-700 bg-pale-olive px-2.5 py-0.5 rounded-full border border-soft-olive">
              CROSS-INDICATOR ANALYTICAL ENGINE
            </span>
          </div>
          <div>
            <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-tight text-deep-olive">
              Relationship Explorer
            </h1>
            <p className="text-muted-grey text-sm sm:text-base max-w-3xl leading-relaxed mt-1.5 font-sans">
              Investigate how real economic variables, monetary policy, and financial market signals move together.
              Discover lead-lag associations, historical stress periods, and interactive transmission channels.
            </p>
          </div>

          {/* Scientific Methodology Principle */}
          <div className="p-3.5 rounded-xl bg-pale-olive border border-soft-olive text-charcoal text-xs flex items-start space-x-3">
            <Info className="w-4 h-4 text-olive-600 shrink-0 mt-0.5" />
            <div>
              <strong className="text-deep-olive font-mono">SCIENTIFIC METHODOLOGY PRINCIPLE:</strong> Correlation between two economic indicators does not automatically prove causation. Historical co-movement reflects multi-factor transmission channels rather than simple direct causes.
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 1: “WHAT IS MOVING TOGETHER?” ── */}
      <div className="card-premium p-6 sm:p-7 space-y-6 bg-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
          <div>
            <div className="flex items-center space-x-2 section-label text-olive-700">
              <GitCompare className="w-4 h-4 text-olive-600" />
              <span>WHAT IS MOVING TOGETHER?</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-deep-olive mt-1">
              Multi-Indicator Co-Movement Explorer
            </h2>
            <p className="text-xs text-muted-grey mt-0.5 font-sans">
              Select popular pairs or customize indicators to inspect simultaneous historical movements.
            </p>
          </div>
        </div>

        {/* Preset Selector Chips */}
        <div className="space-y-2">
          <div className="section-label text-muted-grey">
            Suggested Analysis Pairs
          </div>
          <div className="flex flex-wrap gap-2">
            {PRESET_RELATIONSHIPS.map(preset => {
              const isSelected = (metric1 === preset.m1 && metric2 === preset.m2) || (metric1 === preset.m2 && metric2 === preset.m1);
              return (
                <button
                  key={preset.id}
                  onClick={() => { setMetric1(preset.m1); setMetric2(preset.m2); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center space-x-2 ${
                    isSelected
                      ? 'bg-olive-900 text-white shadow-xs font-semibold'
                      : 'bg-pale-olive text-charcoal hover:bg-light-olive border border-soft-olive'
                  }`}
                >
                  <span>{preset.name}</span>
                  <span className="text-[10px] opacity-75 font-mono">({preset.tag})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom Dropdown Selectors */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* Metric 1 */}
          <div className="p-4 rounded-xl border border-soft-olive bg-pale-olive/40" style={{ borderLeft: `4px solid ${metric1Obj.color}` }}>
            <div className="section-label text-muted-grey mb-1">
              Primary Indicator (Left Axis)
            </div>
            <select
              value={metric1}
              onChange={e => setMetric1(e.target.value)}
              className="w-full text-sm font-bold text-deep-olive bg-transparent border-none outline-none cursor-pointer py-1 font-mono"
            >
              {METRIC_OPTIONS.map(m => (
                <option key={m.id} value={m.id}>[{m.category}] {m.name} ({m.unit})</option>
              ))}
            </select>
            <div className="mt-2 flex items-center space-x-2 text-xs font-mono text-muted-grey">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: metric1Obj.color }} />
              <span>Unit: <strong className="text-charcoal">{metric1Obj.unit}</strong></span>
              <span className="px-2 py-0.5 rounded bg-pale-olive text-olive-800 text-[10px] font-semibold border border-soft-olive">{metric1Obj.category}</span>
            </div>
          </div>

          {/* Metric 2 */}
          <div className="p-4 rounded-xl border border-soft-olive bg-pale-olive/40" style={{ borderLeft: `4px solid ${metric2Obj.color}` }}>
            <div className="section-label text-muted-grey mb-1">
              Secondary Indicator ({isRightAxisNeeded ? 'Right Axis' : 'Left Axis'})
            </div>
            <select
              value={metric2}
              onChange={e => setMetric2(e.target.value)}
              className="w-full text-sm font-bold text-deep-olive bg-transparent border-none outline-none cursor-pointer py-1 font-mono"
            >
              {METRIC_OPTIONS.map(m => (
                <option key={m.id} value={m.id}>[{m.category}] {m.name} ({m.unit})</option>
              ))}
            </select>
            <div className="mt-2 flex items-center space-x-2 text-xs font-mono text-muted-grey">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: metric2Obj.color }} />
              <span>Unit: <strong className="text-charcoal">{metric2Obj.unit}</strong></span>
              <span className="px-2 py-0.5 rounded bg-pale-olive text-olive-800 text-[10px] font-semibold border border-soft-olive">{metric2Obj.category}</span>
            </div>
          </div>
        </div>

        {/* Dual Axis Time Series Chart */}
        <div className="h-80 w-full min-w-0 overflow-hidden relative pt-4">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart data={TIME_SERIES_DATA} margin={{ top: 10, right: isRightAxisNeeded ? 40 : 15, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E1E5D8" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} stroke="#74786E" />
              
              <YAxis
                yAxisId="left"
                width={45}
                tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                stroke={metric1Obj.color}
                domain={['auto', 'auto']}
              />
              
              {isRightAxisNeeded && (
                <YAxis
                  yAxisId="right"
                  width={45}
                  orientation="right"
                  tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  stroke={metric2Obj.color}
                  domain={['auto', 'auto']}
                />
              )}

              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', paddingTop: '10px' }} />

              <Line
                yAxisId="left"
                type="monotone"
                dataKey={metric1}
                name={`${metric1Obj.name} (${metric1Obj.unit})`}
                stroke={metric1Obj.color}
                strokeWidth={2.5}
                dot={{ r: 3 }}
                activeDot={{ r: 6 }}
              />

              <Line
                yAxisId={isRightAxisNeeded ? 'right' : 'left'}
                type="monotone"
                dataKey={metric2}
                name={`${metric2Obj.name} (${metric2Obj.unit})`}
                stroke={metric2Obj.color}
                strokeWidth={2.5}
                strokeDasharray={metric1Obj.unit === metric2Obj.unit ? '5 5' : undefined}
                dot={{ r: 3 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Interpretation & Evidence Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-soft-olive">
          {/* Observation & Non-Causal Interpretation */}
          <div className="p-5 bg-pale-olive/50 rounded-xl border border-soft-olive space-y-3">
            <div className="flex items-center space-x-2 section-label text-olive-700">
              <Sparkles className="w-4 h-4 text-olive-600" />
              <span>Plain-Language Interpretation</span>
            </div>
            <div className="text-sm font-bold font-serif text-deep-olive">
              “{activePreset.observation}”
            </div>
            <p className="text-xs text-charcoal/85 leading-relaxed font-sans">
              {activePreset.plainLanguage}
            </p>
            <div className="p-2.5 rounded-lg bg-white border border-soft-olive text-[11px] font-mono text-olive-800 font-semibold">
              📊 Statistical Association: {activePreset.association}
            </div>
          </div>

          {/* Major Periods of Simultaneous Movement */}
          <div className="p-5 bg-pale-olive/50 rounded-xl border border-soft-olive space-y-3">
            <div className="section-label text-muted-grey">
              Major Periods of Simultaneous Movement
            </div>
            <div className="space-y-2">
              {activePreset.simultaneousPeriods.map((period, idx) => (
                <div key={idx} className="p-3 bg-white rounded-lg border border-soft-olive text-xs">
                  <span className="font-bold text-deep-olive font-mono">{period.period}: </span>
                  <span className="text-charcoal/85 leading-relaxed font-sans">{period.desc}</span>
                </div>
              ))}
            </div>
            <div className="text-[10px] font-mono text-muted-grey italic">
              * Note: Periods identified via rolling historical correlation and regime shift analysis.
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 2: “MARKET ↔ ECONOMY” INTERACTIVE TRANSMISSION DIAGRAMS ── */}
      <div className="card-premium p-6 sm:p-7 space-y-6 bg-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
          <div>
            <div className="flex items-center space-x-2 section-label text-olive-700">
              <Zap className="w-4 h-4 text-olive-600" />
              <span>MARKET ↔ ECONOMY CONNECTION</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-deep-olive mt-1">
              Visual Transmission Flows & Sector Impacts
            </h2>
            <p className="text-xs text-muted-grey mt-0.5 font-sans">
              Interactive multi-stage diagrams illustrating how shocks transmit between financial markets and the real economy.
            </p>
          </div>

          {/* Channel Selector */}
          <div className="flex flex-wrap gap-2">
            {TRANSMISSION_MODELS.map((model, idx) => (
              <button
                key={model.id}
                onClick={() => setActiveTransmissionIdx(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  activeTransmissionIdx === idx
                    ? 'bg-olive-900 text-white shadow-xs'
                    : 'bg-pale-olive text-charcoal hover:bg-light-olive border border-soft-olive'
                }`}
              >
                {model.title.split(':')[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Selected Transmission Flow Banner */}
        <div className="p-4 bg-pale-olive/60 rounded-xl border border-soft-olive">
          <div className="section-label text-olive-700">
            Active Channel: {activeTransmission.title}
          </div>
          <div className="text-sm font-serif font-bold text-deep-olive mt-1">
            Initial Impulse: <span className="text-olive-700 font-mono">{activeTransmission.trigger}</span>
          </div>
        </div>

        {/* Transmission Nodes Diagram (Horizontal Step Cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {activeTransmission.nodes.map((node, idx) => (
            <div
              key={node.id}
              className="p-4 rounded-xl border border-soft-olive bg-pale-olive/40 hover:bg-white hover:border-olive-400 hover:shadow-xs transition space-y-2 relative"
            >
              <div className="section-label text-olive-700">
                Stage {idx + 1}
              </div>
              <div className="text-xs font-bold text-deep-olive font-serif">{node.title}</div>
              <p className="text-[11px] text-charcoal/85 leading-relaxed font-sans">{node.desc}</p>

              {idx < activeTransmission.nodes.length - 1 && (
                <div className="hidden lg:block absolute -right-2 top-1/2 -translate-y-1/2 z-10 text-olive-500">
                  ➜
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* ── FOOTER BRIDGE ── */}
      <div className="card-premium p-6 sm:p-7 bg-pale-olive border border-soft-olive flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="section-label text-olive-700">
            NEXT IN THE INTELLIGENCE CHAIN
          </span>
          <h3 className="text-lg font-serif font-bold mt-1 text-deep-olive">
            “What Does the Model Estimate Will Happen Next?”
          </h3>
          <p className="text-xs text-muted-grey mt-0.5 max-w-xl font-sans">
            Pass these historical co-movements into our multi-horizon ML/DL forecasting engine with transparent prediction intervals.
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          <button
            onClick={() => setCurrentTab('forecast')}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-olive-900 hover:bg-olive-800 text-white transition flex items-center space-x-2 shadow-xs"
          >
            <span>Open Forecast Center</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentTab('policy')}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-white hover:bg-light-olive text-deep-olive transition border border-soft-olive shadow-2xs"
          >
            <span>Scenario Simulator</span>
          </button>
        </div>
      </div>
    </div>
  );
}
