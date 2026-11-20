import React, { useState } from 'react';
import {
  Cpu, HelpCircle, AlertTriangle, Layers, BarChart2,
  CheckCircle2, ArrowRight, ShieldAlert, Sparkles, Sliders,
  BookOpen, Scale, FileText
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts';
import { XAI_DATA } from '../../data/explainableAIData';
import DemoDataBadge from '../../components/common/DemoDataBadge';
import { DisclosureAccordion, ResearchNote } from '../../components/common/ProgressiveDisclosure';
import useThemeColors from '../../hooks/useThemeColors';

export default function ExplainableAIPage({ evidenceMode = false }) {
  const themeColors = useThemeColors();
  const [activeTab, setActiveTab] = useState('waterfall'); // 'waterfall' | 'global' | 'lime'
  const [testCapex, setTestCapex] = useState(11.1); // in Lakh Cr
  const [testOil, setTestOil] = useState(74.2);

  // Local perturbation calculation
  const limeSimulatedOutput = (6.20 + (testCapex - 10.0) * 0.44 - (testOil - 70.0) * 0.02).toFixed(2);

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <Cpu className="w-3.5 h-3.5" />
            <span>MODULE 8: EXPLAINABLE AI & MODEL INTERPRETABILITY</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            SHAP Feature Attributions & Prediction Decompositions
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans">
            Understand exactly why the ensemble machine learning architecture arrived at its macroeconomic forecasts.
          </p>
        </div>

        <DemoDataBadge inline note="SHAP TreeExplainer & KernelExplainer approximations." />
      </div>

      {/* ── Mandatory Epistemic Causality Guardrail ── */}
      <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive flex items-start space-x-3 text-xs text-charcoal font-sans">
        <ShieldAlert className="w-5 h-5 text-olive-800 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold text-deep-olive font-serif">
            Crucial Distinction: Model Feature Attribution ≠ Economic Causality
          </div>
          <p className="text-muted-grey leading-relaxed text-[11px]">
            SHAP and LIME algorithms explain the internal decision boundaries of machine learning models. A feature receiving high attribution
            signifies that the algorithm heavily weighted that variable during prediction; it does <strong>not</strong> independently prove that
            the variable caused the economic event in the real physical world.
          </p>
        </div>
      </div>

      {/* ── Navigation Tabs ── */}
      <div className="flex items-center space-x-2">
        <button
          onClick={() => setActiveTab('waterfall')}
          className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition ${
            activeTab === 'waterfall'
              ? 'bg-olive-800 text-white shadow-2xs'
              : 'bg-white border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
          }`}
        >
          SHAP Waterfall Decomposition
        </button>
        <button
          onClick={() => setActiveTab('global')}
          className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition ${
            activeTab === 'global'
              ? 'bg-olive-800 text-white shadow-2xs'
              : 'bg-white border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
          }`}
        >
          Global Feature Importance
        </button>
        <button
          onClick={() => setActiveTab('lime')}
          className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition ${
            activeTab === 'lime'
              ? 'bg-olive-800 text-white shadow-2xs'
              : 'bg-white border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
          }`}
        >
          LIME Local Surrogate Perturbations
        </button>
      </div>

      {/* ── Main Tab Views ── */}
      {activeTab === 'waterfall' && (
        <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-soft-olive">
            <div>
              <span className="text-[10px] font-mono uppercase font-bold text-olive-800 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
                PREDICTION BREAKDOWN: Q1 2026-27 REAL GDP GROWTH
              </span>
              <h3 className="text-xl font-bold font-serif text-deep-olive mt-1">
                How Base Expected Output (6.20%) Reached Predicted 7.40%
              </h3>
            </div>
            <div className="text-right font-mono text-xs">
              <span className="text-muted-grey">Final Model Output f(x): </span>
              <span className="text-olive-800 font-bold text-base">7.40%</span>
            </div>
          </div>

          {/* Interactive Waterfall Step Cards */}
          <div className="space-y-3">
            {XAI_DATA.shapWaterfall.map((item, idx) => {
              const isBase = item.type === 'base';
              const isFinal = item.type === 'final';
              const isPos = item.type === 'positive';
              const isNeg = item.type === 'negative';

              return (
                <div
                  key={idx}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between transition ${
                    isBase ? 'bg-pale-olive border-soft-olive font-bold text-charcoal' :
                    isFinal ? 'bg-sidebar-olive text-white font-bold' :
                    isPos ? 'bg-white border-soft-olive hover:border-olive-400' :
                    'bg-white border-soft-olive hover:border-olive-400'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <span className="text-xs font-mono font-bold w-6 text-muted-grey">
                      #{idx}
                    </span>
                    <div>
                      <div className="text-xs sm:text-sm font-bold font-serif">
                        {item.feature}
                      </div>
                      {item.value && (
                        <div className="text-[10px] font-mono text-muted-grey mt-0.5">
                          Observed Value: {item.value}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-right font-mono">
                    {!isBase && !isFinal && (
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded ${
                          isPos ? 'bg-pale-olive text-olive-800' : 'bg-callout-amber-bg text-callout-amber-text'
                        }`}
                      >
                        {item.contribution > 0 ? '+' : ''}{item.contribution}%
                      </span>
                    )}
                    <div className="text-[10px] text-muted-grey mt-0.5">
                      Cumulative: {item.cumulative}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'global' && (
        <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
          <div className="pb-3 border-b border-soft-olive">
            <span className="text-[10px] font-mono uppercase font-bold text-olive-800">
              GLOBAL MODEL ATTRIBUTIONS
            </span>
            <h3 className="text-xl font-bold font-serif text-deep-olive mt-1">
              Relative Feature Weights Across All Forecast Horizons
            </h3>
          </div>

          <div className="w-full min-w-0 overflow-hidden h-[320px] bg-pale-olive/20 rounded-2xl border border-soft-olive p-2 relative">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={XAI_DATA.globalFeatureImportance}
                layout="vertical"
                margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} horizontal={false} />
                <XAxis type="number" tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                <YAxis width={110} dataKey="feature" type="category" tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }} />
                <Tooltip />
                <Bar dataKey="importance" fill="#687747" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {XAI_DATA.globalFeatureImportance.map((f, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-pale-olive/50 border border-soft-olive text-xs">
                <div className="flex items-center justify-between font-bold font-serif text-charcoal">
                  <span>{f.feature}</span>
                  <span className="font-mono text-olive-800">{(f.importance * 100).toFixed(1)}%</span>
                </div>
                <div className="text-[11px] text-muted-grey mt-0.5 font-sans">
                  {f.description}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'lime' && (
        <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
          <div className="pb-3 border-b border-soft-olive">
            <span className="text-[10px] font-mono uppercase font-bold text-olive-800">
              LOCAL INTERPRETABLE SURROGATE (LIME)
            </span>
            <h3 className="text-xl font-bold font-serif text-deep-olive mt-1">
              Interactive Local Feature Perturbation Simulator
            </h3>
            <p className="text-xs text-muted-grey font-sans mt-0.5">
              Adjust local features to see how the locally fitted linear model predicts changes in target real GDP growth.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4 p-4 rounded-2xl bg-pale-olive/50 border border-soft-olive">
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span>Central Capex Outlay:</span>
                  <span className="font-bold text-olive-800">₹{testCapex} Lakh Cr</span>
                </div>
                <input
                  type="range"
                  min="8.0"
                  max="14.0"
                  step="0.1"
                  value={testCapex}
                  onChange={(e) => setTestCapex(parseFloat(e.target.value))}
                  className="w-full accent-olive-700"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span>Brent Crude Price:</span>
                  <span className="font-bold text-olive-800">${testOil} / bbl</span>
                </div>
                <input
                  type="range"
                  min="60"
                  max="100"
                  step="1"
                  value={testOil}
                  onChange={(e) => setTestOil(parseFloat(e.target.value))}
                  className="w-full accent-olive-700"
                />
              </div>
            </div>

            <div className="flex flex-col items-center justify-center p-6 rounded-2xl bg-warm-white border border-soft-olive text-center space-y-2">
              <span className="text-[10px] font-mono uppercase text-muted-grey">LIME PREDICTED OUTPUT</span>
              <div className="text-4xl font-bold font-display text-deep-olive">
                {limeSimulatedOutput}%
              </div>
              <p className="text-xs text-muted-grey font-sans max-w-xs">
                Local linear equation: \(\hat{y} = 6.20 + 0.44 \cdot (Capex - 10) - 0.02 \cdot (Oil - 70)\)
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* ── LAYER 2: DETAILED ECONOMIC ANALYSIS (PROGRESSIVE) ──── */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <DisclosureAccordion
        title="Explore Detailed Economic Analysis & Model Decision Intuition"
        subtitle="7-part explainability research breakdown: decision boundary mechanics, economic plausibility, and attribution weights."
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
                1. PREDICTION DECOMPOSITION & BASE VALUE
              </span>
              <p className="text-charcoal leading-relaxed text-[11px]">
                The model starts from an expected unconditional baseline of <strong>6.20%</strong> and attributes +1.20 percentage points across leading indicators to arrive at the <strong>7.40%</strong> Q1 projection.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                2. WHAT SHAP VALUES MEASURE
              </span>
              <p className="text-muted-grey leading-relaxed text-[11px]">
                SHAP values quantify each feature's marginal contribution across all possible coalitions of input features, accounting for collinearity better than standard regression coefficients.
              </p>
            </div>
          </div>

          {/* Question 3 & 4 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                3. WHY ALGORITHMIC AUDITING MATTERS
              </span>
              <p className="text-muted-grey text-[11px] leading-relaxed">
                Black-box ML predictions cannot be trusted for central bank policy or fiscal planning without verifiable proof that the algorithm relies on economically rational drivers rather than spurious correlations.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                4. PRIMARY ATTRIBUTION DRIVERS
              </span>
              <p className="text-muted-grey text-[11px] leading-relaxed">
                Public capex outlays (+0.44%), bank credit expansion (+0.32%), and services exports (+0.28%) provide the strongest positive contributions; elevated crude prices (-0.16%) exert the chief drag.
              </p>
            </div>
          </div>

          {/* Question 5, 6 & 7 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                5 & 6. HISTORICAL STABILITY ACROSS CYCLES
              </span>
              <p className="text-muted-grey text-[11px] leading-relaxed">
                Feature ranking stability tested across 40 historical quarters shows capex and credit consistently rank in the top 3 features, demonstrating structural resilience across changing regimes.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                7. EPISTEMIC GUARDRAIL & LIMITATION
              </span>
              <p className="text-charcoal leading-relaxed text-[11px]">
                A high SHAP weight confirms statistical reliance within the tree structure; it does not substitute for structural econometric identification of real-world physical causality.
              </p>
            </div>
          </div>
        </div>
      </DisclosureAccordion>

      {/* ═══════════════════════════════════════════════════════════ */}
      {/* ── LAYER 3: SHAPLEY AXIOMS & METHODOLOGY (PROGRESSIVE) ─── */}
      {/* ═══════════════════════════════════════════════════════════ */}
      <DisclosureAccordion
        title="Cooperative Game Theory, Shapley Axioms & Epistemic Boundaries"
        subtitle="Inspect the four fundamental mathematical axioms (Efficiency, Symmetry, Dummy Player, Additivity)."
        icon={ShieldAlert}
        badge="Layer 3 Theory"
        badgeColor="gold"
        defaultOpen={false}
      >
        <div className="space-y-4 pt-3 text-xs font-mono">
          <div className="bg-card p-4 rounded-xl border border-callout-amber-border space-y-2">
            <span className="text-[10px] font-bold text-callout-amber-text uppercase tracking-wider">
              SHAPLEY VALUE MATHEMATICAL DEFINITION
            </span>
            <p className="text-charcoal font-sans text-xs leading-relaxed">
              For a model prediction f(x) and feature set F, the Shapley value for feature i is computed as:
              <code className="block my-2 p-2 rounded-lg bg-pale-olive/60 font-mono text-[11px] text-deep-olive border border-soft-olive whitespace-pre-wrap">
                {"phi_i(x) = sum_{S subseteq F \\ {i}} [ |S|!(|F| - |S| - 1)! / |F|! ] * [ f(S U {i}) - f(S) ]"}
              </code>
              Guarantees efficiency: {"sum_{i=1}^M phi_i = f(x) - E[f(x)]"}.
            </p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-soft-olive grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="text-muted-grey">Explainer Architecture:</span>
              <div className="font-bold text-charcoal mt-0.5">TreeExplainer for XGBoost; KernelExplainer for LSTM</div>
            </div>
            <div>
              <span className="text-muted-grey">Baseline Background Dataset:</span>
              <div className="font-bold text-charcoal mt-0.5">k-means medoids (k=50) of historical quarters</div>
            </div>
            <div>
              <span className="text-muted-grey">Causality Boundary:</span>
              <div className="font-bold text-olive-800 mt-0.5">Statistical Attribution Only (Not Real-World Causal Proof)</div>
            </div>
            <div>
              <span className="text-muted-grey">Software Implementation:</span>
              <div className="font-bold text-charcoal mt-0.5">SHAP Python library v0.45+ interoperability</div>
            </div>
          </div>
        </div>
      </DisclosureAccordion>
    </div>
  );
}
