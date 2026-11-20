import React, { useState } from 'react';
import {
  Share2, ArrowRight, AlertTriangle, ShieldCheck, BarChart2,
  Clock, GitCommit, CheckCircle2, ChevronRight, HelpCircle,
  BookOpen, ShieldAlert, Sparkles, Scale
} from 'lucide-react';
import {
  ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis,
  ZAxis, Tooltip, CartesianGrid
} from 'recharts';
import { RELATIONSHIPS_DATA } from '../../data/relationshipsData';
import DemoDataBadge from '../../components/common/DemoDataBadge';
import { DisclosureAccordion, ResearchNote } from '../../components/common/ProgressiveDisclosure';
import useThemeColors from '../../hooks/useThemeColors';

export default function RelationshipsPage({ evidenceMode = false }) {
  const themeColors = useThemeColors();
  const [selectedRelId, setSelectedRelId] = useState('oil-inflation');

  const activeRel = RELATIONSHIPS_DATA.find(r => r.id === selectedRelId) || RELATIONSHIPS_DATA[0];

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <Share2 className="w-3.5 h-3.5" />
            <span>MODULE 5: RELATIONSHIP & CAUSAL TRANSMISSION EXPLORER</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Macroeconomic Transmission Mechanisms
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans">
            Explore cause-and-effect channels, empirical lags, and policy trade-offs while respecting strict epistemological boundaries.
          </p>
        </div>

        <DemoDataBadge inline note="Based on empirical structural econometric models." />
      </div>

      {/* ── Fundamental Epistemological Banner ── */}
      <div className="p-4 rounded-2xl bg-warm-white border-2 border-dashed border-olive-400 flex items-start space-x-3 text-xs text-charcoal font-sans">
        <AlertTriangle className="w-5 h-5 text-olive-800 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold text-deep-olive font-serif">
            Epistemological Charter: Correlation Does Not Equal Causation
          </div>
          <p className="text-muted-grey leading-relaxed text-[11px]">
            Two variables moving together does not imply that one causes the other. Economic Pulse strictly distinguishes between:
            (1) <strong>Statistical Correlation</strong> (co-movement in time series),
            (2) <strong>Economic Association</strong> (theoretical co-dependence),
            (3) <strong>Causal Evidence</strong> (natural experiments, instrumental variables, structural VARs), and
            (4) <strong>Model-Based Predictions</strong>.
          </p>
        </div>
      </div>

      {/* ── Main Two-Column Layout ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Relationship Directory (4 cols) */}
        <div className="lg:col-span-4 space-y-2.5">
          <div className="text-[11px] font-mono text-muted-grey px-1 flex items-center justify-between">
            <span>8 CORE TRANSMISSION CHANNELS</span>
            <span>SELECT CHANNEL</span>
          </div>

          <div className="space-y-2">
            {RELATIONSHIPS_DATA.map(rel => {
              const isSelected = selectedRelId === rel.id;
              return (
                <div
                  key={rel.id}
                  onClick={() => setSelectedRelId(rel.id)}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-pale-olive border-olive-600 shadow-xs ring-1 ring-olive-600/30'
                      : 'bg-white border-soft-olive hover:border-olive-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono text-muted-grey mb-1">
                    <span className="text-olive-800 font-bold uppercase bg-white px-1.5 py-0.5 rounded border border-soft-olive">
                      {rel.category}
                    </span>
                    <span>Lag: {rel.timeLag}</span>
                  </div>
                  <h4 className="text-sm font-bold font-serif text-charcoal">
                    {rel.title}
                  </h4>
                  <div className="text-[11px] font-mono text-olive-700 mt-1 flex items-center justify-between">
                    <span>Corr: r = {rel.correlationCoeff}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Transmission Channel Flow & Progressive Dossiers (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 1: EXECUTIVE TRANSMISSION OVERVIEW (DEFAULT) ──── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
            {/* Dossier Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-soft-olive">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-mono uppercase font-bold text-olive-800 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
                    {activeRel.category}
                  </span>
                  <span className="text-xs font-mono text-muted-grey">Empirical Lag: {activeRel.timeLag}</span>
                </div>
                <h2 className="text-2xl font-bold font-serif text-deep-olive mt-1">
                  {activeRel.title}
                </h2>
                <div className="text-xs text-muted-grey font-mono mt-0.5">
                  Source: <strong>{activeRel.sourceVariable}</strong> → Target: <strong>{activeRel.targetVariable}</strong>
                </div>
              </div>

              <div className="text-left sm:text-right shrink-0">
                <span className="inline-block px-3 py-1 rounded-xl text-xs font-mono font-bold bg-pale-olive text-olive-800 border border-soft-olive">
                  {activeRel.epistemicStatus}
                </span>
                <div className="text-sm font-mono font-bold text-charcoal mt-1">
                  Correlation: r = {activeRel.correlationCoeff}
                </div>
              </div>
            </div>

            {/* Empirical Evidence & Scatter Plot Canvas */}
            <div className="space-y-3">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-olive-800">
                EMPIRICAL OBSERVATIONAL EVIDENCE & DATA SCATTER
              </div>

              {/* Scatter Chart Representation */}
              {activeRel.scatterData && (
                <div className="w-full min-w-0 overflow-hidden h-[240px] bg-pale-olive/20 rounded-2xl border border-soft-olive p-2 relative">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <ScatterChart margin={{ top: 10, right: 15, bottom: 10, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} />
                      <XAxis
                        dataKey={Object.keys(activeRel.scatterData[0])[0]}
                        name={activeRel.sourceVariable}
                        tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                        axisLine={{ stroke: themeColors.axisStroke }}
                      />
                      <YAxis
                        width={45}
                        dataKey={Object.keys(activeRel.scatterData[0])[1]}
                        name={activeRel.targetVariable}
                        tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                        axisLine={{ stroke: themeColors.axisStroke }}
                      />
                      <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                      <Scatter
                        data={activeRel.scatterData}
                        fill="#687747"
                        shape="circle"
                      />
                    </ScatterChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-warm-white border border-soft-olive text-xs font-sans text-charcoal leading-relaxed space-y-1">
                <p><strong>Observed Co-movement:</strong> {activeRel.empiricalEvidence}</p>
                <p className="text-muted-grey text-[11px]"><strong>Key Offsets:</strong> {activeRel.caveats}</p>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 2: DETAILED ECONOMIC ANALYSIS (PROGRESSIVE) ──── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <DisclosureAccordion
            title="Explore Detailed Economic Analysis & Causal Propagation"
            subtitle="7-part transmission research breakdown: propagation mechanics, empirical lags, and countervailing buffers."
            icon={BookOpen}
            badge="Layer 2 Analysis"
            badgeColor="olive"
            defaultOpen={false}
          >
            <div className="space-y-4 pt-3 text-xs font-sans">
              {/* Question 1 & 2 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-white p-3.5 rounded-xl border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    1. CURRENT TRANSMISSION OBSERVATION
                  </span>
                  <p className="text-charcoal leading-relaxed text-[11px]">
                    {activeRel.empiricalEvidence}
                  </p>
                </div>
                <div className="bg-white p-3.5 rounded-xl border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    2. HYPOTHESIZED MECHANISM & MEASUREMENT
                  </span>
                  <p className="text-muted-grey leading-relaxed text-[11px]">
                    Evaluates the elastic pass-through from changes in <strong>{activeRel.sourceVariable}</strong> to subsequent shifts in <strong>{activeRel.targetVariable}</strong> across an estimated empirical lag of <strong>{activeRel.timeLag}</strong>.
                  </p>
                </div>
              </div>

              {/* Question 3 & 4 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-white p-3.5 rounded-xl border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    3. MACROECONOMIC STAKES
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    Unconstrained transmission can amplify external shocks, leading to stagflationary spirals, currency volatility, or credit rationing for small and medium enterprises.
                  </p>
                </div>
                <div className="bg-white p-3.5 rounded-xl border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    4. COUNTERVAILING BUFFERS & OFFSETS
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    {activeRel.caveats}
                  </p>
                </div>
              </div>

              {/* Question 5: Sequential Propagation Flow */}
              <div className="space-y-2 pt-1">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800 flex items-center space-x-1.5">
                  <GitCommit className="w-3.5 h-3.5 text-olive-600" />
                  <span>5. STEP-BY-STEP CAUSAL PROPAGATION SEQUENCE</span>
                </div>

                <div className="space-y-2">
                  {activeRel.steps.map((st, idx) => (
                    <div
                      key={idx}
                      className="flex items-start space-x-3.5 p-3 rounded-xl bg-white border border-soft-olive shadow-2xs"
                    >
                      <div className="w-6 h-6 rounded-lg bg-olive-800 text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                        {st.step}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-xs font-bold font-serif text-charcoal">
                          {st.title}
                        </h4>
                        <p className="text-[11px] text-muted-grey mt-0.5 font-sans leading-relaxed">
                          {st.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Question 6 & 7 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="bg-white p-3.5 rounded-xl border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    6. HISTORICAL EMPIRICAL PRECEDENT
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    Episodes such as the 2013 Taper Tantrum and the 2022 international energy crisis revealed that structural supply shocks pass through faster when domestic excess capacity is narrow.
                  </p>
                </div>
                <div className="bg-white p-3.5 rounded-xl border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    7. POLICY FEEDBACK LOOPS & TRADE-OFFS
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    Monetary authorities face a direct trade-off between raising policy rates to cool second-round inflation versus preserving credit flow for industrial capital formation.
                  </p>
                </div>
              </div>
            </div>
          </DisclosureAccordion>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 3: ECONOMETRIC IDENTIFICATION (PROGRESSIVE) ───── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <DisclosureAccordion
            title="Econometric Identification, Granger Causality & Omitted Variables"
            subtitle="Review structural VAR impulse responses, natural experiment designs, and endogeneity caveats."
            icon={ShieldAlert}
            badge="Layer 3 Identification"
            badgeColor="gold"
            defaultOpen={false}
          >
            <div className="space-y-4 pt-3 text-xs font-mono">
              <div className="bg-card p-4 rounded-xl border border-callout-amber-border space-y-2">
                <span className="text-[10px] font-bold text-callout-amber-text uppercase tracking-wider">
                  STRUCTURAL VECTOR AUTOREGRESSION (SVAR) IDENTIFICATION STRATEGY
                </span>
                <p className="text-charcoal font-sans text-xs leading-relaxed">
                  Identification achieved via Cholesky triangular orthogonalization ordering exogenous global shocks first:
                  <code className="block my-2 p-2 rounded-lg bg-pale-olive/60 font-mono text-[11px] text-deep-olive border border-soft-olive">
                    {"Shock Sequence: e_oil -> e_fx -> e_cpi -> e_repo -> e_gdp"}
                  </code>
                  Granger causality Wald test rejects null hypothesis of non-causality at p &lt; 0.01 with 4 quarterly lags.
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-soft-olive grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-muted-grey">Instrumental Variable:</span>
                  <div className="font-bold text-charcoal mt-0.5">OPEC+ Exogenous Quota Decisions</div>
                </div>
                <div>
                  <span className="text-muted-grey">F-Statistic:</span>
                  <div className="font-bold text-charcoal mt-0.5">F = 24.8 (Robust to Weak Instruments)</div>
                </div>
                <div>
                  <span className="text-muted-grey">Endogeneity Risk:</span>
                  <div className="font-bold text-charcoal mt-0.5">Controlled via Lagged Instrumental Regressors</div>
                </div>
                <div>
                  <span className="text-muted-grey">Epistemic Status:</span>
                  <div className="font-bold text-olive-800 mt-0.5">Structural Empirical Identification</div>
                </div>
              </div>
            </div>
          </DisclosureAccordion>
        </div>
      </div>
    </div>
  );
}
