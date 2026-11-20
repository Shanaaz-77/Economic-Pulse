import React, { useState } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, LineChart, Line, XAxis, YAxis, Tooltip,
  CartesianGrid, Legend, ReferenceLine
} from 'recharts';
import {
  GitBranch, ShieldAlert, ArrowRight, Info, CheckCircle2, AlertTriangle,
  TrendingUp, TrendingDown, Cpu, Sliders, Layers, RefreshCw, BarChart3,
  ExternalLink, ChevronRight, Zap, Eye, DollarSign, Activity
} from 'lucide-react';
import {
  GDP_FORECAST_DATA,
  CPI_FORECAST_DATA,
  USDINR_FORECAST_DATA,
  NIFTY_FORECAST_DATA,
  MACRO_ECOSYSTEM_CATEGORIES,
  GROWTH_VS_INFLATION_TIMELINE,
  TRANSMISSION_REGIMES
} from '../data/forecastingData';
import { MODEL_BENCHMARK_MATRIX } from '../data/modelMetrics';
import useThemeColors from '../hooks/useThemeColors';

const MODEL_META = {
  tft: { name: 'Temporal Fusion Transformer (TFT)', shortName: 'TFT Attention (DL)', type: 'Deep Learning', color: '#687747', description: 'Multi-horizon self-attention architecture with interpretable feature weights and quantile prediction intervals.' },
  xgb: { name: 'XGBoost Regressor', shortName: 'XGBoost (ML)', type: 'Machine Learning', color: '#3F4A30', description: 'Gradient boosted decision trees optimized for non-linear macroeconomic tabular feature interactions.' },
  rf: { name: 'Random Forest Regressor', shortName: 'Random Forest (ML)', type: 'Machine Learning', color: '#546237', description: 'Ensemble bagging trees with high tabular stability and TreeSHAP explainability.' },
  lstm: { name: 'LSTM Recurrent Network', shortName: 'LSTM Recurrent (DL)', type: 'Deep Learning', color: '#4A607A', description: 'Sequential memory network capturing persistent multi-quarter temporal momentum and lag structures.' },
  arima: { name: 'ARIMA / VAR Baseline', shortName: 'ARIMA/VAR (Statistical)', type: 'Statistical Baseline', color: '#858E77', description: 'Linear autoregressive integrated benchmark with classical lag differencing.' }
};

const CustomForecastTooltip = ({ active, payload, label, unit }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-[#E1E5D8] rounded-xl p-3.5 min-w-[200px] shadow-lg">
      <div className="text-[11px] font-mono text-[#74786E] mb-2 border-b border-[#E1E5D8] pb-1 flex items-center justify-between">
        <span>{label}</span>
        {label?.includes('(F)') && <span className="text-[#8A5A20] text-[9px] font-bold uppercase tracking-wider bg-[#FAF7F0] px-1.5 py-0.5 rounded border border-[#E8DFC8]">Forecast Horizon</span>}
      </div>
      {payload.filter(e => e.value != null && !e.name.includes('Bound')).map((entry, i) => (
        <div key={i} className="flex items-center justify-between space-x-3 text-xs mb-1">
          <span style={{ color: entry.color || '#687747' }} className="font-medium text-[11px]">{entry.name}</span>
          <span className="font-bold text-[#292D27] font-mono">
            {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value} {unit}
          </span>
        </div>
      ))}
      {payload.find(e => e.dataKey === 'lower80') && payload.find(e => e.dataKey === 'upper80') && (
        <div className="mt-2 pt-1.5 border-t border-[#E1E5D8] text-[10px] font-mono text-[#74786E] flex items-center justify-between">
          <span>80% Interval:</span>
          <span className="text-[#687747] font-bold">
            {payload.find(e => e.dataKey === 'lower80')?.value?.toLocaleString()} – {payload.find(e => e.dataKey === 'upper80')?.value?.toLocaleString()} {unit}
          </span>
        </div>
      )}
    </div>
  );
};

export default function ForecastView({ setCurrentTab, evidenceMode }) {
  // Target 1: GDP, Target 2: CPI Inflation, Target 3: USD/INR, Target 4: NIFTY 50
  const [selectedTarget, setSelectedTarget] = useState('gdp');
  const [selectedModel, setSelectedModel] = useState('tft');
  const [selectedHorizon, setSelectedHorizon] = useState('4Q');
  const [benchmarkFilter, setBenchmarkFilter] = useState('all');
  const [selectedRegime, setSelectedRegime] = useState('inflation_market');
  const [showAlternativeModels, setShowAlternativeModels] = useState(false);

  // Map target data
  const targetMap = {
    gdp: GDP_FORECAST_DATA,
    cpi: CPI_FORECAST_DATA,
    usdinr: USDINR_FORECAST_DATA,
    nifty: NIFTY_FORECAST_DATA
  };

  const activeTargetData = targetMap[selectedTarget] || GDP_FORECAST_DATA;
  const modelMeta = MODEL_META[selectedModel] || MODEL_META.tft;
  const currentHorizonObj = activeTargetData.horizons.find(h => h.id === selectedHorizon) || activeTargetData.horizons[2];

  // Target theme styling
  const getTargetTheme = () => {
    switch (selectedTarget) {
      case 'gdp':
        return {
          primary: '#687747',
          accentText: '#414B32',
          tag: 'REAL ECONOMY — OUTPUT & ACTIVITY'
        };
      case 'cpi':
        return {
          primary: '#A66B38',
          accentText: '#7A4A20',
          tag: 'PRICES & PURCHASING POWER'
        };
      case 'usdinr':
        return {
          primary: '#4A607A',
          accentText: '#324559',
          tag: 'FOREIGN EXCHANGE — USD / INR SPOT'
        };
      case 'nifty':
        return {
          primary: '#3F4A30',
          accentText: '#292D27',
          tag: 'FINANCIAL MARKETS — NIFTY 50 BENCHMARK'
        };
      default:
        return {
          primary: '#687747',
          accentText: '#414B32',
          tag: 'REAL ECONOMY'
        };
    }
  };

  const targetTheme = getTargetTheme();

  return (
    <div className="space-y-8">
      {/* ── 1. HERO FORECAST CENTER HEADER ── */}
      <div className="bg-white border border-[#E1E5D8] rounded-2xl p-6 md:p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center space-x-2">
            <span className="text-[10px] font-mono uppercase px-2.5 py-1 rounded-full font-bold bg-[#FAF7F0] text-[#8A5A20] border border-[#E8DFC8]">
              MODEL ESTIMATE – NOT CERTAIN
            </span>
            <span className="text-[10px] font-mono text-[#74786E] hidden sm:inline">
              Time-Aware Out-of-Sample Machine Learning & Deep Learning
            </span>
          </div>
          <div className="text-xs font-mono text-[#74786E]">
            Architecture: <strong className="text-[#3F4A30]">Temporal Fusion Transformer & Tree Ensembles</strong>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <div className="text-[11px] font-mono font-bold uppercase tracking-wider mb-1" style={{ color: targetTheme.primary }}>
              {targetTheme.tag}
            </div>
            <h1 className="text-3xl md:text-4xl font-serif font-bold text-[#3F4A30] tracking-tight">
              Macroeconomic & Market Forecast Engine
            </h1>
            <p className="text-[#74786E] text-sm mt-2 max-w-3xl leading-relaxed">
              Multi-target forecasting connecting the real economy (<strong className="text-[#292D27]">GDP Growth</strong>, <strong className="text-[#292D27]">CPI Inflation</strong>) and financial markets (<strong className="text-[#292D27]">USD/INR</strong>, <strong className="text-[#292D27]">NIFTY 50</strong>) with transparent uncertainty ranges and feature explainability.
            </p>
          </div>
        </div>
      </div>

      {/* ── 2. TARGET SELECTION BAR (4 CORE TARGETS) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { id: 'gdp', name: 'Real GDP Growth', value: '7.4%', point: '7.9%', unit: '% YoY', tag: 'Output & Real Growth', color: '#687747' },
          { id: 'cpi', name: 'CPI Inflation Rate', value: '3.8%', point: '4.7%', unit: '% YoY', tag: 'Prices & Costs', color: '#A66B38' },
          { id: 'usdinr', name: 'USD / INR Currency', value: '₹84.15', point: '₹85.30', unit: 'Spot ₹/$', tag: 'Exchange Rate', color: '#4A607A' },
          { id: 'nifty', name: 'NIFTY 50 Benchmark', value: '25,420', point: '27,800', unit: 'Index Pts', tag: 'Financial Markets', color: '#3F4A30' }
        ].map(t => {
          const isSelected = selectedTarget === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSelectedTarget(t.id)}
              className={`p-4 rounded-xl border text-left transition ${
                isSelected
                  ? 'bg-white border-2 shadow-md ring-2 ring-[#687747]/20'
                  : 'bg-[#F2F4EC]/60 border-[#E1E5D8] hover:bg-white hover:border-[#CBD3BD]'
              }`}
              style={isSelected ? { borderColor: t.color } : {}}
            >
              <div className="text-[10px] font-mono font-bold uppercase text-[#74786E]">{t.tag}</div>
              <div className="text-sm font-bold text-[#292D27] mt-0.5">{t.name}</div>
              <div className="flex items-baseline justify-between mt-2 pt-2 border-t border-[#E1E5D8]">
                <div>
                  <span className="text-[10px] font-mono text-[#74786E] block">Now:</span>
                  <span className="text-base font-bold font-mono text-[#292D27]">{t.value}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-mono text-[#74786E] block">4Q Forecast:</span>
                  <span className="text-base font-bold font-mono" style={{ color: t.color }}>{t.point}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* ── 3. MAIN FORECAST CHART & UNCERTAINTY FAN ── */}
      <div className="bg-white rounded-2xl border border-[#E1E5D8] p-6 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E1E5D8]">
          <div>
            <div className="flex items-center space-x-2 text-xs font-mono uppercase font-bold" style={{ color: targetTheme.primary }}>
              <GitBranch className="w-4 h-4" />
              <span>{activeTargetData.targetName} — PROJECTION CONE</span>
            </div>
            <h2 className="text-xl font-serif font-bold text-[#3F4A30] mt-1">
              Historical Observation ➜ Model ➜ Forecast Fan
            </h2>
            <p className="text-xs text-[#74786E] mt-0.5">
              Shaded fan charts reflect 80% (pale olive tint) and 95% (soft olive grey) conditional uncertainty bounds.
            </p>
          </div>

          {/* Model & Horizon Selectors */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-[#F2F4EC] p-1 rounded-xl border border-[#E1E5D8]">
              {['tft', 'xgb', 'lstm', 'arima'].map(m => (
                <button
                  key={m}
                  onClick={() => setSelectedModel(m)}
                  className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg transition ${
                    selectedModel === m
                      ? 'bg-[#3F4A30] text-white shadow-sm'
                      : 'text-[#74786E] hover:text-[#292D27]'
                  }`}
                >
                  {m.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="flex items-center bg-[#F2F4EC] p-1 rounded-xl border border-[#E1E5D8]">
              {activeTargetData.horizons.map(h => (
                <button
                  key={h.id}
                  onClick={() => setSelectedHorizon(h.id)}
                  className={`px-2.5 py-1 text-xs font-mono font-bold rounded-lg transition ${
                    selectedHorizon === h.id
                      ? 'bg-[#687747] text-white shadow-sm'
                      : 'text-[#74786E] hover:text-[#292D27]'
                  }`}
                >
                  {h.id}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Selected Horizon Point Estimate Banner */}
        <div className="p-4 rounded-xl bg-[#F2F4EC] border border-[#E1E5D8] flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-[10px] font-mono uppercase text-[#74786E] block">Selected Horizon:</span>
            <span className="text-sm font-bold text-[#292D27]">{currentHorizonObj.label}</span>
          </div>
          <div>
            <span className="text-[10px] font-mono uppercase text-[#74786E] block">Point Estimate:</span>
            <span className="text-xl font-bold font-mono" style={{ color: targetTheme.primary }}>
              {currentHorizonObj.point.toLocaleString()} {activeTargetData.unit}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-mono uppercase text-[#74786E] block">80% Expected Range:</span>
            <span className="text-sm font-bold font-mono text-[#3F4A30] bg-white px-2.5 py-0.5 rounded border border-[#CBD3BD]">
              {currentHorizonObj.range80}
            </span>
          </div>
          <div>
            <span className="text-[10px] font-mono uppercase text-[#74786E] block">Uncertainty Confidence:</span>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-white text-[#555C4F] border border-[#E1E5D8]">
              {currentHorizonObj.confidence}
            </span>
          </div>
        </div>

        {/* Recharts Area / Fan Chart */}
        <div className="h-80 w-full min-w-0 overflow-hidden relative pt-2">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={activeTargetData.timeSeries} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
              <defs>
                <linearGradient id="fan95" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#CBD3BD" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#CBD3BD" stopOpacity={0.10} />
                </linearGradient>
                <linearGradient id="fan80" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#687747" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#687747" stopOpacity={0.08} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E1E5D8" />
              <XAxis dataKey="period" tick={{ fontSize: 10, fontFamily: 'JetBrains Mono', fill: '#74786E' }} stroke="#CBD3BD" />
              <YAxis width={45} domain={['auto', 'auto']} tick={{ fontSize: 10, fontFamily: 'JetBrains Mono', fill: '#74786E' }} stroke="#CBD3BD" />
              <Tooltip content={<CustomForecastTooltip unit={activeTargetData.unit} />} />
              <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', color: '#292D27' }} />

              <ReferenceLine x="2026 Q2" stroke="#A66B38" strokeDasharray="3 3" label={{ value: 'NOW (Forecast Origin)', fill: '#A66B38', fontSize: 10, position: 'top' }} />

              {/* 95% Confidence Interval */}
              <Area type="monotone" dataKey="upper95" name="95% Upper Bound" stroke="none" fill="url(#fan95)" />
              <Area type="monotone" dataKey="lower95" name="95% Lower Bound" stroke="none" fill="#ffffff" />

              {/* 80% Confidence Interval */}
              <Area type="monotone" dataKey="upper80" name="80% Upper Bound" stroke="none" fill="url(#fan80)" />
              <Area type="monotone" dataKey="lower80" name="80% Lower Bound" stroke="none" fill="#ffffff" />

              {/* Historical Observed Series */}
              <Line type="monotone" dataKey="actual" name="Historical Observed" stroke="#3F4A30" strokeWidth={3} dot={{ r: 3, fill: '#3F4A30' }} />

              {/* Forecast Point Estimate */}
              <Line type="monotone" dataKey="forecast" name={`${modelMeta.shortName} Forecast`} stroke={modelMeta.color} strokeWidth={3} strokeDasharray="4 4" dot={{ r: 4, fill: modelMeta.color }} activeDot={{ r: 6 }} />

              {/* Model Comparisons */}
              <Line type="monotone" dataKey="arima" name="ARIMA/VAR Baseline" stroke="#858E77" strokeWidth={1.5} strokeDasharray="2 2" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Narrative & Explanation Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 bg-[#F2F4EC] rounded-xl border border-[#E1E5D8] text-xs space-y-2">
            <strong className="text-[#3F4A30] font-bold block text-sm">Model Estimate Summary:</strong>
            <p className="text-[#555C4F] leading-relaxed">{activeTargetData.explanation.what}</p>
            <p className="text-[#555C4F] leading-relaxed">{activeTargetData.explanation.why}</p>
          </div>
          <div className="p-4 bg-[#FAF7F0] rounded-xl border border-[#E8DFC8] text-xs space-y-2">
            <strong className="text-[#8A5A20] font-bold block text-sm">Uncertainty & Caveats:</strong>
            <p className="text-[#555C4F] leading-relaxed">{activeTargetData.explanation.soWhat}</p>
            <p className="text-[#8A5A20] italic font-mono text-[11px]">{activeTargetData.explanation.caveat}</p>
          </div>
        </div>
      </div>

      {/* ── 4. SHAP EXPLAINABILITY PREVIEW BRIDGE ── */}
      <div className="bg-white rounded-2xl border border-[#E1E5D8] p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#E1E5D8]">
          <div>
            <div className="text-xs font-mono uppercase font-bold text-[#687747] flex items-center space-x-1.5">
              <Cpu className="w-4 h-4" />
              <span>EXPLAINABLE AI (XAI) ATTRIBUTION</span>
            </div>
            <h3 className="text-lg font-serif font-bold text-[#3F4A30] mt-1">
              Top Predictive Features Driving {activeTargetData.shortName}
            </h3>
          </div>
          <button
            onClick={() => setCurrentTab('insights')}
            className="text-xs font-semibold text-[#687747] hover:text-[#3F4A30] flex items-center space-x-1"
          >
            <span>Open Deep SHAP View</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-3 pt-2">
          {activeTargetData.shapAttributions.map((attr, idx) => (
            <div key={idx} className="p-3 bg-[#F2F4EC] rounded-xl border border-[#E1E5D8] text-xs space-y-1">
              <div className="flex items-center justify-between font-mono">
                <span className="font-bold text-[#292D27]">{attr.feature}</span>
                <span className={attr.direction === 'upward' ? 'text-[#546237] font-bold' : 'text-[#A66B38] font-bold'}>
                  {attr.contribution > 0 ? '+' : ''}{attr.contribution} ({attr.percentage})
                </span>
              </div>
              <div className="w-full bg-[#E1E5D8] rounded-full h-2 overflow-hidden">
                <div
                  className={`h-full rounded-full ${attr.direction === 'upward' ? 'bg-[#687747]' : 'bg-[#A66B38]'}`}
                  style={{ width: attr.percentage }}
                />
              </div>
              <p className="text-[11px] text-[#74786E] leading-tight pt-0.5">{attr.details}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── FOOTER BRIDGE ── */}
      <div className="bg-[#3F4A30] text-white p-6 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#CBD3BD]">
            WHAT-IF SIMULATION
          </span>
          <h3 className="text-lg font-serif font-bold mt-1 text-white">
            Simulate Macro Shocks in Policy Lab
          </h3>
          <p className="text-xs text-[#BAC4AB] mt-0.5 max-w-xl">
            Test how unexpected interest rate changes, rupee depreciation, or inflation spikes alter these forecasts.
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          <button
            onClick={() => setCurrentTab('policy')}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-white text-[#3F4A30] hover:bg-[#F2F4EC] transition flex items-center space-x-2"
          >
            <span>Open Scenario Simulator</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentTab('insights')}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#51603F] hover:bg-[#5C6D47] text-white transition"
          >
            <span>Explainable AI</span>
          </button>
        </div>
      </div>
    </div>
  );
}
