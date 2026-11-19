import React, { useState } from 'react';
import { Cpu, AlertTriangle, Info, ArrowRight, Zap, BookOpen, ChevronRight, Sparkles, ShieldCheck } from 'lucide-react';
import { SHAP_EXPLANATIONS } from '../data/shapData';

const TARGET_OPTIONS = [
  { id: 'inflation', label: 'CPI Inflation', tag: 'Prices & Costs', color: '#687747', icon: '📈' },
  { id: 'gdp', label: 'Real GDP Growth', tag: 'Real Output', color: '#414B32', icon: '📊' },
  { id: 'usdinr', label: 'USD / INR Currency', tag: 'Foreign Exchange', color: '#56663C', icon: '💵' },
  { id: 'nifty', label: 'NIFTY 50 Benchmark', tag: 'Financial Markets', color: '#4A6B82', icon: '🏦' },
  { id: 'wages', label: 'Real Wages', tag: 'Household Welfare', color: '#7D8D5C', icon: '💼' }
];

const LEARN_CONTENT = {
  inflation: {
    what: 'CPI Inflation measures the percentage rate of change in retail consumer basket prices.',
    why: 'Directly impacts household grocery purchasing power, real wage gains, and central bank interest rate settings.',
    howMeasured: 'NSO / MoSPI aggregates price surveys across 299 rural and urban item groups weighted by consumer expenditure.',
    misconception: '"Lower inflation means prices fell." — No. Lower inflation means prices are rising at a slower speed. Absolute price levels remain higher than past years.'
  },
  gdp: {
    what: 'Real GDP is the inflation-adjusted aggregate value of all goods and services produced in India.',
    why: 'Underpins aggregate corporate earnings, sovereign tax revenue collections, and national employment capacity.',
    howMeasured: 'MoSPI calculates Gross Value Added across agriculture, manufacturing, and services using deflator indices.',
    misconception: '"High GDP growth means all citizens benefit equally." — Not necessarily. High headline growth can coexist with uneven sectoral gains.'
  },
  usdinr: {
    what: 'The USD / INR exchange rate measures how many Indian Rupees are required to purchase one US Dollar.',
    why: 'Shapes imported energy costs (crude oil, LNG), export billing competitiveness (IT, pharma), and external debt burdens.',
    howMeasured: 'Determined in the interbank foreign exchange spot market, anchored by FBIL reference rates and RBI market operations.',
    misconception: '"A depreciating rupee is purely bad." — Rupee adjustment supports export price realization (IT, textiles) while raising imported commodity bills.'
  },
  nifty: {
    what: 'NIFTY 50 tracks the 50 largest blue-chip enterprises listed on the National Stock Exchange of India.',
    why: 'Serves as the primary barometer of corporate earnings momentum, systemic risk premiums, and institutional capital flows.',
    howMeasured: 'Calculated via free-float market capitalisation weighting across 13 economic sectors.',
    misconception: '"Stock market rallies directly mean the real economy is booming for every citizen." — Markets reflect corporate profit expectations, not household distribution.'
  },
  wages: {
    what: 'Real wage growth is nominal wage increases minus the consumer inflation rate.',
    why: 'Determines whether workers are actually enjoying genuine purchasing power expansion.',
    howMeasured: 'Periodic Labour Force Survey (PLFS) tracks nominal rural and urban earnings adjusted for CPI.',
    misconception: '"Wages grew 8%." — If inflation was 7%, the actual real increase in purchasing capacity was only ~1%.'
  }
};

function SHAPBar({ factor, evidenceMode, isSelected, onSelect }) {
  const isUpward = factor.direction === 'upward';

  return (
    <button
      className={`w-full text-left rounded-xl border transition p-4 space-y-3 hover:shadow-2xs ${
        isSelected
          ? 'border-olive-600 bg-pale-olive/60 ring-1 ring-olive-600/20'
          : 'bg-white border-soft-olive hover:border-olive-400'
      }`}
      onClick={onSelect}
      aria-expanded={isSelected}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <span
            className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded-full ${
              isUpward ? 'bg-pale-olive text-olive-800 border border-soft-olive' : 'bg-pale-olive text-deep-olive border border-soft-olive'
            }`}
          >
            {isUpward ? '▲ Upward Contribution' : '▼ Downward Drag / Anchor'}
          </span>
          <span className="text-sm font-semibold text-deep-olive font-serif">
            {factor.feature}
          </span>
        </div>
        <div className="flex items-center space-x-3 shrink-0">
          <span className="text-base font-bold font-mono text-deep-olive">
            {factor.percentage}
          </span>
          <ChevronRight
            className="w-3.5 h-3.5 text-muted-grey transition-transform"
            style={{ transform: isSelected ? 'rotate(90deg)' : 'none' }}
          />
        </div>
      </div>

      {/* Animated Bar in Olive Green */}
      <div className="h-2 w-full rounded-full bg-soft-olive/60 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${
            isUpward ? 'bg-olive-600' : 'bg-deep-olive'
          }`}
          style={{ width: factor.percentage }}
        />
      </div>

      {isSelected && (
        <div className="pt-2 space-y-2 text-xs page-enter">
          <p className="text-charcoal/85 leading-relaxed italic font-sans">{factor.details}</p>
          <div className="p-3 rounded-xl bg-pale-olive border border-soft-olive space-y-1 text-charcoal">
            <div className="section-label text-olive-800">XAI Statistical Interpretation</div>
            <p className="font-sans"><strong>Model Attribution:</strong> {factor.details}</p>
            <p className="text-[11px] text-muted-grey font-sans">
              <strong>Methodology Note:</strong> TreeSHAP / KernelSHAP computes the marginal contribution of this feature across all feature permutation subsets without making false causal claims.
            </p>
          </div>
        </div>
      )}
    </button>
  );
}

export default function AIInsights({ setCurrentTab, evidenceMode }) {
  const [selectedTarget, setSelectedTarget] = useState('inflation');
  const [selectedFactorIdx, setSelectedFactorIdx] = useState(0);

  const activeData = SHAP_EXPLANATIONS[selectedTarget] || SHAP_EXPLANATIONS.inflation;
  const activeLearn = LEARN_CONTENT[selectedTarget] || LEARN_CONTENT.inflation;

  return (
    <div className="space-y-8">
      {/* ── TOP EDITORIAL HEADER ── */}
      <div className="card-premium p-6 sm:p-8 bg-white border border-soft-olive relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-pale-olive rounded-full blur-3xl pointer-events-none opacity-60" />

        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="section-label text-olive-700 bg-pale-olive px-2.5 py-0.5 rounded-full border border-soft-olive">
              EXPLAINABLE AI (XAI) ENGINE
            </span>
            <span className="text-xs font-mono text-muted-grey">
              TreeSHAP (SHapley Additive exPlanations) & Kernel LIME
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-serif font-bold text-deep-olive tracking-tight">
            “Why Did the Model Predict This?”
          </h1>

          <p className="text-muted-grey text-sm sm:text-base max-w-3xl leading-relaxed font-sans">
            Transparent, mathematical feature attribution for every macroeconomic and market model output.
            Inspect the exact underlying drivers pushing projections up or down without black-box opacity.
          </p>

          <div className="p-3.5 rounded-xl bg-pale-olive border border-soft-olive text-charcoal text-xs flex items-start space-x-3">
            <ShieldCheck className="w-4 h-4 text-olive-600 shrink-0 mt-0.5" />
            <div>
              <strong className="text-deep-olive font-mono">XAI CLARITY PRINCIPLE:</strong> Explainable AI explains mathematical model predictions and feature importance. XAI is NOT a conversational chatbot or speculative generative agent.
            </div>
          </div>
        </div>
      </div>

      {/* ── TARGET TABS ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {TARGET_OPTIONS.map(target => {
          const isSelected = selectedTarget === target.id;
          return (
            <button
              key={target.id}
              onClick={() => { setSelectedTarget(target.id); setSelectedFactorIdx(0); }}
              className={`p-4 rounded-xl border text-left transition ${
                isSelected
                  ? 'bg-pale-olive border-olive-600 ring-1 ring-olive-600/20 shadow-xs'
                  : 'bg-warm-white border-soft-olive hover:bg-pale-olive'
              }`}
            >
              <div className="text-xl mb-1">{target.icon}</div>
              <div className="text-xs font-bold text-deep-olive font-serif">{target.label}</div>
              <div className="text-[10px] font-mono text-muted-grey mt-0.5">{target.tag}</div>
            </button>
          );
        })}
      </div>

      {/* ── MAIN ATTRIBUTION WATERFALL / BREAKDOWN ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: SHAP Feature Attributions (7 cols) */}
        <div className="lg:col-span-7 card-premium p-6 space-y-6 bg-white border border-soft-olive">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-soft-olive">
            <div>
              <div className="section-label text-olive-700 flex items-center space-x-1.5">
                <Cpu className="w-4 h-4 text-olive-600" />
                <span>FEATURE IMPORTANCE & MARGINAL CONTRIBUTIONS</span>
              </div>
              <h2 className="text-xl font-serif font-bold text-deep-olive mt-1">
                {activeData.targetName}
              </h2>
            </div>
            <div className="text-xs font-mono text-muted-grey">
              Baseline Mean: <strong className="text-charcoal">{activeData.baseValue}</strong>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-pale-olive/50 border border-soft-olive text-xs space-y-1">
            <div className="font-semibold text-deep-olive font-serif">Observed Trajectory Movement:</div>
            <p className="text-charcoal font-sans">{activeData.movement}</p>
            <div className="text-[11px] font-mono text-muted-grey pt-1 border-t border-soft-olive">
              Statistical Variance: <strong className="text-charcoal">{activeData.anomalyScore}</strong>
            </div>
          </div>

          {/* Feature Bars List */}
          <div className="space-y-3">
            <div className="section-label text-muted-grey">
              Shapley Value Contribution Weights
            </div>
            {activeData.factors.map((factor, idx) => (
              <SHAPBar
                key={idx}
                factor={factor}
                evidenceMode={evidenceMode}
                isSelected={selectedFactorIdx === idx}
                onSelect={() => setSelectedFactorIdx(selectedFactorIdx === idx ? null : idx)}
              />
            ))}
          </div>

          {/* Model Disclaimer */}
          <div className="p-3.5 bg-pale-olive rounded-xl border border-soft-olive text-[11px] text-charcoal flex items-start space-x-2">
            <AlertTriangle className="w-4 h-4 text-accent-amber shrink-0 mt-0.5" />
            <p className="leading-relaxed font-sans">
              <strong>Methodology Notice:</strong> {activeData.disclaimer}
            </p>
          </div>
        </div>

        {/* Right: Educational Concept & Misconceptions Guide (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="card-premium p-6 space-y-5 bg-white border border-soft-olive">
            <div className="flex items-center space-x-2 pb-3 border-b border-soft-olive">
              <BookOpen className="w-4 h-4 text-olive-700" />
              <h3 className="text-base font-serif font-bold text-deep-olive">
                Economic Literacy: {activeData.targetName.split('(')[0]}
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 bg-pale-olive/50 rounded-xl border border-soft-olive">
                <span className="section-label text-olive-800 block mb-0.5">What It Is:</span>
                <p className="text-charcoal leading-relaxed font-sans">{activeLearn.what}</p>
              </div>

              <div className="p-3.5 bg-pale-olive/50 rounded-xl border border-soft-olive">
                <span className="section-label text-olive-800 block mb-0.5">Why It Matters to Citizens:</span>
                <p className="text-charcoal leading-relaxed font-sans">{activeLearn.why}</p>
              </div>

              <div className="p-3.5 bg-pale-olive/50 rounded-xl border border-soft-olive">
                <span className="section-label text-olive-800 block mb-0.5">Measurement Source:</span>
                <p className="text-charcoal leading-relaxed font-sans">{activeLearn.howMeasured}</p>
              </div>

              <div className="p-3.5 bg-pale-olive rounded-xl border border-soft-olive">
                <span className="section-label text-deep-olive block mb-0.5">Common Public Misconception:</span>
                <p className="text-charcoal leading-relaxed italic font-sans">{activeLearn.misconception}</p>
              </div>
            </div>
          </div>

          {/* Connect to Scenario Simulator */}
          <div className="card-premium p-6 bg-pale-olive border border-soft-olive space-y-3">
            <div className="section-label text-olive-700">
              HYPOTHETICAL STRESS TESTING
            </div>
            <h4 className="text-base font-serif font-bold text-deep-olive">
              “What if one of these key features experiences a severe shock?”
            </h4>
            <p className="text-xs text-muted-grey leading-relaxed font-sans">
              Test how shocks to exchange rates, interest rates, or inflation cascade across the entire macroeconomic system.
            </p>
            <button
              onClick={() => setCurrentTab('policy')}
              className="w-full py-2.5 px-4 rounded-xl bg-olive-900 hover:bg-olive-800 text-white text-xs font-semibold transition flex items-center justify-center space-x-2 shadow-xs"
            >
              <span>Launch Scenario Simulator</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
