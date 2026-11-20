import React, { useState } from 'react';
import {
  GitBranch, HelpCircle, AlertTriangle, Layers, Activity,
  CheckCircle2, SlidersHorizontal, Info, TrendingUp, Cpu,
  BookOpen, ShieldAlert, FileText, ArrowRight, Sparkles
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, LineChart, Line,
  XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine
} from 'recharts';
import DemoDataBadge from '../../components/common/DemoDataBadge';
import { DisclosureAccordion, ResearchNote } from '../../components/common/ProgressiveDisclosure';
import useThemeColors from '../../hooks/useThemeColors';

const TARGET_VARIABLES = [
  { id: 'gdp', name: 'Real GDP Growth (% YoY)', unit: '%', currentVal: '7.4%', forecastVal: '7.2%', uncertainty: '±0.45 pp', horizon: 'Q2 2026 to Q4 2027' },
  { id: 'cpi', name: 'CPI Headline Inflation (% YoY)', unit: '%', currentVal: '3.8%', forecastVal: '4.1%', uncertainty: '±0.55 pp', horizon: 'Monthly to Dec 2026' },
  { id: 'unemployment', name: 'Unemployment Rate (%)', unit: '%', currentVal: '5.3%', forecastVal: '5.2%', uncertainty: '±0.30 pp', horizon: 'Quarterly to Q4 2027' },
  { id: 'usdinr', name: 'Exchange Rate (USD/INR)', unit: '₹', currentVal: '83.82', forecastVal: '84.20', uncertainty: '±₹0.60', horizon: 'Spot Horizon to Q1 2027' },
  { id: 'iip', name: 'Industrial Production (IIP % YoY)', unit: '%', currentVal: '5.6%', forecastVal: '5.4%', uncertainty: '±0.70 pp', horizon: 'Monthly' }
];

const MODELS = [
  { id: 'ensemble', name: 'Multi-Model Stacking Ensemble (XGBoost + B-VAR + LSTM)', rmse: '0.41', mae: '0.32', mape: '4.6%', dirAcc: '88.4%', note: 'Recommended production ensemble combining time-series, structural equations, and tree gradients.' },
  { id: 'arima', name: 'SARIMAX (Seasonal Autoregressive Benchmark)', rmse: '0.64', mae: '0.51', mape: '6.8%', dirAcc: '76.2%', note: 'Pure autoregressive benchmark with exogenous seasonal indicators.' },
  { id: 'var', name: 'Bayesian Vector Autoregression (B-VAR)', rmse: '0.52', mae: '0.42', mape: '5.7%', dirAcc: '82.0%', note: 'Captures simultaneous macroeconomic feedback between policy rates, inflation, and growth.' },
  { id: 'tft', name: 'Temporal Fusion Transformer (Deep Learning)', rmse: '0.46', mae: '0.36', mape: '5.0%', dirAcc: '85.6%', note: 'Attention-based sequence architecture processing high-frequency leading indicators.' }
];

// Trajectories with historical observations + forecast fan chart
const FORECAST_TRAJECTORIES = {
  gdp: [
    { period: '2024-Q3', actual: 7.2, predicted: 7.1, lower80: null, upper80: null, lower95: null, upper95: null, isForecast: false },
    { period: '2024-Q4', actual: 7.1, predicted: 7.0, lower80: null, upper80: null, lower95: null, upper95: null, isForecast: false },
    { period: '2025-Q1', actual: 7.3, predicted: 7.2, lower80: null, upper80: null, lower95: null, upper95: null, isForecast: false },
    { period: '2025-Q2', actual: 7.5, predicted: 7.4, lower80: null, upper80: null, lower95: null, upper95: null, isForecast: false },
    { period: '2025-Q3', actual: 7.2, predicted: 7.3, lower80: null, upper80: null, lower95: null, upper95: null, isForecast: false },
    { period: '2025-Q4', actual: 7.3, predicted: 7.2, lower80: null, upper80: null, lower95: null, upper95: null, isForecast: false },
    { period: '2026-Q1', actual: 7.4, predicted: 7.4, lower80: null, upper80: null, lower95: null, upper95: null, isForecast: false },
    // Forecast horizon with uncertainty bands
    { period: '2026-Q2', actual: null, predicted: 7.3, lower80: 7.0, upper80: 7.6, lower95: 6.7, upper95: 7.9, isForecast: true },
    { period: '2026-Q3', actual: null, predicted: 7.2, lower80: 6.8, upper80: 7.6, lower95: 6.4, upper95: 8.0, isForecast: true },
    { period: '2026-Q4', actual: null, predicted: 7.1, lower80: 6.6, upper80: 7.6, lower95: 6.2, upper95: 8.0, isForecast: true },
    { period: '2027-Q1', actual: null, predicted: 7.0, lower80: 6.4, upper80: 7.6, lower95: 5.9, upper95: 8.1, isForecast: true }
  ],
  cpi: [
    { period: '2026-Jan', actual: 4.0, predicted: 4.1, lower80: null, upper80: null, lower95: null, upper95: null, isForecast: false },
    { period: '2026-Mar', actual: 3.9, predicted: 3.9, lower80: null, upper80: null, lower95: null, upper95: null, isForecast: false },
    { period: '2026-May', actual: 3.9, predicted: 3.8, lower80: null, upper80: null, lower95: null, upper95: null, isForecast: false },
    { period: '2026-Jul', actual: 3.9, predicted: 3.9, lower80: null, upper80: null, lower95: null, upper95: null, isForecast: false },
    { period: '2026-Aug', actual: 3.8, predicted: 3.8, lower80: null, upper80: null, lower95: null, upper95: null, isForecast: false },
    // Forecasts
    { period: '2026-Sep', actual: null, predicted: 3.9, lower80: 3.5, upper80: 4.3, lower95: 3.2, upper95: 4.6, isForecast: true },
    { period: '2026-Oct', actual: null, predicted: 4.1, lower80: 3.6, upper80: 4.6, lower95: 3.2, upper95: 5.0, isForecast: true },
    { period: '2026-Nov', actual: null, predicted: 4.2, lower80: 3.6, upper80: 4.8, lower95: 3.1, upper95: 5.3, isForecast: true },
    { period: '2026-Dec', actual: null, predicted: 4.0, lower80: 3.3, upper80: 4.7, lower95: 2.8, upper95: 5.2, isForecast: true }
  ]
};

export default function ForecastsPage({ evidenceMode = false }) {
  const themeColors = useThemeColors();
  const [selectedTarget, setSelectedTarget] = useState('gdp');
  const [selectedModel, setSelectedModel] = useState('ensemble');
  const [horizon, setHorizon] = useState('4Q'); // '2Q' | '4Q' | '8Q'

  const targetObj = TARGET_VARIABLES.find(t => t.id === selectedTarget) || TARGET_VARIABLES[0];
  const modelObj = MODELS.find(m => m.id === selectedModel) || MODELS[0];
  const trajectory = FORECAST_TRAJECTORIES[selectedTarget] || FORECAST_TRAJECTORIES.gdp;

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      const dataPoint = payload[0].payload;
      return (
        <div className="bg-white/95 backdrop-blur-md border border-soft-olive p-3 rounded-xl shadow-lg text-xs font-mono space-y-1">
          <div className="text-muted-grey font-bold pb-1 border-b border-soft-olive flex items-center justify-between">
            <span>Period: {label}</span>
            <span className={dataPoint.isForecast ? 'text-olive-700 font-bold' : 'text-charcoal'}>
              {dataPoint.isForecast ? '★ Forecast' : '• Historical'}
            </span>
          </div>
          {dataPoint.actual !== null && (
            <div className="flex items-center justify-between gap-4 text-charcoal font-bold">
              <span>Actual Observed:</span>
              <span>{dataPoint.actual} {targetObj.unit}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-4 text-olive-800 font-bold">
            <span>Model Predicted:</span>
            <span>{dataPoint.predicted} {targetObj.unit}</span>
          </div>
          {dataPoint.isForecast && (
            <>
              <div className="flex items-center justify-between gap-4 text-muted-grey text-[10px]">
                <span>80% Confidence:</span>
                <span>[{dataPoint.lower80} - {dataPoint.upper80}]</span>
              </div>
              <div className="flex items-center justify-between gap-4 text-muted-grey text-[10px]">
                <span>95% Confidence:</span>
                <span>[{dataPoint.lower95} - {dataPoint.upper95}]</span>
              </div>
            </>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <GitBranch className="w-3.5 h-3.5" />
            <span>MODULE 4: STATISTICAL FORECASTING CENTER & UNCERTAINTY BANDS</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Macroeconomic Forecasts & Predictive Uncertainty
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans">
            Multi-horizon conditional projections generated via machine learning ensembles and Bayesian structural VARs with explicit probabilistic confidence intervals.
          </p>
        </div>

        <DemoDataBadge inline note="Forecasts are conditional probabilistic estimates." />
      </div>

      {/* ── Epistemic Uncertainty Banner ── */}
      <div className="p-4 rounded-2xl bg-pale-olive/70 border border-soft-olive flex items-start space-x-3 text-xs text-charcoal font-sans">
        <AlertTriangle className="w-5 h-5 text-olive-800 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold text-deep-olive font-serif">
            Epistemic Uncertainty Notice: All Forecasts Are Conditional Estimates
          </div>
          <p className="text-muted-grey leading-relaxed text-[11px]">
            Economic Pulse never presents future projections as guaranteed realities. Forecasts reflect model behavior conditional
            upon historical parameters remaining structurally stable. Unforeseen geopolitical conflicts, weather deviations, or global supply
            shocks will alter actual outcomes.
          </p>
        </div>
      </div>

      {/* ── Target Selection Toolbar ── */}
      <div className="flex items-center space-x-2 overflow-x-auto custom-scrollbar pb-1">
        {TARGET_VARIABLES.map(target => (
          <button
            key={target.id}
            onClick={() => setSelectedTarget(target.id)}
            className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition whitespace-nowrap ${
              selectedTarget === target.id
                ? 'bg-olive-800 text-white shadow-2xs'
                : 'bg-white border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
            }`}
          >
            {target.name}
          </button>
        ))}
      </div>

      {/* ── Main Forecasting Dashboard Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Model Selection & Backtesting Metrics (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-soft-olive p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-soft-olive">
              <span className="text-[10px] font-mono uppercase tracking-wider text-olive-800 font-bold">
                SELECT FORECASTING ARCHITECTURE
              </span>
              <Cpu className="w-3.5 h-3.5 text-olive-600" />
            </div>

            <div className="space-y-2">
              {MODELS.map(m => (
                <div
                  key={m.id}
                  onClick={() => setSelectedModel(m.id)}
                  className={`p-3 rounded-xl border transition cursor-pointer ${
                    selectedModel === m.id
                      ? 'bg-pale-olive border-olive-600 shadow-2xs ring-1 ring-olive-600/30'
                      : 'bg-white border-soft-olive hover:border-olive-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold font-serif text-charcoal">{m.name}</h4>
                    {selectedModel === m.id && (
                      <CheckCircle2 className="w-4 h-4 text-olive-700 shrink-0 ml-2" />
                    )}
                  </div>
                  <p className="text-[10px] text-muted-grey mt-1 font-sans line-clamp-2">
                    {m.note}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Model Backtesting Performance Card */}
          <div className="bg-white rounded-2xl border border-soft-olive p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-soft-olive">
              <span className="text-[10px] font-mono uppercase tracking-wider text-olive-800 font-bold">
                OUT-OF-SAMPLE BACKTEST ACCURACY
              </span>
              <Activity className="w-3.5 h-3.5 text-olive-600" />
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
              <div className="p-2.5 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey">RMSE (Error)</div>
                <div className="font-bold text-charcoal mt-0.5">{modelObj.rmse}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey">MAE (Abs Error)</div>
                <div className="font-bold text-charcoal mt-0.5">{modelObj.mae}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey">MAPE</div>
                <div className="font-bold text-charcoal mt-0.5">{modelObj.mape}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey">Directional Acc</div>
                <div className="font-bold text-olive-800 mt-0.5">{modelObj.dirAcc}</div>
              </div>
            </div>

            <div className="text-[11px] font-sans text-muted-grey pt-1 leading-relaxed">
              Backtested on 40 quarterly out-of-sample test splits from 2014 to 2025.
            </div>
          </div>
        </div>

        {/* Right Column: Fan Chart Canvas & Progressive Dossiers (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 1: EXECUTIVE FAN CHART (DEFAULT) ──────────────── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-soft-olive">
              <div>
                <span className="text-[10px] font-mono uppercase font-bold text-olive-800 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
                  FAN CHART PROJECTION
                </span>
                <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-1">
                  {targetObj.name} Trajectory
                </h2>
                <div className="text-xs text-muted-grey font-mono mt-0.5">
                  Current: <strong>{targetObj.currentVal}</strong> • Projected: <strong>{targetObj.forecastVal}</strong> ({targetObj.uncertainty})
                </div>
              </div>

              <div className="flex items-center space-x-1 text-xs font-mono bg-pale-olive p-1 rounded-xl border border-soft-olive">
                {['2Q', '4Q', '8Q'].map(h => (
                  <button
                    key={h}
                    onClick={() => setHorizon(h)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition ${
                      horizon === h ? 'bg-olive-800 text-white shadow-2xs' : 'text-muted-grey hover:text-charcoal'
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>

            {/* Recharts Fan Chart */}
            <div className="w-full min-w-0 overflow-hidden h-[320px] bg-pale-olive/20 rounded-2xl border border-soft-olive p-2 relative">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={trajectory} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                  <defs>
                    <linearGradient id="band95" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#CBD3BD" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="#CBD3BD" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="band80" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#9EAE82" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="#9EAE82" stopOpacity={0.1} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                  <XAxis dataKey="period" tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={{ stroke: themeColors.axisStroke }} />
                  <YAxis width={48} tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }} axisLine={{ stroke: themeColors.axisStroke }} unit={targetObj.unit} />
                  <Tooltip content={<CustomTooltip />} />

                  {/* 95% Confidence Band */}
                  <Area type="monotone" dataKey="upper95" stroke="none" fill="url(#band95)" />
                  <Area type="monotone" dataKey="lower95" stroke="none" fill="#FFFFFF" />

                  {/* 80% Confidence Band */}
                  <Area type="monotone" dataKey="upper80" stroke="none" fill="url(#band80)" />
                  <Area type="monotone" dataKey="lower80" stroke="none" fill="#FFFFFF" />

                  {/* Historical Actual Line */}
                  <Line type="monotone" dataKey="actual" stroke="#292D27" strokeWidth={2.8} dot={{ r: 4, fill: '#292D27' }} />

                  {/* Predicted Median Line */}
                  <Line type="monotone" dataKey="predicted" stroke="#687747" strokeWidth={2.5} strokeDasharray="4 4" dot={{ r: 4, fill: '#687747' }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Legend explaining line vs bands */}
            <div className="flex flex-wrap items-center justify-between text-xs font-mono text-muted-grey pt-2 border-t border-soft-olive gap-3">
              <div className="flex items-center space-x-1.5">
                <span className="w-3 h-1 bg-charcoal inline-block" />
                <span>Historical Actual</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="w-3 h-1 bg-olive-700 border-dashed inline-block" />
                <span>Model Median Forecast</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="w-3 h-3 bg-olive-400/50 inline-block rounded-xs" />
                <span>80% Confidence Interval</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <span className="w-3 h-3 bg-olive-300/50 inline-block rounded-xs" />
                <span>95% Confidence Interval</span>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 2: DETAILED ECONOMIC ANALYSIS (PROGRESSIVE) ──── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <DisclosureAccordion
            title="Explore Detailed Economic Analysis & Qualitative Scenario Pathways"
            subtitle="7-part forecasting research breakdown: leading indicator signals, scenario pathways, and backtesting evidence."
            icon={BookOpen}
            badge="Layer 2 Analysis"
            badgeColor="olive"
            defaultOpen={false}
          >
            <div className="space-y-4 pt-3 text-xs font-sans">
              {/* Question 1 & 2 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    1. CURRENT TRAJECTORY & MOMENTUM
                  </span>
                  <p className="text-charcoal leading-relaxed text-[11px]">
                    Projected median value of <strong>{targetObj.forecastVal}</strong> ({targetObj.uncertainty}) across the {horizon} horizon indicates sustained stability within established historical operating bands.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    2. TARGET VARIABLE MEASUREMENT & HORIZON
                  </span>
                  <p className="text-muted-grey leading-relaxed text-[11px]">
                    Evaluates {targetObj.name} across multi-quarter horizons. Short-term nowcasts reflect high-frequency leads; multi-year horizons discount structural capital formation and demographic shifts.
                  </p>
                </div>
              </div>

              {/* Question 3 & 4: Qualitative Scenario Pathways */}
              <div className="space-y-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                  3 & 4. PRIMARY LEADING SIGNALS & SCENARIO PATHWAYS
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold text-olive-800 uppercase">BASELINE PATH</span>
                      <span className="text-[10px] font-mono text-muted-grey">Prob: 65%</span>
                    </div>
                    <h5 className="font-bold font-serif text-charcoal">Steady Growth & Disinflation</h5>
                    <p className="text-muted-grey text-[11px] leading-relaxed">
                      Crude stays bounded at $72-76/bbl; normal agricultural harvest anchors food prices; public infrastructure outlays sustain 7.0-7.3% GDP trajectory.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold text-[#8C6D23] uppercase">ADVERSE SHOCK</span>
                      <span className="text-[10px] font-mono text-muted-grey">Prob: 20%</span>
                    </div>
                    <h5 className="font-bold font-serif text-charcoal">Imported Energy Surge</h5>
                    <p className="text-muted-grey text-[11px] leading-relaxed">
                      Geopolitical escalations drive Brent past $95/bbl; rupee depreciates toward 86/USD; headline CPI rebounds to 5.2%, forcing delay in monetary policy rate cuts.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold text-olive-800 uppercase">UPSIDE BOOM</span>
                      <span className="text-[10px] font-mono text-muted-grey">Prob: 15%</span>
                    </div>
                    <h5 className="font-bold font-serif text-charcoal">Private Capex Resurgence</h5>
                    <p className="text-muted-grey text-[11px] leading-relaxed">
                      Private manufacturing greenfield investment accelerates past expectations; global central bank rate easing boosts emerging market capital inflows.
                    </p>
                  </div>
                </div>
              </div>

              {/* Question 5, 6 & 7 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    5 & 6. HISTORICAL BACKTESTING & STRUCTURAL BREAKS
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    Across 40 quarterly out-of-sample backtests, the ensemble maintained a directional accuracy of <strong>{modelObj.dirAcc}</strong> and an RMSE of <strong>{modelObj.rmse}</strong>, outperforming baseline univariate models.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    7. POLICY & CORPORATE PLANNING IMPLICATIONS
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    Provides monetary authorities with forward visibility to recalibrate stance before inflationary second-round effects solidify, and gives corporate treasuries benchmark borrowing rate expectations.
                  </p>
                </div>
              </div>
            </div>
          </DisclosureAccordion>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 3: ECONOMETRIC MODEL SPECIFICATIONS (PROGRESSIVE) */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <DisclosureAccordion
            title="Econometric Specifications, Hyperparameters & Backtest Audit"
            subtitle="Inspect objective loss functions, cross-validation protocols, and structural Bayesian priors."
            icon={ShieldAlert}
            badge="Layer 3 Econometrics"
            badgeColor="gold"
            defaultOpen={false}
          >
            <div className="space-y-4 pt-3 text-xs font-mono">
              <div className="bg-card p-4 rounded-xl border border-callout-amber-border space-y-2">
                <span className="text-[10px] font-bold text-callout-amber-text uppercase tracking-wider">
                  BAYESIAN VECTOR AUTOREGRESSION (B-VAR) STRUCTURAL SPECIFICATION
                </span>
                <p className="text-charcoal font-sans text-xs leading-relaxed">
                  The conditional macro vector Y_t = [GDP_t, CPI_t, Repo_t, USDINR_t, Oil_t] is modeled with Minnesota prior shrinkage:
                  <code className="block my-2 p-2 rounded-lg bg-pale-olive/60 font-mono text-[11px] text-deep-olive border border-soft-olive">
                    {"Y_t = c + A_1*Y_{t-1} + A_2*Y_{t-2} + ... + A_p*Y_{t-p} + e_t,  where e_t ~ N(0, Sigma)"}
                  </code>
                  Shrinkage hyperparameter lambda = 0.2; lag order p = 4 quarters selected via Bayesian Information Criterion (BIC).
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-soft-olive grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-muted-grey">Cross-Validation Method:</span>
                  <div className="font-bold text-charcoal mt-0.5">Expanding Window Walk-Forward (10 splits)</div>
                </div>
                <div>
                  <span className="text-muted-grey">Loss Metric:</span>
                  <div className="font-bold text-charcoal mt-0.5">Huber Loss (Robust to COVID-19 Outliers)</div>
                </div>
                <div>
                  <span className="text-muted-grey">Uncertainty Estimation:</span>
                  <div className="font-bold text-charcoal mt-0.5">Monte Carlo Posterior Sampling (B=2,000 draws)</div>
                </div>
                <div>
                  <span className="text-muted-grey">Diebold-Mariano Test:</span>
                  <div className="font-bold text-olive-800 mt-0.5">p &lt; 0.01 (Ensemble outperforms standard ARIMA)</div>
                </div>
              </div>
            </div>
          </DisclosureAccordion>
        </div>
      </div>
    </div>
  );
}
