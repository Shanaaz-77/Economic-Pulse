import React, { useState } from 'react';
import { RefreshCw, AlertTriangle, CheckCircle2, ShieldCheck, ArrowRight, Activity, GitBranch, Bell, Eye } from 'lucide-react';

const ADAPTIVE_STAGES = [
  { step: '1. DATA INGESTION', title: 'New Release Arrival', desc: 'Real-time or monthly data release bulletins ingested into immutable vintage store.', status: 'Active' },
  { step: '2. OUTLIER SCREENING', title: 'Quality Assurance', desc: 'Automated distribution tests check whether observations fall outside 3.5σ bounds.', status: 'Passing' },
  { step: '3. DRIFT MONITORING', title: 'Concept Drift Test', desc: 'Page-Hinkley and Kolmogorov-Smirnov statistical tests on feature relationships.', status: 'Alert Flagged' },
  { step: '4. VALIDATION', title: 'Holdout Verification', desc: 'Verifies whether divergence is noisy transitory variance or persistent structural shift.', status: 'Under Review' },
  { step: '5. RECALIBRATION', title: 'Targeted Re-estimation', desc: 'Recalibrates coefficient weights or retrains trees on post-break regime window.', status: 'Pending Approval' },
  { step: '6. CONTINUOUS MONITOR', title: 'Post-Deploy Feedback', desc: 'Resumes 24/7 telemetry monitoring on live forecast accuracy and empirical coverage.', status: 'Standing Loop' }
];

export default function AdaptiveEngine({ setCurrentTab, evidenceMode }) {
  const [selectedProtocol, setSelectedProtocol] = useState('review');
  const [activeStageIdx, setActiveStageIdx] = useState(2);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#E1E5D8] rounded-2xl p-6 md:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono font-bold uppercase tracking-wider text-[#687747]">
            <RefreshCw className="w-4 h-4 animate-spin" style={{ animationDuration: '8s' }} />
            <span>ADAPTIVE MACROECONOMIC ENGINE & CONTINUOUS LEARNING</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold text-[#3F4A30] mt-1">
            THE ECONOMY CHANGES. THE MODEL MUST TOO.
          </h1>
          <p className="text-sm text-[#74786E] mt-1 max-w-2xl leading-relaxed">
            Economic relationships evolve across policy regimes, technological shifts, and supply shocks. The adaptive engine detects concept drift and structural breaks.
          </p>
        </div>

        <div className="bg-[#F2F4EC] p-4 rounded-xl border border-[#CBD3BD] text-xs text-[#292D27] max-w-sm shrink-0">
          <strong className="text-[#3F4A30] font-mono block mb-1">CONTINUOUS LEARNING STANDARD:</strong>
          The system distinguishes a <strong>possible structural break</strong> from a <strong>validated structural break</strong> before permitting automatic model recalibration.
        </div>
      </div>

      {/* Live Structural Break Alert Banner */}
      <div className="bg-[#FAF7F0] rounded-2xl border-2 border-[#E8DFC8] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E8DFC8]">
          <div className="flex items-center space-x-2 text-[#8A5A20] font-serif font-bold text-base">
            <AlertTriangle className="w-5 h-5 text-[#A66B38] shrink-0" />
            <span>SIMULATED SYSTEM ALERT: POTENTIAL STRUCTURAL CHANGE DETECTED</span>
          </div>
          <div className="flex items-center space-x-2 font-mono text-xs">
            <span className="w-2 h-2 rounded-full bg-[#A66B38] animate-ping" />
            <span className="bg-[#FAF1DC] text-[#7A4A20] px-2.5 py-0.5 rounded-full font-bold border border-[#E8DFC8]">
              Status: Active Monitoring
            </span>
          </div>
        </div>

        <p className="text-xs text-[#555C4F] leading-relaxed font-sans font-medium">
          “The statistical relationship between the central bank policy repo rate and commercial bank credit growth has decoupled compared with the historical baseline (2018–2023). Empirical verification is required before treating this as a permanent economic regime shift.”
        </p>

        {/* Structural Comparison Period A vs Period B */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
          <div className="bg-white p-4 rounded-xl border border-[#CBD3BD] space-y-1">
            <span className="font-mono font-bold text-[#74786E] text-[10px] uppercase">
              PERIOD A — HISTORICAL BENCHMARK (2018–2023)
            </span>
            <div className="font-serif font-bold text-[#292D27] text-sm">High Monetary Elasticity</div>
            <p className="text-[11px] text-[#74786E] leading-relaxed mt-1">
              A +50 bps rate hike historically translated to a -1.8% cooling in commercial credit expansion within 4 quarters, as commercial banks passed through deposit costs directly.
            </p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-[#E8DFC8] space-y-1 ring-1 ring-[#8A5A20]/20">
            <span className="font-mono font-bold text-[#8A5A20] text-[10px] uppercase">
              PERIOD B — CURRENT REGIME (2024–2026)
            </span>
            <div className="font-serif font-bold text-[#292D27] text-sm">Decoupled Bank Credit Transmission</div>
            <p className="text-[11px] text-[#74786E] leading-relaxed mt-1">
              Substantial corporate de-leveraging, high domestic mutual fund retail inflows, and digital lending channels lowered credit sensitivity to rate changes to only -0.6%.
            </p>
          </div>
        </div>

        {/* Protocol Protocol Strip */}
        <div className="bg-[#3F4A30] text-[#CBD3BD] p-3.5 rounded-xl font-mono text-xs flex flex-wrap items-center justify-between gap-2 shadow-sm">
          <span className="text-white font-bold">DECISION PROTOCOL:</span>
          <span className="text-[#BAC4AB]">
            Possible Break Detected → Statistical Holdout Test → Compare Candidate Models → Re-estimate Elasticity → Recalibrate only if validated
          </span>
        </div>
      </div>

      {/* Continuous Loop Architecture */}
      <div className="bg-white border border-[#E1E5D8] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#E1E5D8]">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#74786E] mb-0.5">CONTINUOUS RE-CALIBRATION PIPELINE</div>
            <h2 className="text-lg font-bold font-serif text-[#3F4A30]">
              The 6-Stage Adaptive Monitoring Architecture
            </h2>
          </div>
          <span className="text-[10px] font-mono uppercase bg-[#F2F4EC] text-[#555C4F] px-2.5 py-1 rounded border border-[#E1E5D8]">
            Click Stage to Inspect
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
          {ADAPTIVE_STAGES.map((st, i) => {
            const isSelected = activeStageIdx === i;
            return (
              <button
                key={i}
                onClick={() => setActiveStageIdx(i)}
                className={`p-3 rounded-xl border text-left transition flex flex-col justify-between ${
                  isSelected
                    ? 'bg-[#3F4A30] text-white border-[#3F4A30] shadow-sm ring-2 ring-[#687747]/30'
                    : 'bg-[#F2F4EC]/60 hover:bg-[#F2F4EC] border-[#E1E5D8] text-[#292D27]'
                }`}
              >
                <div>
                  <div className={`text-[9px] font-mono font-bold uppercase ${isSelected ? 'text-[#CBD3BD]' : 'text-[#74786E]'}`}>{st.step}</div>
                  <div className="font-serif font-bold text-xs mt-1 leading-snug">{st.title}</div>
                </div>
                <div className="mt-3 pt-2 border-t border-[#E1E5D8] flex items-center justify-between text-[10px] font-mono">
                  <span className={isSelected ? 'text-[#CBD3BD]' : 'text-[#74786E]'}>{st.status}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Stage Detail */}
        {(() => {
          const st = ADAPTIVE_STAGES[activeStageIdx];
          return (
            <div className="p-4 rounded-xl border border-[#E1E5D8] bg-[#F2F4EC] text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-serif font-bold text-[#3F4A30]">{st.step}: {st.title}</span>
                <span className="font-mono text-[#546237] bg-white border border-[#CBD3BD] px-2 py-0.5 rounded text-[10px] font-bold">
                  Status: {st.status}
                </span>
              </div>
              <p className="text-[#555C4F] leading-relaxed">{st.desc}</p>
            </div>
          );
        })()}
      </div>

      {/* Complete Journey Summary */}
      <div className="bg-[#3F4A30] text-white p-7 rounded-2xl border border-[#51603F] space-y-4 text-center shadow-sm">
        <h2 className="text-2xl font-serif font-bold text-white">
          Complete Economic Evidence Journey
        </h2>
        <p className="text-xs text-[#CBD3BD] max-w-2xl mx-auto leading-relaxed">
          You have navigated the complete ten-dimension Economic Pulse evidence pipeline — from real-time landing cards, indicator divergence exploration, SHAP explainability, claim check evidence analysis, geographic drill-downs, policy trade-off simulations, inclusive growth metrics, dual-target GDP and CPI forecasts, data vintage registries, to continuous adaptive monitoring.
        </p>
        <p className="text-sm font-serif italic text-white/90 pt-1">
          “Economic Pulse informed your understanding without dictating what political conclusion you should reach.”
        </p>
        <div className="pt-2">
          <button
            onClick={() => setCurrentTab('pulse')}
            className="inline-flex items-center space-x-2 bg-white hover:bg-[#F2F4EC] text-[#3F4A30] px-6 py-3 rounded-xl text-xs font-semibold transition shadow-sm"
          >
            <Activity className="w-4 h-4" />
            <span>Return to Economic Pulse Landing</span>
          </button>
        </div>
      </div>
    </div>
  );
}
