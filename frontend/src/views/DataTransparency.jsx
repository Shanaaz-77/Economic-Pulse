import React, { useState } from 'react';
import { ShieldCheck, Database, GitBranch, ArrowRight, CheckCircle2, ChevronRight, Layers, FileText, RefreshCw, AlertCircle, Sparkles, Play, Check } from 'lucide-react';
import { DATA_METADATA_TABLE, DATA_VINTAGES } from '../data/modelMetrics';

const PIPELINE_STAGES = [
  {
    id: 'sources',
    name: 'DATA INGESTION',
    short: 'External Feeds',
    icon: Database,
    color: '#3F4A30',
    title: '1. External Data Sources & API Ingestion',
    desc: 'Automated ingestion pipeline pulling from official statistical agency endpoints.',
    details: [
      { key: 'Primary Providers', val: 'MoSPI (GDP, IIP), RBI (Monetary, WACR, Credit, FX), NSO (CPI), DGCI&S (Trade), NSE/BSE (Markets), CGA (Fiscal).' },
      { key: 'Ingestion Protocol', val: 'REST endpoints and webhooks scheduled with official press embargo release bulletins.' },
      { key: 'Provenance Stamping', val: 'Every observation is stamped with source URL, raw document hash, and UTC arrival timestamp.' }
    ]
  },
  {
    id: 'validation',
    name: 'VALIDATION',
    short: 'Cleaning & Anomaly Check',
    icon: ShieldCheck,
    color: '#687747',
    title: '2. Validation, Anomaly Detection & Cleaning',
    desc: 'Sanity checks against historical statistical bounds and structural schema constraints.',
    details: [
      { key: 'Outlier Testing', val: 'Z-score check against 10-year rolling variance bounds (threshold: |Z| > 3.5 flags manual inspection).' },
      { key: 'Schema Typing', val: 'Strict data contract typing (datetime format, unit scale, non-negative bounds for price indices).' },
      { key: 'Vintage Diffing', val: 'Automatic calculation against prior vintage values to track official data revisions.' }
    ]
  },
  {
    id: 'harmonisation',
    name: 'DATABASE & HARMONISATION',
    short: 'Alignment & Base Years',
    icon: RefreshCw,
    color: '#546237',
    title: '3. Database Storage & Frequency Harmonisation',
    desc: 'Standardizing disparate time frequencies and historical base-year splicing in PostgreSQL / TimescaleDB.',
    details: [
      { key: 'Frequency Alignment', val: 'Aggregation of high-frequency monthly series (CPI, IIP, Trade) to quarterly cadence for multi-variate modeling.' },
      { key: 'Base-Year Splicing', val: 'Splicing historical series (e.g. 2004-05 base to 2011-12 base) using geometric link factors.' },
      { key: 'Zero Synthetic Rule', val: 'Explicit missing/unavailable flags rendered when regional or district data is unobserved; zero fabrication.' }
    ]
  },
  {
    id: 'features',
    name: 'ECONOMIC ANALYSIS',
    short: 'Feature Engineering',
    icon: Layers,
    color: '#4A607A',
    title: '4. Economic Analysis & Feature Engineering',
    desc: 'Purged, embargoed feature calculation to prevent future data leakage.',
    details: [
      { key: 'Lag Structures', val: 'Lags t-1, t-2, t-4 (annual base), and t-12 (seasonal month) calculated strictly on historical vintages.' },
      { key: 'Cross-Indicator Terms', val: 'Real wage spread (Nominal wage growth minus CPI), Real repo rate (Repo minus core CPI), REER.' },
      { key: 'Rolling Volatility', val: '3-month and 12-month rolling standard deviations for commodity prices and exchange rates.' }
    ]
  },
  {
    id: 'model',
    name: 'ML / DL MODELS',
    short: 'Multi-Horizon Forecasts',
    icon: GitBranch,
    color: '#687747',
    title: '5. Machine Learning & Deep Learning Models',
    desc: 'Evaluating statistical baselines (ARIMA/VAR) alongside ML (XGBoost) and Deep Learning (TFT / LSTM).',
    details: [
      { key: 'Time-Aware Validation', val: 'Expanding window walk-forward validation (never random k-fold) to preserve chronological causality.' },
      { key: 'Target Variables', val: 'Real GDP Growth, CPI Headline Inflation, USD/INR Spot, and NIFTY 50 Benchmark Index.' },
      { key: 'Quantile Loss Interval', val: 'Produces P10, P50 (point), and P90 forecast fan cones reflecting horizon uncertainty.' }
    ]
  },
  {
    id: 'explainability',
    name: 'EXPLAINABLE AI',
    short: 'SHAP & LIME Attribution',
    icon: FileText,
    color: '#8A5A20',
    title: '6. Explainable AI (XAI) Attribution',
    desc: 'TreeSHAP & KernelSHAP decomposition explaining why predictions shifted.',
    details: [
      { key: 'Attribution Breakdown', val: 'Calculates the exact percentage share contributed by food prices, crude oil, policy rates, and CapEx.' },
      { key: 'Scientific Rule', val: 'Feature importance explicitly frames model association without making false causal claims.' },
      { key: 'XAI Architecture', val: 'Dedicated mathematical attribution engine (Not a conversational chatbot).' }
    ]
  },
  {
    id: 'user',
    name: 'DASHBOARDS',
    short: 'Economic Pulse UI',
    icon: CheckCircle2,
    color: '#3F4A30',
    title: '7. Macroeconomic & Market Dashboards',
    desc: 'Objective research platform aiding human comprehension without political scores.',
    details: [
      { key: 'Integrated UI', val: 'Connected views for Macroeconomic Pulse, Market Pulse, Relationship Explorer, and Scenario Lab.' },
      { key: 'Zero Political Scoring', val: 'No single "good/bad" score; encourages understanding complex macroeconomic trade-offs.' },
      { key: 'Evidence Mode', val: 'Researchers can inspect exact methodologies, data vintages, and confidence levels.' }
    ]
  }
];

export default function DataTransparency({ setCurrentTab, evidenceMode }) {
  const [activeStageId, setActiveStageId] = useState('sources');
  const [simulatingRefresh, setSimulatingRefresh] = useState(false);
  const [simStep, setSimStep] = useState(0);

  const activeStage = PIPELINE_STAGES.find(s => s.id === activeStageId) || PIPELINE_STAGES[0];

  const handleSimulateRefresh = () => {
    setSimulatingRefresh(true);
    setSimStep(1);
    setTimeout(() => setSimStep(2), 700);
    setTimeout(() => setSimStep(3), 1400);
    setTimeout(() => setSimStep(4), 2100);
    setTimeout(() => setSimStep(5), 2800);
    setTimeout(() => {
      setSimulatingRefresh(false);
      setSimStep(0);
    }, 3500);
  };

  return (
    <div className="space-y-8">
      {/* ── HEADER BANNER ── */}
      <div className="bg-white border border-[#E1E5D8] rounded-2xl p-6 md:p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <span className="px-3 py-1 rounded-full text-[11px] font-mono font-bold tracking-wider uppercase bg-[#F2F4EC] text-[#3F4A30] border border-[#CBD3BD]">
            DYNAMIC DATA ARCHITECTURE & TRANSPARENCY
          </span>
          <span className="text-xs font-mono text-[#74786E]">
            End-to-End Ingestion ➜ ML/DL ➜ XAI ➜ Dashboard
          </span>
        </div>

        <h1 className="text-2xl md:text-4xl font-serif font-bold text-[#3F4A30] tracking-tight mb-2">
          Data Architecture, Provenance & Transparency
        </h1>
        <p className="text-[#74786E] text-sm md:text-base max-w-3xl leading-relaxed">
          Full transparency into official statistical agency pipelines, frequency harmonisation,
          model retraining cycles, and verifiable data provenance.
        </p>

        <div className="mt-5 p-3.5 rounded-xl bg-[#FAF7F0] border border-[#E8DFC8] text-[#8A5A20] text-xs flex items-start space-x-3">
          <ShieldCheck className="w-4 h-4 text-[#A66B38] shrink-0 mt-0.5" />
          <div>
            <strong className="text-[#8A5A20]">DEMO DATA NOTICE:</strong> All current series are realistic synthetic demo datasets for research and prototyping. Replace with validated official MoSPI/RBI/PLFS feeds in production.
          </div>
        </div>
      </div>

      {/* ── INTERACTIVE DYNAMIC DATA PIPELINE SIMULATOR ── */}
      <div className="bg-white rounded-2xl border border-[#E1E5D8] p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E1E5D8]">
          <div>
            <div className="text-xs font-mono font-bold uppercase text-[#687747] flex items-center space-x-1.5">
              <Sparkles className="w-4 h-4 text-[#687747]" />
              <span>DYNAMIC RECALCULATION ENGINE</span>
            </div>
            <h2 className="text-lg font-serif font-bold text-[#3F4A30] mt-1">
              Live Data Arrival & Pipeline Propagation Simulation
            </h2>
          </div>

          <button
            onClick={handleSimulateRefresh}
            disabled={simulatingRefresh}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition ${
              simulatingRefresh
                ? 'bg-[#F2F4EC] text-[#74786E] cursor-not-allowed border border-[#CBD3BD]'
                : 'bg-[#687747] hover:bg-[#546237] text-white shadow-sm'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${simulatingRefresh ? 'animate-spin' : ''}`} />
            <span>{simulatingRefresh ? 'Propagating Pipeline…' : 'Simulate New Data Arrival'}</span>
          </button>
        </div>

        {/* Visual Pipeline Flow Diagram */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {[
            { step: 1, label: '1. New Data Ingestion', desc: 'MoSPI / RBI API push received' },
            { step: 2, label: '2. Reprocess & Clean', desc: 'Z-score & schema validation' },
            { step: 3, label: '3. Recalculate Metrics', desc: 'Lag terms & time-series update' },
            { step: 4, label: '4. Reforecast Models', desc: 'TFT / XGBoost quantile update' },
            { step: 5, label: '5. Refresh Dashboard', desc: 'Real-time UI component sync' }
          ].map((st) => {
            const isCurrent = simStep === st.step;
            const isCompleted = simStep > st.step || (!simulatingRefresh && simStep === 0);

            return (
              <div
                key={st.step}
                className={`p-3.5 rounded-xl border text-xs space-y-1 transition-all duration-300 ${
                  isCurrent
                    ? 'bg-[#F2F4EC] border-[#687747] ring-2 ring-[#687747]/20 shadow-sm scale-102'
                    : isCompleted
                      ? 'bg-white border-[#E1E5D8] text-[#292D27]'
                      : 'bg-[#F2F4EC]/50 border-[#E1E5D8] text-[#74786E]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[10px] text-[#3F4A30] uppercase">Step {st.step}</span>
                  {isCompleted && <Check className="w-3.5 h-3.5 text-[#687747]" />}
                </div>
                <div className="font-bold text-[#292D27]">{st.label}</div>
                <p className="text-[11px] text-[#74786E] leading-tight">{st.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 7-STAGE PIPELINE ARCHITECTURE INSPECTOR ── */}
      <div className="bg-white rounded-2xl border border-[#E1E5D8] p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-[#E1E5D8]">
          <div>
            <div className="text-xs font-mono font-bold uppercase text-[#687747]">END-TO-END ARCHITECTURE SPECIFICATION</div>
            <h3 className="text-lg font-serif font-bold text-[#3F4A30] mt-0.5">
              Click Any Pipeline Stage to Inspect Methodology
            </h3>
          </div>
        </div>

        {/* Stage Tabs Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {PIPELINE_STAGES.map((st, i) => {
            const isSelected = activeStageId === st.id;
            const Icon = st.icon;
            return (
              <button
                key={st.id}
                onClick={() => setActiveStageId(st.id)}
                className={`p-3 rounded-xl border text-left transition flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[#3F4A30] text-white border-[#3F4A30] shadow-sm ring-2 ring-[#687747]/30'
                    : 'bg-[#F2F4EC]/60 hover:bg-[#F2F4EC] border-[#E1E5D8] text-[#292D27]'
                }`}
              >
                <div>
                  <div className={`text-[9px] font-mono font-bold uppercase ${isSelected ? 'text-[#CBD3BD]' : 'text-[#74786E]'}`}>Step {i + 1}</div>
                  <div className="font-serif font-bold text-xs mt-0.5 leading-snug">{st.name}</div>
                </div>
                <div className="mt-2 flex items-center space-x-1.5 text-[10px] font-mono" style={{ color: isSelected ? '#CBD3BD' : st.color }}>
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{st.short}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Stage Detail Panel */}
        <div className="p-5 rounded-xl border border-[#E1E5D8] bg-[#F2F4EC] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E1E5D8]">
            <div>
              <span className="text-[10px] font-mono font-bold uppercase text-[#687747]">INSPECTING STAGE METHODOLOGY</span>
              <h4 className="text-base font-bold font-serif text-[#3F4A30] mt-0.5">{activeStage.title}</h4>
            </div>
            <span className="text-xs font-mono bg-white text-[#555C4F] px-3 py-1 rounded border border-[#CBD3BD]">
              {activeStage.desc}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {activeStage.details.map((d, idx) => (
              <div key={idx} className="p-3 bg-white rounded-lg border border-[#CBD3BD] space-y-1">
                <span className="font-mono font-bold text-[#3F4A30] uppercase text-[10px]">{d.key}</span>
                <p className="text-[#555C4F] leading-relaxed">{d.val}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── OFFICIAL DATA REGISTRY & METADATA TABLE ── */}
      <div className="bg-white rounded-2xl border border-[#E1E5D8] p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#E1E5D8]">
          <div>
            <div className="text-xs font-mono font-bold uppercase text-[#74786E]">OFFICIAL INDICATOR REGISTRY</div>
            <h3 className="text-lg font-serif font-bold text-[#3F4A30]">Verified Statistical Agency Metadata & Vintages</h3>
          </div>
          <span className="text-[10px] font-mono uppercase bg-[#F2F4EC] text-[#3F4A30] px-2.5 py-1 rounded border border-[#CBD3BD] font-bold self-start sm:self-auto">
            100% Traceable Metadata
          </span>
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#3F4A30] text-white font-mono text-[11px]">
                <th className="p-3">Indicator</th>
                <th className="p-3">Source Agency</th>
                <th className="p-3">Frequency</th>
                <th className="p-3">Unit</th>
                <th className="p-3">Revision Status</th>
                <th className="p-3">Coverage Window</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E5D8]">
              {DATA_METADATA_TABLE.map((row, idx) => (
                <tr key={idx} className="hover:bg-[#F2F4EC]/60 transition">
                  <td className="p-3 font-bold text-[#292D27] font-serif">{row.indicator}</td>
                  <td className="p-3 text-[#555C4F]">{row.source}</td>
                  <td className="p-3 font-mono text-[#74786E]">{row.frequency}</td>
                  <td className="p-3 font-mono text-[#74786E]">{row.unit}</td>
                  <td className="p-3 font-mono text-[#546237] font-bold">
                    <span className="bg-[#F2F4EC] px-2 py-0.5 rounded border border-[#CBD3BD]">
                      {row.revisionStatus}
                    </span>
                  </td>
                  <td className="p-3 font-mono text-[#74786E]">{row.coverage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
