import React, { useState, useMemo } from 'react';
import {
  Sliders, RotateCcw, AlertTriangle, TrendingUp, TrendingDown,
  ArrowRight, ShieldAlert, SlidersHorizontal, CheckCircle2, Info,
  BookOpen, Sparkles, Scale, Layers
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend
} from 'recharts';
import {
  BASELINE_SCENARIO, PRESET_SCENARIOS, calculateScenarioImpact
} from '../../data/scenariosData';
import DemoDataBadge from '../../components/common/DemoDataBadge';
import { DisclosureAccordion, ResearchNote } from '../../components/common/ProgressiveDisclosure';

export default function ScenariosPage({ evidenceMode = false }) {
  // Custom slider state
  const [oilPrice, setOilPrice] = useState(BASELINE_SCENARIO.oilPrice);
  const [repoRate, setRepoRate] = useState(BASELINE_SCENARIO.repoRate);
  const [usdInr, setUsdInr] = useState(BASELINE_SCENARIO.usdInr);
  const [capexGrowth, setCapexGrowth] = useState(BASELINE_SCENARIO.capexGrowth);
  const [monsoonDev, setMonsoonDev] = useState(BASELINE_SCENARIO.monsoonDev);
  const [activePreset, setActivePreset] = useState(null);

  // Apply preset scenario
  const applyPreset = (preset) => {
    setActivePreset(preset.id);
    setOilPrice(preset.parameters.oilPrice);
    setRepoRate(preset.parameters.repoRate);
    setUsdInr(preset.parameters.usdInr);
    setCapexGrowth(preset.parameters.capexGrowth);
    setMonsoonDev(preset.parameters.monsoonDev);
  };

  // Reset to baseline
  const resetToBaseline = () => {
    setActivePreset(null);
    setOilPrice(BASELINE_SCENARIO.oilPrice);
    setRepoRate(BASELINE_SCENARIO.repoRate);
    setUsdInr(BASELINE_SCENARIO.usdInr);
    setCapexGrowth(BASELINE_SCENARIO.capexGrowth);
    setMonsoonDev(BASELINE_SCENARIO.monsoonDev);
  };

  // Calculate dynamic simulation response
  const simResults = useMemo(() => {
    return calculateScenarioImpact({
      oilPrice,
      repoRate,
      usdInr,
      capexGrowth,
      monsoonDev
    });
  }, [oilPrice, repoRate, usdInr, capexGrowth, monsoonDev]);

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <Sliders className="w-3.5 h-3.5" />
            <span>MODULE 6: SCENARIO STRESS SIMULATOR & POLICY TRADE-OFFS</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            "What-If?" Macroeconomic Policy Lab
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans">
            Stress-test national economic outcomes under counterfactual commodity price surges, central bank interest rate hikes, and fiscal stimuli.
          </p>
        </div>

        <button
          onClick={resetToBaseline}
          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-soft-olive bg-white hover:bg-pale-olive text-xs font-mono font-semibold text-charcoal shadow-2xs transition"
        >
          <RotateCcw className="w-3.5 h-3.5 text-olive-700" />
          <span>Reset to Baseline</span>
        </button>
      </div>

      {/* ── Simulation Guardrail Banner ── */}
      <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive flex items-start space-x-3 text-xs text-charcoal">
        <ShieldAlert className="w-5 h-5 text-olive-800 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-deep-olive font-serif">
            Simulated Trade-Off Notice:
          </span>{' '}
          <span className="text-muted-grey leading-relaxed text-[11px]">
            Hypothetical scenario outcomes reflect partial-equilibrium macroeconomic elasticities. Every policy option involves opportunity costs;
            simulations demonstrate directional trade-offs rather than guaranteed deterministic forecasts.
          </span>
        </div>
      </div>

      {/* ── Preset Scenarios Toolbar ── */}
      <div className="space-y-2">
        <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800">
          CURATED STRESS PRESETS (ONE-CLICK APPLICATION)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {PRESET_SCENARIOS.map(preset => (
            <button
              key={preset.id}
              onClick={() => applyPreset(preset)}
              className={`p-3 rounded-xl border text-left transition ${
                activePreset === preset.id
                  ? 'bg-pale-olive border-olive-600 shadow-2xs ring-1 ring-olive-600/30'
                  : 'bg-white border-soft-olive hover:border-olive-300'
              }`}
            >
              <div className="font-bold text-xs font-serif text-charcoal">{preset.name}</div>
              <div className="text-[10px] text-muted-grey mt-0.5 font-sans line-clamp-2">
                {preset.description}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ── Main Simulation Lab Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Interactive Policy Sliders (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-soft-olive">
            <span className="text-[10px] font-mono uppercase font-bold text-olive-800">
              POLICY & EXOGENOUS LEVERS
            </span>
            <SlidersHorizontal className="w-4 h-4 text-olive-600" />
          </div>

          {/* Slider 1: Brent Crude Oil */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-charcoal font-semibold">Brent Crude Oil ($/bbl)</span>
              <span className="font-bold text-olive-800">${oilPrice.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="50"
              max="130"
              step="1"
              value={oilPrice}
              onChange={(e) => { setOilPrice(parseFloat(e.target.value)); setActivePreset(null); }}
              className="w-full accent-olive-700 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-muted-grey">
              <span>$50 (Downturn)</span>
              <span>Baseline: $74.20</span>
              <span>$130 (Shock)</span>
            </div>
          </div>

          {/* Slider 2: RBI Policy Repo Rate */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-charcoal font-semibold">RBI Policy Repo Rate</span>
              <span className="font-bold text-olive-800">{repoRate.toFixed(2)}%</span>
            </div>
            <input
              type="range"
              min="5.00"
              max="8.00"
              step="0.25"
              value={repoRate}
              onChange={(e) => { setRepoRate(parseFloat(e.target.value)); setActivePreset(null); }}
              className="w-full accent-olive-700 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-muted-grey">
              <span>5.00% (Accommodative)</span>
              <span>Baseline: 6.50%</span>
              <span>8.00% (Hawkish)</span>
            </div>
          </div>

          {/* Slider 3: USD / INR Exchange Rate */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-charcoal font-semibold">Exchange Rate (USD/INR)</span>
              <span className="font-bold text-olive-800">₹{usdInr.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="78"
              max="92"
              step="0.1"
              value={usdInr}
              onChange={(e) => { setUsdInr(parseFloat(e.target.value)); setActivePreset(null); }}
              className="w-full accent-olive-700 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-muted-grey">
              <span>₹78 (Appreciation)</span>
              <span>Baseline: ₹83.82</span>
              <span>₹92 (Depreciation)</span>
            </div>
          </div>

          {/* Slider 4: Public Capex Growth */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-charcoal font-semibold">Central Capex Growth</span>
              <span className="font-bold text-olive-800">+{capexGrowth.toFixed(1)}% YoY</span>
            </div>
            <input
              type="range"
              min="-10"
              max="30"
              step="1"
              value={capexGrowth}
              onChange={(e) => { setCapexGrowth(parseFloat(e.target.value)); setActivePreset(null); }}
              className="w-full accent-olive-700 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-muted-grey">
              <span>-10% (Austerity)</span>
              <span>Baseline: +11.2%</span>
              <span>+30% (Heavy Stimulus)</span>
            </div>
          </div>

          {/* Slider 5: Monsoon Rainfall Deviation */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-charcoal font-semibold">Monsoon Rainfall Deviation</span>
              <span className="font-bold text-olive-800">
                {monsoonDev >= 0 ? '+' : ''}{monsoonDev.toFixed(1)}% vs Normal
              </span>
            </div>
            <input
              type="range"
              min="-25"
              max="25"
              step="1"
              value={monsoonDev}
              onChange={(e) => { setMonsoonDev(parseFloat(e.target.value)); setActivePreset(null); }}
              className="w-full accent-olive-700 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-muted-grey">
              <span>-25% (Drought)</span>
              <span>Baseline: +2.0%</span>
              <span>+25% (Surplus)</span>
            </div>
          </div>
        </div>

        {/* Right Column: Comparative Macro Outcomes & Progressive Dossiers (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 1: EXECUTIVE SIMULATION OUTCOMES (DEFAULT) ────── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-soft-olive">
              <div>
                <span className="text-[10px] font-mono uppercase font-bold text-olive-800">
                  SIMULATION RESULTS
                </span>
                <h3 className="text-xl font-bold font-serif text-deep-olive">
                  Baseline vs. Modified Scenario
                </h3>
              </div>
              <DemoDataBadge inline />
            </div>

            {/* Comparative Outcome Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {/* Real GDP Growth */}
              <div className="p-3.5 rounded-2xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] font-mono text-muted-grey">REAL GDP GROWTH</div>
                <div className="text-xl font-bold font-display text-charcoal mt-1">
                  {simResults.simGdp}%
                </div>
                <div className="text-[11px] font-mono font-semibold mt-0.5">
                  <span className={simResults.gdpDelta >= 0 ? 'text-olive-700' : 'text-olive-900'}>
                    {simResults.gdpDelta >= 0 ? '+' : ''}{simResults.gdpDelta} pp
                  </span>
                  <span className="text-[9px] text-muted-grey block">vs 7.4% baseline</span>
                </div>
              </div>

              {/* CPI Inflation */}
              <div className="p-3.5 rounded-2xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] font-mono text-muted-grey">CPI INFLATION</div>
                <div className="text-xl font-bold font-display text-charcoal mt-1">
                  {simResults.simCpi}%
                </div>
                <div className="text-[11px] font-mono font-semibold mt-0.5">
                  <span className={simResults.cpiDelta <= 0 ? 'text-olive-700' : 'text-olive-900'}>
                    {simResults.cpiDelta >= 0 ? '+' : ''}{simResults.cpiDelta} pp
                  </span>
                  <span className="text-[9px] text-muted-grey block">vs 3.8% baseline</span>
                </div>
              </div>

              {/* Fiscal Deficit */}
              <div className="p-3.5 rounded-2xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] font-mono text-muted-grey">FISCAL DEFICIT</div>
                <div className="text-xl font-bold font-display text-charcoal mt-1">
                  {simResults.simFiscal}%
                </div>
                <div className="text-[11px] font-mono font-semibold mt-0.5">
                  <span className={simResults.fiscalDelta <= 0 ? 'text-olive-700' : 'text-olive-900'}>
                    {simResults.fiscalDelta >= 0 ? '+' : ''}{simResults.fiscalDelta} pp
                  </span>
                  <span className="text-[9px] text-muted-grey block">vs 4.9% baseline</span>
                </div>
              </div>

              {/* CAD % of GDP */}
              <div className="p-3.5 rounded-2xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] font-mono text-muted-grey">CURRENT ACCOUNT</div>
                <div className="text-xl font-bold font-display text-charcoal mt-1">
                  {simResults.simCad}%
                </div>
                <div className="text-[11px] font-mono font-semibold mt-0.5">
                  <span className={simResults.cadDelta <= 0 ? 'text-olive-700' : 'text-olive-900'}>
                    {simResults.cadDelta >= 0 ? '+' : ''}{simResults.cadDelta} pp
                  </span>
                  <span className="text-[9px] text-muted-grey block">vs -1.1% baseline</span>
                </div>
              </div>
            </div>

            {/* Qualitative Narrative Synthesis */}
            <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive space-y-2">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800 flex items-center space-x-1.5">
                <Info className="w-3.5 h-3.5 text-olive-600" />
                <span>DYNAMIC MACROECONOMIC TRANSMISSION NARRATIVE</span>
              </div>
              <p className="text-xs text-charcoal font-sans leading-relaxed">
                {simResults.narrative}
              </p>
            </div>
          </div>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 2: DETAILED ECONOMIC ANALYSIS (PROGRESSIVE) ──── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <DisclosureAccordion
            title="Explore Detailed Economic Analysis & Sectoral Trade-Offs"
            subtitle="7-part scenario simulation breakdown: transmission mechanics, disaggregated sectoral impacts, and opportunity costs."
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
                    1. COUNTERFACTUAL SCENARIO RATIONALE
                  </span>
                  <p className="text-charcoal leading-relaxed text-[11px]">
                    Simulates simultaneous macro shocks (Crude: ${oilPrice.toFixed(1)}, Repo: {repoRate.toFixed(2)}%, FX: ₹{usdInr.toFixed(2)}, Capex: +{capexGrowth.toFixed(1)}%, Monsoon: {monsoonDev >= 0 ? '+' : ''}{monsoonDev.toFixed(1)}%) against steady-state baseline.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    2. ELASTICITY SCOPE & MEASUREMENT
                  </span>
                  <p className="text-muted-grey leading-relaxed text-[11px]">
                    Quantifies the marginal response of national output, retail prices, and external/fiscal balances using historical econometric sensitivity coefficients.
                  </p>
                </div>
              </div>

              {/* Question 3 & 4 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    3. WHY POLICY TRADE-OFFS MATTER
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    No macroeconomic policy is costless. Attempting to suppress inflation via aggressive rate hikes slows corporate investment; subsidizing energy prices widens the fiscal deficit.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                    4. PRIMARY SHOCK DRIVERS
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    Exogenous commodity price swings and weather anomalies represent supply shocks; interest rate shifts and public capex allocations represent deliberate domestic policy interventions.
                  </p>
                </div>
              </div>

              {/* Question 5 & 6: Disaggregated Sectoral Impacts */}
              <div className="space-y-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                  5 & 6. DISAGGREGATED SECTORAL CONSEQUENCES
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-white border border-soft-olive space-y-1">
                    <h5 className="font-bold font-serif text-deep-olive">Agriculture & Rural Consumption</h5>
                    <p className="text-muted-grey text-[11px] leading-relaxed">
                      Monsoon deviation of {monsoonDev >= 0 ? '+' : ''}{monsoonDev.toFixed(1)}% directly alters kharif crop output. A deficit drives rural distress borrowing; a surplus boosts rural two-wheeler purchases and FMCG volumes.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-soft-olive space-y-1">
                    <h5 className="font-bold font-serif text-deep-olive">Automobiles & Discretionary Capex</h5>
                    <p className="text-muted-grey text-[11px] leading-relaxed">
                      Repo rate changes transmit to retail auto and home loan EMIs within 30 days. Current simulated rate of {repoRate.toFixed(2)}% alters EMI affordability for middle-income urban households.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-soft-olive space-y-1">
                    <h5 className="font-bold font-serif text-deep-olive">Transportation & Logistics</h5>
                    <p className="text-muted-grey text-[11px] leading-relaxed">
                      Crude price at ${oilPrice.toFixed(1)}/bbl shifts diesel and aviation turbine fuel (ATF) input costs, impacting freight transport freight rates with a 2-4 week lag.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-soft-olive space-y-1">
                    <h5 className="font-bold font-serif text-deep-olive">Banking Sector Net Interest Margins</h5>
                    <p className="text-muted-grey text-[11px] leading-relaxed">
                      Rate shifts create timing mismatches between rapid loan repricing (EBLR) and lagged deposit rate adjustments, temporarily expanding bank margins before deposit costs catch up.
                    </p>
                  </div>
                </div>
              </div>

              {/* Question 7: Opportunity Costs */}
              <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                  7. UNAVOIDABLE OPPORTUNITY COSTS & EQUILIBRIUM TRADE-OFFS
                </span>
                <p className="text-charcoal leading-relaxed text-[11px]">
                  {simResults.narrative}
                </p>
              </div>
            </div>
          </DisclosureAccordion>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 3: ELASTICITY MATRIX & TRADE-OFF COST (PROGRESSIVE) */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <DisclosureAccordion
            title="Econometric Elasticity Matrix, Equations & Opportunity Cost Assumptions"
            subtitle="Review structural equations, elasticity parameters, and partial-equilibrium assumptions."
            icon={ShieldAlert}
            badge="Layer 3 Elasticities"
            badgeColor="gold"
            defaultOpen={false}
          >
            <div className="space-y-4 pt-3 text-xs font-mono">
              <div className="bg-card p-4 rounded-xl border border-callout-amber-border space-y-2">
                <span className="text-[10px] font-bold text-callout-amber-text uppercase tracking-wider">
                  STRUCTURAL PARTIAL-EQUILIBRIUM ELASTICITY SPECIFICATION
                </span>
                <p className="text-charcoal font-sans text-xs leading-relaxed">
                  Total differential simulation response vectors are computed via calibrated econometric elasticities:
                  <code className="block my-2 p-2 rounded-lg bg-pale-olive/60 font-mono text-[11px] text-deep-olive border border-soft-olive">
                    {"Delta GDP = 0.055 * Delta Capex - 0.015 * Delta Oil - 0.20 * Delta Repo + 0.03 * Delta Monsoon"}
                  </code>
                  <code className="block my-2 p-2 rounded-lg bg-pale-olive/60 font-mono text-[11px] text-deep-olive border border-soft-olive">
                    {"Delta CPI = 0.025 * Delta Oil + 0.04 * Delta FX - 0.15 * Delta Repo - 0.05 * Delta Monsoon"}
                  </code>
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-soft-olive grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-muted-grey">Oil-CAD Sensitivity:</span>
                  <div className="font-bold text-charcoal mt-0.5">-$4.5 Billion CAD per +$10/bbl Brent</div>
                </div>
                <div>
                  <span className="text-muted-grey">Capex Multiplier:</span>
                  <div className="font-bold text-charcoal mt-0.5">1.25x Long-Term Output Multiplier</div>
                </div>
                <div>
                  <span className="text-muted-grey">Model Type:</span>
                  <div className="font-bold text-charcoal mt-0.5">Calibrated Structural Elasticity Matrix</div>
                </div>
                <div>
                  <span className="text-muted-grey">Epistemic Status:</span>
                  <div className="font-bold text-olive-800 mt-0.5">Partial-Equilibrium Simulation</div>
                </div>
              </div>
            </div>
          </DisclosureAccordion>
        </div>
      </div>
    </div>
  );
}
