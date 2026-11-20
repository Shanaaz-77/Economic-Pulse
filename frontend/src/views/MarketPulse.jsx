import React, { useState } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, LineChart, Line, XAxis, YAxis, Tooltip,
  CartesianGrid, Legend, ReferenceLine
} from 'recharts';
import {
  TrendingUp, TrendingDown, DollarSign, Activity, BarChart2, ShieldAlert,
  ArrowRight, Info, Layers, RefreshCw, Sliders, CheckCircle2, ChevronRight,
  ExternalLink, Sparkles, HelpCircle, Landmark, Globe, Zap
} from 'lucide-react';
import {
  STOCK_MARKET_DATA,
  CURRENCY_PULSE_DATA,
  MONEY_MARKET_DATA,
  FINANCIAL_CONDITIONS_DATA,
  MARKET_INFLUENCE_FACTORS,
  RUPEE_TRANSMISSION_MODEL
} from '../data/marketData';
import useThemeColors from '../hooks/useThemeColors';

const MARKET_TIME_RANGES = ['1D', '1W', '1M', '3M', '1Y', '5Y'];
const CURRENCY_TIME_RANGES = ['1M', '3M', '1Y', '5Y'];

const CustomMarketTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-soft-olive rounded-xl p-3.5 text-xs shadow-lg min-w-[190px]">
      <div className="text-[11px] font-mono text-muted-grey mb-1.5 border-b border-soft-olive pb-1 flex items-center justify-between">
        <span className="font-semibold text-deep-olive">{label}</span>
        <span className="text-[9px] text-olive-700 bg-pale-olive px-1.5 py-0.5 rounded font-mono">Market</span>
      </div>
      <div className="space-y-1 font-mono">
        {payload.map((entry, i) => (
          <div key={i} className="flex items-center justify-between space-x-3">
            <span style={{ color: entry.color }} className="font-medium text-[11px] truncate max-w-[140px]">
              {entry.name}:
            </span>
            <span className="font-bold text-charcoal">
              {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default function MarketPulse({ setCurrentTab, evidenceMode }) {
  // Stock Market State
  const [selectedStockIndex, setSelectedStockIndex] = useState('nifty50');
  const [stockTimeRange, setStockTimeRange] = useState('1M');

  // Currency State
  const [currencyTimeRange, setCurrencyTimeRange] = useState('1Y');
  const [rupeeScenario, setRupeeScenario] = useState('depreciation');
  const [simulatedRupeeRate, setSimulatedRupeeRate] = useState(90.0);

  const activeIndex = STOCK_MARKET_DATA.indices.find(idx => idx.id === selectedStockIndex) || STOCK_MARKET_DATA.indices[0];
  const activeStockChartData = activeIndex.chartData[stockTimeRange] || activeIndex.chartData['1M'];
  const activeCurrencyChartData = CURRENCY_PULSE_DATA.chartData[currencyTimeRange] || CURRENCY_PULSE_DATA.chartData['1Y'];

  const rupeeModel = RUPEE_TRANSMISSION_MODEL.scenarios[rupeeScenario];

  return (
    <div className="space-y-8">
      {/* ── TOP EDITORIAL HEADER (WHITE + OLIVE) ── */}
      <div className="card-premium p-6 sm:p-8 bg-white border border-soft-olive relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-pale-olive rounded-full blur-3xl pointer-events-none opacity-60" />

        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <span className="section-label text-olive-700 bg-pale-olive px-2.5 py-0.5 rounded-full border border-soft-olive">
                FINANCIAL MARKETS & MONETARY CONDITIONS
              </span>
              <span className="flex items-center space-x-1.5 text-xs text-muted-grey font-mono">
                <span className="live-pulse" />
                <span>{STOCK_MARKET_DATA.status}</span>
              </span>
            </div>

            <button
              onClick={() => setCurrentTab('macro_pulse')}
              className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-pale-olive hover:bg-light-olive text-deep-olive transition border border-soft-olive"
            >
              <span>Switch to Macroeconomic Pulse</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div>
            <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-tight text-deep-olive">
              Market Pulse
            </h1>
            <p className="text-muted-grey text-sm sm:text-base max-w-3xl leading-relaxed mt-1.5 font-sans">
              Understand how financial markets, exchange rates, systemic liquidity, and monetary policy conditions
              interact with the wider Indian real economy.
            </p>
          </div>

          {/* Non-Advisory Notice */}
          <div className="p-3.5 rounded-xl bg-pale-olive border border-soft-olive text-charcoal text-xs flex items-start space-x-3">
            <ShieldAlert className="w-4 h-4 text-accent-amber shrink-0 mt-0.5" />
            <div>
              <strong className="text-deep-olive font-mono">NON-ADVISORY RESEARCH NOTICE:</strong> Economic Pulse is strictly an analytical macroeconomic research application. It does not provide investment advice, buy/sell stock recommendations, or trading signals.
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 1: STOCK MARKET DASHBOARD ── */}
      <div className="card-premium p-6 sm:p-7 space-y-6 bg-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
          <div>
            <div className="flex items-center space-x-2 section-label text-olive-700">
              <Activity className="w-4 h-4 text-olive-600" />
              <span>STOCK MARKET DASHBOARD</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-deep-olive mt-1">
              Benchmark & Sectoral Equity Indices
            </h2>
            <p className="text-xs text-muted-grey mt-0.5 font-sans">
              Live simulation of primary benchmarks (NIFTY 50, SENSEX) and core transmission sector indices.
            </p>
          </div>

          <div className="text-xs font-mono text-muted-grey text-right">
            <span>Last Updated: <strong className="text-charcoal">{STOCK_MARKET_DATA.lastUpdated}</strong></span>
          </div>
        </div>

        {/* Index Selector Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {STOCK_MARKET_DATA.indices.map(idx => {
            const isSelected = selectedStockIndex === idx.id;
            const isUp = idx.direction === 'up';

            return (
              <button
                key={idx.id}
                onClick={() => setSelectedStockIndex(idx.id)}
                className={`p-3 rounded-xl border text-left transition ${
                  isSelected
                    ? 'bg-pale-olive border-olive-600 ring-1 ring-olive-600/20 shadow-xs'
                    : 'bg-warm-white border-soft-olive hover:bg-pale-olive'
                }`}
              >
                <div className="text-[10px] font-mono text-muted-grey truncate">{idx.tag}</div>
                <div className="text-xs font-bold text-deep-olive truncate mt-0.5">{idx.name}</div>
                <div className="text-sm font-bold font-mono text-charcoal mt-1">
                  {idx.current.toLocaleString()}
                </div>
                <div className={`text-[10px] font-mono font-semibold mt-0.5 ${isUp ? 'text-olive-700' : 'text-accent-blue'}`}>
                  {isUp ? '+' : ''}{idx.percentChange}%
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Index Chart & Details Area */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
          {/* Chart View (2 cols) */}
          <div className="lg:col-span-2 bg-pale-olive/40 rounded-2xl border border-soft-olive p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-soft-olive">
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-bold font-serif text-deep-olive">{activeIndex.name}</h3>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-pale-olive text-olive-800 font-semibold border border-soft-olive">
                    {activeIndex.tag}
                  </span>
                </div>
                <div className="flex items-center space-x-3 text-xs font-mono mt-1 text-muted-grey">
                  <span>Current: <strong className="text-charcoal">{activeIndex.current.toLocaleString()}</strong></span>
                  <span className={activeIndex.direction === 'up' ? 'text-olive-700 font-bold' : 'text-accent-blue font-bold'}>
                    {activeIndex.direction === 'up' ? '+' : ''}{activeIndex.change} ({activeIndex.percentChange}%)
                  </span>
                </div>
              </div>

              {/* Time Range Selector */}
              <div className="flex items-center space-x-1 bg-white p-1 rounded-xl border border-soft-olive self-start sm:self-auto">
                {MARKET_TIME_RANGES.map(range => (
                  <button
                    key={range}
                    onClick={() => setStockTimeRange(range)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition ${
                      stockTimeRange === range
                        ? 'bg-olive-900 text-white shadow-xs'
                        : 'text-muted-grey hover:text-charcoal'
                    }`}
                  >
                    {range}
                  </button>
                ))}
              </div>
            </div>

            {/* Recharts Area Chart */}
            <div className="h-64 w-full min-w-0 overflow-hidden relative">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={activeStockChartData} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                  <defs>
                    <linearGradient id="stockGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#687747" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#687747" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E1E5D8" />
                  <XAxis dataKey="time" tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="#74786E" />
                  <YAxis width={54} domain={['auto', 'auto']} tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }} stroke="#74786E" />
                  <Tooltip content={<CustomMarketTooltip />} />
                  <Area type="monotone" dataKey="value" name={activeIndex.name} stroke="#687747" strokeWidth={2.5} fillOpacity={1} fill="url(#stockGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-muted-grey pt-2 border-t border-soft-olive">
              <span>Volume: <strong className="text-charcoal">{activeIndex.volume}</strong></span>
              <span>52W Range: <strong className="text-charcoal">{activeIndex.low52.toLocaleString()} – {activeIndex.high52.toLocaleString()}</strong></span>
              <span>Trailing P/E: <strong className="text-charcoal">{activeIndex.peRatio}x</strong></span>
              <span>Source: <strong className="text-charcoal">{activeIndex.source}</strong></span>
            </div>
          </div>

          {/* Macro Transmission & Story for this Index (1 col) */}
          <div className="bg-white rounded-2xl border border-soft-olive p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="section-label text-olive-700 flex items-center space-x-1.5 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-olive-600" />
                <span>Macroeconomic Transmission</span>
              </div>
              <h4 className="text-sm font-serif font-bold text-deep-olive mb-1.5">
                How {activeIndex.name} Connects to the Real Economy
              </h4>
              <p className="text-xs text-charcoal/85 leading-relaxed font-sans">
                {activeIndex.description}
              </p>

              <div className="mt-4 p-3.5 bg-pale-olive rounded-xl border border-soft-olive">
                <div className="section-label text-olive-800 mb-1">
                  Macro Channel
                </div>
                <p className="text-xs text-charcoal leading-relaxed font-sans">
                  {activeIndex.macroTransmission}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-soft-olive text-[11px] font-mono text-muted-grey flex items-center justify-between">
              <span>Status: <strong className="text-olive-700">Live Simulation</strong></span>
              <button
                onClick={() => setCurrentTab('explorer')}
                className="text-olive-800 font-semibold hover:underline flex items-center space-x-1"
              >
                <span>Compare in Explorer</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* ── SUBSECTION: WHAT COULD BE INFLUENCING THE MARKET? ── */}
        <div className="mt-6 pt-6 border-t border-soft-olive space-y-4">
          <div className="flex items-center space-x-2">
            <HelpCircle className="w-4 h-4 text-olive-700" />
            <h3 className="text-base font-serif font-bold text-deep-olive">
              “WHAT COULD BE INFLUENCING THE MARKET?”
            </h3>
          </div>
          <p className="text-xs text-muted-grey max-w-3xl font-sans">
            Financial market movements reflect a complex, evolving interplay of domestic and international macroeconomic forces.
            Economic Pulse avoids simplistic single-cause claims. Below is the multi-factor analytical breakdown:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
            {MARKET_INFLUENCE_FACTORS.map(factor => (
              <div
                key={factor.id}
                className="bg-pale-olive/40 rounded-xl p-4 border border-soft-olive hover:border-olive-400 transition space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-deep-olive font-serif">{factor.title}</span>
                </div>
                <div className="text-[11px] font-mono font-semibold text-olive-800 bg-white px-2 py-0.5 rounded border border-soft-olive inline-block">
                  {factor.status}
                </div>
                <p className="text-xs text-charcoal leading-relaxed font-sans">
                  {factor.detail}
                </p>
                <div className="p-2.5 rounded-lg bg-white border border-soft-olive text-[11px] font-mono text-charcoal">
                  <strong className="text-deep-olive">Transmission:</strong> {factor.transmission}
                </div>
                <div className="text-[10px] text-muted-grey bg-pale-olive p-2 rounded-lg border border-soft-olive font-sans">
                  ⚠️ <em>Caution:</em> {factor.caution}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── SECTION 2: USD/INR CURRENCY PULSE & RUPEE EXPLAINER ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: USD/INR Currency Pulse Dashboard (5 cols) */}
        <div className="lg:col-span-5 card-premium p-6 space-y-5 bg-white">
          <div className="flex items-center justify-between pb-3 border-b border-soft-olive">
            <div>
              <div className="flex items-center space-x-1.5 section-label text-olive-700">
                <DollarSign className="w-4 h-4 text-olive-600" />
                <span>CURRENCY PULSE</span>
              </div>
              <h3 className="text-lg font-serif font-bold text-deep-olive mt-1">
                USD / INR Exchange Rate
              </h3>
            </div>
            <div className="flex space-x-1 bg-pale-olive p-1 rounded-xl border border-soft-olive">
              {CURRENCY_TIME_RANGES.map(range => (
                <button
                  key={range}
                  onClick={() => setCurrencyTimeRange(range)}
                  className={`px-2.5 py-0.5 text-xs font-mono font-bold rounded-lg transition ${
                    currencyTimeRange === range
                      ? 'bg-olive-900 text-white shadow-xs'
                      : 'text-muted-grey hover:text-charcoal'
                  }`}
                >
                  {range}
                </button>
              ))}
            </div>
          </div>

          {/* Rate Highlight Card */}
          <div className="p-4 rounded-xl bg-pale-olive border border-soft-olive flex items-center justify-between">
            <div>
              <div className="text-xs font-mono text-muted-grey">Spot Exchange Rate</div>
              <div className="text-3xl font-bold font-mono tracking-tight text-deep-olive mt-1">
                ₹{CURRENCY_PULSE_DATA.currentRate.toFixed(2)}
              </div>
              <div className="text-xs font-mono text-olive-700 mt-0.5">
                Change: +₹{CURRENCY_PULSE_DATA.dailyChange} (+{CURRENCY_PULSE_DATA.percentChange}%)
              </div>
            </div>
            <div className="text-right space-y-1 text-xs font-mono text-muted-grey">
              <div>REER (40-curr): <strong className="text-charcoal">{CURRENCY_PULSE_DATA.reerIndex}</strong></div>
              <div>FX Reserves: <strong className="text-olive-700">{CURRENCY_PULSE_DATA.forexReserves}</strong></div>
              <div>Import Cover: <strong className="text-charcoal">{CURRENCY_PULSE_DATA.importCover}</strong></div>
            </div>
          </div>

          {/* Currency Chart */}
          <div className="h-44 w-full min-w-0 overflow-hidden relative">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart data={activeCurrencyChartData} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E1E5D8" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} stroke="#74786E" />
                <YAxis width={45} domain={['auto', 'auto']} tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} stroke="#74786E" unit="₹" />
                <Tooltip content={<CustomMarketTooltip />} />
                <Line type="monotone" dataKey="rate" name="USD/INR Spot" stroke="#687747" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="text-[11px] font-mono text-muted-grey bg-pale-olive/50 p-2.5 rounded-xl border border-soft-olive">
            <div>Source: <strong className="text-charcoal">{CURRENCY_PULSE_DATA.source}</strong></div>
            <div>Updated: <strong className="text-charcoal">{CURRENCY_PULSE_DATA.lastUpdated}</strong></div>
          </div>
        </div>

        {/* Right: Rupee Appreciation / Depreciation Interactive Explainer (7 cols) */}
        <div className="lg:col-span-7 card-premium p-6 space-y-5 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-soft-olive">
            <div>
              <div className="flex items-center space-x-1.5 section-label text-olive-700">
                <Sliders className="w-4 h-4 text-olive-600" />
                <span>INTERACTIVE SIMULATOR</span>
              </div>
              <h3 className="text-lg font-serif font-bold text-deep-olive mt-1">
                “IF THE RUPEE MOVES…” (Transmission Explainer)
              </h3>
            </div>

            {/* Toggle Scenario */}
            <div className="flex items-center bg-pale-olive p-1 rounded-xl border border-soft-olive">
              <button
                onClick={() => { setRupeeScenario('depreciation'); setSimulatedRupeeRate(90.0); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  rupeeScenario === 'depreciation'
                    ? 'bg-olive-900 text-white shadow-xs'
                    : 'text-muted-grey hover:text-charcoal'
                }`}
              >
                Rupee Depreciation (₹90+)
              </button>
              <button
                onClick={() => { setRupeeScenario('appreciation'); setSimulatedRupeeRate(80.0); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  rupeeScenario === 'appreciation'
                    ? 'bg-olive-700 text-white shadow-xs'
                    : 'text-muted-grey hover:text-charcoal'
                }`}
              >
                Rupee Appreciation (₹80)
              </button>
            </div>
          </div>

          {/* Interactive Simulation Summary Box */}
          <div className="p-4 bg-pale-olive/60 rounded-xl border border-soft-olive space-y-3">
            <div className="flex items-center justify-between text-xs font-mono">
              <span>Current USD/INR: <strong className="text-charcoal">₹84.15</strong></span>
              <span>Simulated Scenario: <strong className="text-deep-olive font-bold">₹{simulatedRupeeRate.toFixed(2)}</strong></span>
            </div>

            <input
              type="range"
              min={rupeeScenario === 'depreciation' ? 84.15 : 75.0}
              max={rupeeScenario === 'depreciation' ? 96.0 : 84.15}
              step="0.5"
              value={simulatedRupeeRate}
              onChange={e => setSimulatedRupeeRate(parseFloat(e.target.value))}
              className="w-full accent-olive-700 cursor-pointer"
            />

            <p className="text-xs text-charcoal font-sans">
              <strong className="text-deep-olive">Possible Economic Impact:</strong> {rupeeModel.summary} (Shift of {(((simulatedRupeeRate - 84.15) / 84.15) * 100).toFixed(1)}%)
            </p>
          </div>

          {/* Transmission Steps */}
          <div className="space-y-2">
            <div className="section-label text-muted-grey">
              Transmission Channels (Sequential Mechanics)
            </div>
            {rupeeModel.channels.map((ch, idx) => (
              <div key={idx} className="p-3 bg-white rounded-xl border border-soft-olive text-xs flex items-start space-x-3">
                <span className="w-5 h-5 rounded-full bg-olive-900 text-white flex items-center justify-center font-mono font-bold text-[10px] shrink-0 mt-0.5">
                  {ch.step}
                </span>
                <div className="flex-1 space-y-0.5">
                  <div className="flex items-center justify-between">
                    <strong className="text-deep-olive font-semibold">{ch.title}</strong>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-pale-olive font-bold text-olive-800 border border-soft-olive">
                      {ch.direction}
                    </span>
                  </div>
                  <p className="text-charcoal/85 text-[11px] leading-relaxed font-sans">{ch.desc}</p>
                  <div className="text-[10px] font-mono text-muted-grey">
                    Sectors affected: <em>{ch.affected}</em>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Sectoral Impact Matrix */}
          <div className="space-y-1.5 pt-2">
            <div className="section-label text-muted-grey">
              Sectoral Winners vs Losers (Relative Sensitivities)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {rupeeModel.sectoralImpact.map((sec, idx) => (
                <div key={idx} className="p-2.5 rounded-xl border border-soft-olive bg-pale-olive/40 text-xs">
                  <div className="flex items-center justify-between font-semibold text-deep-olive mb-0.5">
                    <span>{sec.sector}</span>
                    <span className="text-olive-700 font-mono font-bold">
                      {sec.impact}
                    </span>
                  </div>
                  <p className="text-[11px] text-charcoal/85 leading-tight font-sans">{sec.rationale}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 3: MONEY MARKET PULSE & MONETARY POLICY ── */}
      <div className="card-premium p-6 sm:p-7 space-y-6 bg-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
          <div>
            <div className="flex items-center space-x-2 section-label text-olive-700">
              <Landmark className="w-4 h-4 text-olive-600" />
              <span>MONEY MARKET PULSE</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-deep-olive mt-1">
              Monetary Policy Corridor & Liquidity Framework
            </h2>
            <p className="text-xs text-muted-grey mt-0.5 font-sans">
              How the RBI operates interest rates and systemic liquidity to transmit policy into the real economy.
            </p>
          </div>

          <div className="text-xs font-mono text-muted-grey">
            Source: <strong className="text-charcoal">{MONEY_MARKET_DATA.source}</strong>
          </div>
        </div>

        {/* Indicator Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {MONEY_MARKET_DATA.indicators.map(ind => (
            <div key={ind.id} className="p-4 rounded-xl border border-soft-olive bg-pale-olive/30 hover:bg-pale-olive/60 transition space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-bold text-deep-olive font-serif">{ind.name}</div>
                  <div className="text-[10px] font-mono text-olive-700 font-semibold">{ind.target}</div>
                </div>
                <span className="text-xl font-bold font-mono text-deep-olive">{ind.value}</span>
              </div>
              <p className="text-xs text-charcoal/85 leading-relaxed font-sans">{ind.desc}</p>
              <div className="p-2.5 rounded-lg bg-white border border-soft-olive text-[11px] font-mono text-charcoal">
                💡 <strong>Transmission Significance:</strong> {ind.significance}
              </div>
            </div>
          ))}
        </div>

        {/* 4-Stage Monetary Transmission Mechanism Diagram */}
        <div className="p-5 bg-pale-olive/60 rounded-xl border border-soft-olive space-y-4">
          <div className="flex items-center space-x-2 section-label text-olive-700">
            <Zap className="w-4 h-4 text-olive-600" />
            <span>Monetary Transmission Mechanism: Liquidity → Rates → Credit → Activity</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {MONEY_MARKET_DATA.transmissionMechanism.map((stage, idx) => (
              <div key={idx} className="p-3.5 bg-white rounded-xl border border-soft-olive space-y-1.5 shadow-2xs">
                <div className="text-[10px] font-mono font-bold uppercase text-olive-700">
                  {stage.stage}
                </div>
                <div className="text-xs font-bold text-deep-olive font-serif">{stage.actor}</div>
                <p className="text-[11px] text-charcoal/85 leading-relaxed font-sans">{stage.mechanism}</p>
                <div className="pt-1.5 border-t border-soft-olive text-[10px] font-mono text-olive-800 font-semibold">
                  ➜ {stage.result}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── SECTION 4: FINANCIAL CONDITIONS AT A GLANCE (COMBINED DASHBOARD) ── */}
      <div className="card-premium p-6 sm:p-7 space-y-6 bg-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
          <div>
            <div className="flex items-center space-x-2 section-label text-olive-700">
              <Layers className="w-4 h-4 text-olive-600" />
              <span>FINANCIAL CONDITIONS AT A GLANCE</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-deep-olive mt-1">
              Cross-Asset Historical Co-movement
            </h2>
            <p className="text-xs text-muted-grey mt-0.5 font-sans">
              Compare USD/INR, WACR, Repo Rate, 10Y Sovereign Bond Yield, NIFTY 50, and CPI Inflation across economic regimes.
            </p>
          </div>

          <span className="text-xs font-mono text-muted-grey">Multi-series Normalized Trend</span>
        </div>

        {/* Multi-variable Chart */}
        <div className="h-80 w-full min-w-0 overflow-hidden relative pt-2">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart data={FINANCIAL_CONDITIONS_DATA} margin={{ top: 10, right: 45, left: 10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E1E5D8" />
              <XAxis dataKey="period" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} stroke="#74786E" />
              <YAxis yAxisId="rates" width={42} unit="%" domain={[0, 10]} tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} stroke="#74786E" />
              <YAxis yAxisId="nifty" width={52} orientation="right" domain={[10000, 30000]} tick={{ fontSize: 10, fontFamily: 'JetBrains Mono' }} stroke="#687747" />
              <Tooltip content={<CustomMarketTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', paddingTop: '10px' }} />
              <Line yAxisId="rates" type="monotone" dataKey="repoRate" name="Repo Rate (%)" stroke="#687747" strokeWidth={2.5} dot={false} />
              <Line yAxisId="rates" type="monotone" dataKey="wacr" name="WACR (%)" stroke="#4A6B82" strokeWidth={2} strokeDasharray="3 3" dot={false} />
              <Line yAxisId="rates" type="monotone" dataKey="bondYield" name="10Y G-Sec Yield (%)" stroke="#414B32" strokeWidth={2} dot={false} />
              <Line yAxisId="rates" type="monotone" dataKey="cpi" name="CPI Inflation (%)" stroke="#C87D32" strokeWidth={2.5} dot={false} />
              <Line yAxisId="nifty" type="monotone" dataKey="nifty" name="NIFTY 50 (Right Axis)" stroke="#3F4A30" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Historical Regimes Breakdown Table */}
        <div className="space-y-2 pt-2">
          <div className="section-label text-muted-grey">
            Historical Regime Observations
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { regime: '2021: Pandemic Accommodative', desc: 'Repo rate pinned at 4.0%, surplus liquidity, real rates deeply negative, equity re-rating.' },
              { regime: '2022-23: Global Tightening', desc: 'Repo hiked from 4.0% to 6.5%, bond yields spiked to 7.4%, USD/INR moved towards ₹83.' },
              { regime: '2024-25: Disinflation & Stability', desc: 'CPI cooled from 6.8% to 4.5%, liquidity stabilized, NIFTY 50 scaled new milestones.' },
              { regime: '2026: Calibrated Neutral Stance', desc: 'Repo easing to 5.75%, inflation anchored near 3.8%, stable sovereign yield curve at 6.78%.' }
            ].map((reg, idx) => (
              <div key={idx} className="p-3.5 bg-pale-olive/50 rounded-xl border border-soft-olive text-xs space-y-1">
                <div className="font-bold text-deep-olive font-serif">{reg.regime}</div>
                <p className="text-charcoal/85 text-[11px] leading-relaxed font-sans">{reg.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── FOOTER BRIDGE ── */}
      <div className="card-premium p-6 sm:p-7 bg-pale-olive border border-soft-olive flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="section-label text-olive-700">
            INTEGRATED INTELLIGENCE
          </span>
          <h3 className="text-lg font-serif font-bold mt-1 text-deep-olive">
            Connect Market Pulse with Macro Trends & Forecasts
          </h3>
          <p className="text-xs text-muted-grey mt-0.5 max-w-xl font-sans">
            See how market signals feed into our multi-target ML forecasting engine and scenario stress simulator.
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          <button
            onClick={() => setCurrentTab('explorer')}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-olive-900 hover:bg-olive-800 text-white transition flex items-center space-x-2 shadow-xs"
          >
            <span>Relationship Explorer</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentTab('forecast')}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-white hover:bg-light-olive text-deep-olive transition border border-soft-olive shadow-2xs"
          >
            <span>Forecast Center</span>
          </button>
        </div>
      </div>
    </div>
  );
}
