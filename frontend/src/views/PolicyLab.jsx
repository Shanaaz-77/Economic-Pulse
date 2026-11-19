import React, { useState } from 'react';
import { Sliders, ShieldAlert, ArrowRight, AlertTriangle, ChevronDown, CheckCircle2, RefreshCw, Zap, Sparkles, HelpCircle } from 'lucide-react';
import TransmissionFlow from '../components/TransmissionFlow';
import { POLICY_SCENARIOS } from '../data/policyScenarios';

const SCENARIO_KEYS = [
  { id: 'rupee_depreciation', label: '1. Rupee Depreciates 5%', icon: '💵', tag: 'Currency & External' },
  { id: 'inflation_surge', label: '2. Inflation Rises 1.0%', icon: '📈', tag: 'Prices & Costs' },
  { id: 'interest_rate_hike', label: '3. Repo Rate Hiked 0.5%', icon: '🏛️', tag: 'Monetary Policy' },
  { id: 'gdp_slowdown', label: '4. GDP Growth Slows 1.0%', icon: '📉', tag: 'Real Output' }
];

const MAGNITUDES = [
  { label: 'Mild (0.5x)', scale: 0.5, desc: 'Moderate shock' },
  { label: 'Base Shock (1.0x)', scale: 1.0, desc: 'Standard simulated shock' },
  { label: 'Severe (1.5x)', scale: 1.5, desc: 'Stress test shock' }
];

export default function PolicyLab({ setCurrentTab, evidenceMode }) {
  const [selectedScenarioKey, setSelectedScenarioKey] = useState('rupee_depreciation');
  const [magnitudeIndex, setMagnitudeIndex] = useState(1); // 1.0x baseline
  const [showAssumptions, setShowAssumptions] = useState(false);
  const [showCounterEffects, setShowCounterEffects] = useState(true);

  const scenarioObj = POLICY_SCENARIOS[selectedScenarioKey] || POLICY_SCENARIOS.rupee_depreciation;
  const currentMagnitude = MAGNITUDES[magnitudeIndex];

  return (
    <div className="space-y-8">
      {/* ── TOP EDITORIAL HEADER ── */}
      <div className="card-premium p-6 sm:p-8 bg-white border border-soft-olive relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-pale-olive rounded-full blur-3xl pointer-events-none opacity-60" />

        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="section-label text-olive-700 bg-pale-olive px-2.5 py-0.5 rounded-full border border-soft-olive">
              SIMULATION / MODEL ESTIMATE
            </span>
            <span className="text-xs font-mono text-muted-grey">
              Conditional Macroeconomic Stress Testing Lab
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-tight text-deep-olive">
            “What If?” — Scenario Simulator
          </h1>
          <p className="text-muted-grey text-sm sm:text-base max-w-3xl leading-relaxed font-sans">
            Modify hypothetical macro assumptions to trace modelled transmission channels, second-order counter-effects,
            uncertainty bounds, and sector winners vs losers.
          </p>

          <div className="p-3.5 rounded-xl bg-pale-olive border border-soft-olive text-charcoal text-xs flex items-start space-x-3">
            <ShieldAlert className="w-4 h-4 text-accent-amber shrink-0 mt-0.5" />
            <div>
              <strong className="text-deep-olive font-mono">CONDITIONAL ESTIMATE PRINCIPLE:</strong> All outputs represent conditional model estimates and counterfactual simulations. They must never be interpreted as guaranteed forecasts.
            </div>
          </div>
        </div>
      </div>

      {/* ── 4 PRESET SCENARIO SELECTOR CARDS ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {SCENARIO_KEYS.map(sc => {
          const isSelected = selectedScenarioKey === sc.id;
          return (
            <button
              key={sc.id}
              onClick={() => setSelectedScenarioKey(sc.id)}
              className={`p-4 rounded-xl border text-left transition ${
                isSelected
                  ? 'bg-pale-olive border-olive-600 ring-1 ring-olive-600/20 shadow-xs'
                  : 'bg-white border-soft-olive hover:bg-pale-olive'
              }`}
            >
              <div className="text-xl mb-1">{sc.icon}</div>
              <div className="section-label text-olive-700">{sc.tag}</div>
              <div className="text-sm font-bold font-serif text-deep-olive mt-1">{sc.label}</div>
            </button>
          );
        })}
      </div>

      {/* ── SCENARIO DETAIL & SIMULATION DASHBOARD ── */}
      <div className="card-premium p-6 sm:p-7 space-y-6 bg-white border border-soft-olive">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
          <div>
            <div className="section-label text-olive-700">
              ACTIVE EXPERIMENT: {scenarioObj.category}
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-deep-olive mt-1">
              {scenarioObj.name}
            </h2>
          </div>

          {/* Magnitude Stepper */}
          <div className="flex items-center space-x-1.5 bg-pale-olive p-1 rounded-xl border border-soft-olive text-xs">
            <span className="font-mono text-muted-grey font-bold px-2 text-[10px] uppercase">Magnitude:</span>
            {MAGNITUDES.map((mag, idx) => (
              <button
                key={mag.label}
                onClick={() => setMagnitudeIndex(idx)}
                className={`px-3 py-1 rounded-lg font-mono font-semibold transition ${
                  magnitudeIndex === idx
                    ? 'bg-olive-900 text-white shadow-xs'
                    : 'bg-white text-charcoal hover:bg-light-olive border border-soft-olive'
                }`}
              >
                {mag.label}
              </button>
            ))}
          </div>
        </div>

        {/* Current vs Simulated Parameter Display */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 bg-pale-olive/50 rounded-xl border border-soft-olive text-xs">
            <span className="text-muted-grey font-mono block">Baseline Value:</span>
            <strong className="text-base font-mono text-deep-olive mt-1 block">{scenarioObj.currentVal}</strong>
          </div>
          <div className="p-4 bg-pale-olive rounded-xl border border-olive-500/50 text-xs">
            <span className="text-olive-800 font-mono font-bold block">Simulated Shock ({currentMagnitude.label}):</span>
            <strong className="text-base font-mono text-deep-olive mt-1 block">{scenarioObj.simulatedVal}</strong>
          </div>
          <div className="p-4 bg-pale-olive/50 rounded-xl border border-soft-olive text-xs">
            <span className="text-deep-olive font-mono font-bold block">Historical Analogy:</span>
            <p className="text-charcoal/85 mt-1 leading-relaxed text-[11px] font-sans">{scenarioObj.historicalContext}</p>
          </div>
        </div>

        {/* ── MODEL-ESTIMATED EFFECTS TABLE (CROSS-INDICATOR IMPACTS) ── */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <div className="section-label text-muted-grey">
              Model-Estimated Effects Across Indicators (Conditional Range)
            </div>
            <span className="text-[10px] font-mono text-olive-800 bg-pale-olive border border-soft-olive px-2.5 py-0.5 rounded font-semibold">
              ⚠️ Conditional Sensitivity
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {Object.entries(scenarioObj.estimatedImpacts).map(([key, impact]) => {
              const isUp = impact.direction === 'up';
              const isDown = impact.direction === 'down';

              return (
                <div key={key} className="p-3.5 bg-pale-olive/40 rounded-xl border border-soft-olive text-xs space-y-1">
                  <span className="text-[10px] font-mono uppercase text-muted-grey truncate block">
                    {key.replace(/([A-Z])/g, ' $1')}
                  </span>
                  <div className="text-base font-bold font-mono text-deep-olive flex items-center space-x-1">
                    <span className={isUp ? 'text-olive-700' : isDown ? 'text-accent-blue' : 'text-charcoal'}>
                      {impact.change}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-muted-grey">
                    Range: <strong className="text-charcoal">{impact.range}</strong>
                  </div>
                  <div className="text-[9px] font-mono text-muted-grey/80">
                    Confidence: <em>{impact.confidence}</em>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── SEQUENTIAL TRANSMISSION STEPS ── */}
        <div className="space-y-3 pt-4 border-t border-soft-olive">
          <div className="section-label text-muted-grey">
            Modelled Transmission Nodes & Flow
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {scenarioObj.transmissionNodes.map((node, idx) => (
              <div key={node.id} className="p-3.5 bg-pale-olive/50 rounded-xl border border-soft-olive text-xs space-y-1">
                <span className="text-[10px] font-mono font-bold text-olive-700 uppercase">
                  Step {idx + 1}
                </span>
                <div className="font-bold text-deep-olive font-serif">{node.title}</div>
                <p className="text-[11px] text-charcoal/85 leading-relaxed font-sans">{node.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── SECTOR WINNERS & LOSERS ── */}
        {scenarioObj.sectoralImpacts && (
          <div className="space-y-3 pt-4 border-t border-soft-olive">
            <div className="section-label text-muted-grey">
              Related Sectors Sensitivity Matrix
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {scenarioObj.sectoralImpacts.map((sec, idx) => (
                <div key={idx} className="p-3 bg-white rounded-xl border border-soft-olive text-xs space-y-0.5">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-deep-olive font-serif">{sec.sector}</span>
                    <span className={sec.impact.includes('Positive') ? 'text-olive-700 font-mono' : sec.impact.includes('Negative') ? 'text-accent-blue font-mono' : 'text-muted-grey font-mono'}>
                      {sec.impact}
                    </span>
                  </div>
                  <p className="text-[11px] text-charcoal/85 leading-tight font-sans">{sec.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── COUNTER-EFFECTS & CAVEATS ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-soft-olive">
          <div className="p-4 bg-pale-olive/60 rounded-xl border border-soft-olive text-xs space-y-2">
            <strong className="text-deep-olive font-serif font-bold block text-sm">Key Counter-Effects & Trade-offs:</strong>
            <ul className="space-y-1 list-disc list-inside text-charcoal text-[11px] font-sans">
              {scenarioObj.counterEffects.map((ce, idx) => (
                <li key={idx}><strong>{ce.effect}:</strong> {ce.desc}</li>
              ))}
            </ul>
          </div>

          <div className="p-4 bg-pale-olive/40 rounded-xl border border-soft-olive text-xs space-y-2">
            <strong className="text-deep-olive font-serif font-bold block text-sm">Underlying Assumptions & Limitations:</strong>
            <p className="text-charcoal text-[11px] leading-relaxed font-sans"><strong>Assumptions:</strong> {scenarioObj.assumptions}</p>
            <p className="text-muted-grey text-[11px] leading-relaxed font-sans"><strong>Limitations:</strong> {scenarioObj.limitations}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
