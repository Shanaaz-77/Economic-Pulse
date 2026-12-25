import React, { useState, useEffect } from 'react';
import {
  Sparkles, X, ShieldAlert, TrendingUp, TrendingDown,
  Info, AlertTriangle, BookOpen, Layers,
  Compass, Calculator, HelpCircle, FileText, Copy, Check,
  ExternalLink, BarChart3, Activity, ShieldCheck
} from 'lucide-react';
import MarketsService from '../../services/marketsService';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../i18n/LanguageContext';

/**
 * AIInvestmentModal — Institutional Financial Research Terminal Interface
 * 
 * Architecture:
 * - Fixed Header (Region A): Asset title, ticker, category, real-time price & movement, risk metrics, close button.
 * - Fixed Disclaimer (Region B): Compact single-line regulatory & educational disclosure strip.
 * - Fixed Navigation (Region C): 4 spacious, responsive tabs with clear active indicators.
 * - Scrollable Content Area: Dedicated scrollable viewport containing full analytical dossiers.
 * - Fixed Footer: Pinned command bar with report copy trigger and modal dismissal.
 */
export default function AIInvestmentModal({ asset, isOpen, onClose }) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const { t, td } = useLanguage();
  const [activeTab, setActiveTab] = useState('investigation'); // 'investigation' | 'simulation' | 'report' | 'transparency'
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [authRequired, setAuthRequired] = useState(false);

  // Simulation inputs
  const [simAmount, setSimAmount] = useState(10000);
  const [simHorizon, setSimHorizon] = useState(1);
  const [simOutcomes, setSimOutcomes] = useState([]);
  const [simLoading, setSimLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // Fetch AI investigation data when asset changes, modal opens, or auth state changes
  useEffect(() => {
    if (!isOpen || !asset?.id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setAuthRequired(false);

    MarketsService.getInvestmentInvestigation(asset.id)
      .then(res => {
        if (!cancelled) {
          setData(res);
          setSimOutcomes(res.default_simulation || []);
          setLoading(false);
        }
      })
      .catch(err => {
        if (!cancelled) {
          if (err?.status === 401) {
            setAuthRequired(true);
            setLoading(false);
            return;
          }
          console.error("AI Investment Investigation failed:", err);
          setError(err?.message || "Failed to generate AI investment dossier from server.");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, asset?.id, isAuthenticated]);

  // Handle dynamic simulation trigger
  const runDynamicSimulation = (amount, horizon) => {
    setSimAmount(amount);
    setSimHorizon(horizon);
    if (!asset?.id) return;

    setSimLoading(true);
    MarketsService.simulateInvestment(asset.id, {
      amount: Number(amount),
      horizon_years: Number(horizon)
    })
      .then(res => {
        setSimOutcomes(res.outcomes);
        setSimLoading(false);
      })
      .catch(err => {
        console.error("Simulation request failed, falling back to local calculation:", err);
        // Fallback local calculation using standard compound formula V = P * (1 + r)^n
        if (data?.scenarios) {
          const outcomes = data.scenarios.map(s => {
            const r = s.assumed_return_percent / 100.0;
            const endVal = Number(amount) * Math.pow(1.0 + r, Number(horizon));
            const gainLoss = endVal - Number(amount);
            return {
              scenario_type: s.scenario_type,
              title: s.title,
              assumed_return_percent: s.assumed_return_percent,
              initial_investment: Number(amount),
              duration_years: Number(horizon),
              ending_value: Number(endVal.toFixed(2)),
              total_gain_loss: Number(gainLoss.toFixed(2)),
              percent_change: Number(((gainLoss / Number(amount)) * 100).toFixed(2)),
              cagr_percent: s.assumed_return_percent,
              directional_badge: s.assumed_return_percent > 0 ? 'favourable' : 'adverse'
            };
          });
          setSimOutcomes(outcomes);
        }
        setSimLoading(false);
      });
  };

  // Keyboard shortcut to close (Escape)
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !asset) return null;

  const currentPrice = asset.current_price ?? asset.currentPrice ?? null;
  const changePercent = asset.change_percent ?? asset.changePercent ?? null;
  const changePoints = asset.change_points ?? asset.changePoints ?? null;
  const isUp = typeof changePercent === 'number' && changePercent >= 0;

  const copyReport = () => {
    if (!data?.report) return;
    const rep = data.report;
    const text = `ECONOMIC PULSE — AI INVESTMENT INVESTIGATION REPORT
Target Asset: ${data.instrument_name} (${data.category})
Latest Verified Value: ${data.current_price !== null && data.current_price !== undefined ? `${data.current_price} ${data.unit}` : 'Unavailable (License Required)'}
Data Status: ${data.data_status} (Observation: ${data.observation_timestamp || 'Unavailable'})
Analysis Timestamp: ${new Date(data.analysis_timestamp).toLocaleString('en-IN')}

1. EXECUTIVE SUMMARY
${rep.executive_summary}

2. CURRENT ASSET CONDITIONS
${rep.current_asset_conditions}

3. MACRO ENVIRONMENT
${rep.macro_environment}

4. POSITIVE DRIVERS
${rep.positive_drivers_summary}

5. DOWNSIDE RISKS
${rep.downside_risks_summary}

6. HISTORICAL BEHAVIOUR
${rep.historical_behaviour}

7. SCENARIO ANALYSIS
${rep.scenario_analysis_summary}

8. RISK CONSIDERATIONS
${rep.risk_considerations}

9. FACTORS TO MONITOR
${rep.factors_to_monitor}

10. METHODOLOGY AND LIMITATIONS
${rep.methodology_and_limitations}

11. DATA SOURCES & PROVENANCE
${rep.data_sources.join(', ')}

DISCLAIMER: Strictly for educational analysis. Not investment advice.`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 md:p-6 bg-charcoal/70 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-investment-modal-title"
      onClick={onClose}
    >
      {/* 
        MODAL CONTAINER 
        Strict column flexbox with fixed header, fixed disclaimer, fixed tabs,
        scrollable content area, and fixed footer.
      */}
      <div
        className="relative w-full max-w-6xl h-[88vh] max-h-[920px] bg-card rounded-2xl border border-soft-olive shadow-2xl flex flex-col overflow-hidden animate-fadeIn"
        onClick={e => e.stopPropagation()}
      >
        {/* ══════════════════════════════════════════════════════════════════════ */}
        {/* REGION A — FIXED ASSET HEADER                                         */}
        {/* ══════════════════════════════════════════════════════════════════════ */}
        <div className="shrink-0 bg-gradient-to-r from-[#28301E] via-[#38432A] to-[#4A5737] px-6 sm:px-8 py-5 text-white border-b border-olive-800/80">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            
            {/* Left Column: Asset Title, Category, Ticker & Macro Link */}
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center space-x-2 text-[10px] font-mono tracking-[0.18em] uppercase text-olive-300">
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{t('markets.aiTerminalSubtitle', 'AI INVESTMENT INTELLIGENCE · MACRO RESEARCH TERMINAL')}</span>
              </div>

              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 id="ai-investment-modal-title" className="text-2xl sm:text-3xl font-serif font-bold text-[#F8F7F4] tracking-tight">
                  {td(asset.name)}
                </h2>
                <span className="text-xs font-mono font-medium text-olive-200 px-2 py-0.5 rounded-md bg-white/10 border border-white/15">
                  {asset.ticker}
                </span>
                <span className="text-xs font-mono font-semibold text-emerald-200 px-2.5 py-0.5 rounded-full bg-emerald-950/60 border border-emerald-500/30">
                  {td(asset.category)}
                </span>
              </div>

              <p className="text-xs text-olive-100/80 font-sans leading-relaxed line-clamp-2">
                {td(asset.macro_link || asset.macroLink || "Causal transmission analysis, upside catalysts, downside risks, and scenario boundary stress testing.")}
              </p>
            </div>

            {/* Right Column: Price Display Block & Close Button */}
            <div className="flex items-center justify-between md:justify-end gap-3.5 shrink-0">
              {/* Asset Value Card */}
              <div className="bg-white/10 border border-white/15 px-4 py-2.5 rounded-xl backdrop-blur-xs text-right min-w-[165px]">
                <div className="text-xl sm:text-2xl font-bold font-mono text-white tracking-tight">
                  {typeof currentPrice === 'number'
                    ? (currentPrice > 1000 ? currentPrice.toLocaleString('en-IN') : currentPrice.toFixed(2))
                    : 'Unavailable'}
                  {typeof currentPrice === 'number' && asset.unit && (
                    <span className="text-xs font-normal text-olive-200 ml-1">{asset.unit}</span>
                  )}
                </div>
                {typeof changePercent === 'number' && typeof changePoints === 'number' ? (
                  <div className="flex items-center justify-end space-x-1.5 text-xs font-mono font-bold mt-0.5">
                    <span className={isUp ? 'text-emerald-300' : 'text-rose-300'}>
                      {isUp ? '+' : ''}{changePercent}%
                    </span>
                    <span className="text-white/60 text-[11px] font-normal">
                      ({changePoints > 0 ? '+' : ''}{changePoints.toFixed(2)})
                    </span>
                  </div>
                ) : (
                  <div className="text-[11px] font-mono text-amber-200 mt-0.5">
                    {asset.data_status || 'SOURCE UNAVAILABLE'}
                  </div>
                )}
              </div>

              {/* Close Button — Prominent, accessible, cleanly separated */}
              <button
                onClick={onClose}
                className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/90 hover:text-white border border-white/20 transition-all active:scale-95 shadow-xs"
                aria-label="Close AI Investment modal"
                title="Close modal (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

          </div>

          {/* Secondary Metadata Strip */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3.5 pt-3 border-t border-white/15 text-[11px] font-mono text-olive-200">
            {data && (
              <>
                <div className="flex items-center space-x-1.5">
                  <span className="text-white/50">{t('markets.volatility', 'Volatility')}:</span>
                  <span className="font-bold text-white">{data.volatility_annualized}% p.a.</span>
                </div>
                <span className="text-white/20">·</span>
                <div className="flex items-center space-x-1.5">
                  <span className="text-white/50">{t('markets.regime', 'Regime')}:</span>
                  <span className="font-semibold text-olive-100">{td(data.volatility_regime)}</span>
                </div>
                <span className="text-white/20">·</span>
                <div className="flex items-center space-x-1">
                  <span className="px-2 py-0.2 rounded bg-amber-400/20 text-amber-200 border border-amber-300/30 text-[10px] font-bold uppercase">
                    {td(data.data_status || 'Demo Benchmark Series')}
                  </span>
                </div>
              </>
            )}
            <div className="md:ml-auto flex items-center space-x-1.5 text-white/60 text-[10px]">
              <span>{t('common.source', 'Source')}:</span>
              <span className="text-white/80">{td(asset.data_source || 'Official National Exchange / RBI')}</span>
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════════ */}
        {/* REGION B — FIXED COMPACT DISCLAIMER STRIP                             */}
        {/* ══════════════════════════════════════════════════════════════════════ */}
        <div className="shrink-0 bg-amber-50/90 border-b border-amber-200/80 px-6 sm:px-8 py-2 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-2.5 overflow-hidden">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span className="text-amber-950 font-sans truncate sm:whitespace-normal">
              <strong className="font-semibold text-amber-900">{t('markets.educationalResearchOnly', 'Educational & Macroeconomic Research Only:')}</strong> {t('markets.noInvestmentAdvice', 'Economic Pulse does not offer investment advice or return guarantees. Boundary simulations are illustrative.')}
            </span>
          </div>
          <span className="hidden lg:inline-block text-[11px] font-mono text-amber-800/80 shrink-0 font-medium">
            {t('markets.nonAdvisoryTerminal', 'Non-Advisory Research Terminal')}
          </span>
        </div>

        {/* ══════════════════════════════════════════════════════════════════════ */}
        {/* REGION C — FIXED NAVIGATION TABS                                      */}
        {/* ══════════════════════════════════════════════════════════════════════ */}
        <div className="shrink-0 bg-warm-white border-b border-soft-olive px-6 sm:px-8 pt-3 flex items-center justify-between overflow-x-auto custom-scrollbar">
          <div className="flex space-x-2 sm:space-x-3">
            {[
              { id: 'investigation', label: t('markets.tabInvestigation', '1. AI Macro Investigation'), icon: Compass },
              { id: 'simulation', label: t('markets.tabSimulation', '2. "If I Invest ₹10,000..." Simulation'), icon: Calculator },
              { id: 'report', label: t('markets.tabReport', '3. Structured Research Report'), icon: FileText },
              { id: 'transparency', label: t('markets.tabTransparency', '4. AI Transparency & Audit'), icon: HelpCircle }
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 sm:px-5 py-2.5 rounded-t-xl text-xs font-mono font-bold transition flex items-center space-x-2 border-b-2 whitespace-nowrap ${
                    isActive
                      ? 'border-olive-800 text-deep-olive bg-white shadow-2xs'
                      : 'border-transparent text-muted-grey hover:text-charcoal hover:bg-white/60'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-olive-700' : 'text-muted-grey'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════════ */}
        {/* SCROLLABLE CONTENT AREA (Only this region scrolls)                    */}
        {/* ══════════════════════════════════════════════════════════════════════ */}
        <div className="flex-1 min-h-0 overflow-y-auto p-6 sm:p-8 bg-warm-white custom-scrollbar">
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center space-y-4">
              <div className="w-10 h-10 border-3 border-olive-300 border-t-olive-800 rounded-full animate-spin" />
              <div className="text-center space-y-1">
                <p className="text-sm font-serif font-bold text-deep-olive">{t('markets.synthesizingTitle', 'Synthesizing Macroeconomic Intelligence')}</p>
                <p className="text-xs font-mono text-muted-grey">{t('markets.synthesizingSub', 'Evaluating causal matrices, transmission channels & scenario boundaries…')}</p>
              </div>
            </div>
          ) : authRequired ? (
            <div className="p-8 bg-card border border-soft-olive rounded-2xl text-center space-y-4 max-w-lg mx-auto my-12 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-pale-olive border border-soft-olive text-olive-800 mx-auto flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="font-serif font-bold text-lg text-deep-olive">
                Registered Account Required
              </h3>
              <p className="text-xs font-sans text-muted-grey leading-relaxed">
                AI Macroeconomic Investigations and scenario stress simulations are protected analytical tools available to signed-in Registered Users and Administrators.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="px-5 py-2 bg-sidebar-olive hover:bg-olive-800 text-white rounded-xl text-xs font-semibold transition"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="px-5 py-2 border border-soft-olive bg-warm-white hover:bg-pale-olive text-deep-olive rounded-xl text-xs font-semibold transition"
                >
                  Create Account
                </button>
              </div>
            </div>
          ) : error ? (
            <div className="p-8 bg-red-50/80 border border-red-200 rounded-2xl text-red-900 text-center space-y-3 max-w-lg mx-auto my-12">
              <ShieldAlert className="w-10 h-10 text-red-600 mx-auto" />
              <h3 className="font-serif font-bold text-base text-red-950">Investigation Dossier Unavailable</h3>
              <p className="text-xs font-sans text-red-800/90 leading-relaxed">{error}</p>
              <button
                onClick={onClose}
                className="px-5 py-2 bg-red-800 hover:bg-red-900 text-white rounded-xl text-xs font-mono font-semibold transition"
              >
                Close Window
              </button>
            </div>
          ) : (
            <>
              {/* ────────────────────────────────────────────────────────────── */}
              {/* TAB 1: AI MACRO INVESTIGATION                                  */}
              {/* ────────────────────────────────────────────────────────────── */}
              {activeTab === 'investigation' && (
                <div className="space-y-8 max-w-6xl mx-auto">
                  
                  {/* Section 1: Investment Context & Macro Environment */}
                  <div className="bg-white rounded-2xl p-6 border border-soft-olive shadow-xs space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-soft-olive gap-2">
                      <div className="flex items-center space-x-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-olive-700" />
                        <h3 className="text-sm sm:text-base font-bold font-serif text-deep-olive uppercase tracking-wide">
                          1. Current Investment Context & Macro Environment
                        </h3>
                      </div>
                      <span className="text-[11px] font-mono text-olive-800 font-semibold bg-pale-olive px-3 py-1 rounded-md border border-soft-olive self-start sm:self-auto">
                        6 Macroeconomic Factors Analyzed
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-charcoal/85 leading-relaxed font-sans max-w-3xl">
                      The AI investigates prevailing macroeconomic indicators and evaluates whether each acts as a positive tailwind, headwind, or neutral transmission mechanism for <strong>{data.instrument_name}</strong> under current cycle dynamics.
                    </p>

                    {/* Macro Factor Cards Grid — Responsive 3-col on desktop, 2-col on tablet, 1-col on mobile */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4.5 pt-1">
                      {data.investment_context.map((ctx, idx) => {
                        const isTailwind = ctx.impact_direction.toLowerCase().includes('tailwind');
                        const isHeadwind = ctx.impact_direction.toLowerCase().includes('headwind');
                        return (
                          <div
                            key={idx}
                            className="p-4 sm:p-5 rounded-xl bg-warm-white border border-soft-olive shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between space-y-3"
                          >
                            <div>
                              {/* TOP: Factor Name + Badge (Never colliding, ample horizontal room) */}
                              <div className="flex items-start justify-between gap-3 pb-2 border-b border-soft-olive/60">
                                <h4 className="text-xs sm:text-sm font-bold font-serif text-deep-olive leading-snug flex-1">
                                  {ctx.factor_name}
                                </h4>
                                <span
                                  className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider ${
                                    isTailwind
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                      : isHeadwind
                                      ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                      : 'bg-slate-100 text-slate-700 border border-slate-300'
                                  }`}
                                >
                                  {ctx.impact_direction}
                                </span>
                              </div>

                              {/* MIDDLE: Observation & Current State */}
                              <div className="mt-2.5 mb-2">
                                <div className="text-[10px] font-mono uppercase text-muted-grey font-semibold">
                                  Observed Metric:
                                </div>
                                <div className="text-xs font-mono text-charcoal font-bold mt-0.5 bg-white p-2 rounded-lg border border-soft-olive">
                                  {ctx.current_state}
                                </div>
                              </div>
                            </div>

                            {/* BOTTOM: Relationship to Asset Explanation */}
                            <div className="pt-2 border-t border-soft-olive/60">
                              <div className="text-[10px] font-mono uppercase text-olive-800 font-semibold mb-1">
                                Transmission Mechanism:
                              </div>
                              <p className="text-xs text-charcoal/80 leading-relaxed font-sans">
                                {ctx.relationship_to_asset}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Section 2: What Could Drive This Asset Upwards? (Catalyst Investigation) */}
                  <div className="bg-white rounded-2xl p-6 border border-soft-olive shadow-xs space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-soft-olive gap-2">
                      <div className="flex items-center space-x-2.5">
                        <TrendingUp className="w-4 h-4 text-emerald-700" />
                        <h3 className="text-sm sm:text-base font-bold font-serif text-deep-olive uppercase tracking-wide">
                          2. What Could Drive This Asset Upwards? (Catalyst Investigation)
                        </h3>
                      </div>
                      <span className="text-[11px] font-mono text-emerald-800 font-semibold bg-emerald-50 px-3 py-1 rounded-md border border-emerald-200 self-start sm:self-auto">
                        Asset-Specific Upside Channels
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4.5 pt-1">
                      {data.positive_drivers.map((drv, idx) => (
                        <div key={idx} className="p-5 rounded-xl bg-warm-white border border-soft-olive shadow-2xs space-y-3.5">
                          <div className="flex items-start justify-between gap-3 pb-2 border-b border-soft-olive/60">
                            <h4 className="text-sm font-bold text-deep-olive font-serif leading-snug flex-1">
                              {drv.factor}
                            </h4>
                            <span className="shrink-0 text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-white text-olive-900 border border-soft-olive font-semibold">
                              {drv.evidence_status}
                            </span>
                          </div>

                          <div className="text-xs space-y-2.5 font-sans">
                            <div>
                              <span className="font-semibold text-deep-olive block font-mono text-[11px] uppercase">What it is:</span>
                              <p className="text-charcoal/90 mt-0.5 leading-relaxed">{drv.what_it_is}</p>
                            </div>
                            <div>
                              <span className="font-semibold text-deep-olive block font-mono text-[11px] uppercase">Why it matters:</span>
                              <p className="text-muted-grey mt-0.5 leading-relaxed">{drv.why_it_matters}</p>
                            </div>
                            <div className="bg-emerald-50/70 p-3 rounded-lg border border-emerald-200/80">
                              <span className="font-semibold text-emerald-900 block font-mono text-[11px] uppercase">Price Transmission:</span>
                              <p className="text-emerald-950 mt-0.5 leading-relaxed font-sans">{drv.how_it_influences}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Section 3: What Could Cause Losses? (Dedicated Risk Investigation) */}
                  <div className="bg-white rounded-2xl p-6 border border-soft-olive shadow-xs space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-soft-olive gap-2">
                      <div className="flex items-center space-x-2.5">
                        <TrendingDown className="w-4 h-4 text-rose-600" />
                        <h3 className="text-sm sm:text-base font-bold font-serif text-deep-olive uppercase tracking-wide">
                          3. What Could Cause Losses? (Downside Transmission Risk)
                        </h3>
                      </div>
                      <span className="text-[11px] font-mono text-rose-800 font-semibold bg-rose-50 px-3 py-1 rounded-md border border-rose-200 self-start sm:self-auto">
                        Vulnerability Stress Points
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4.5 pt-1">
                      {data.downside_risks.map((risk, idx) => (
                        <div key={idx} className="p-5 rounded-xl bg-warm-white border border-soft-olive shadow-2xs space-y-3.5">
                          <div className="flex items-start justify-between gap-3 pb-2 border-b border-soft-olive/60">
                            <h4 className="text-sm font-bold text-charcoal font-serif leading-snug flex-1">
                              {risk.risk_factor}
                            </h4>
                            <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                              risk.severity === 'High' ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-amber-100 text-amber-800 border border-amber-300'
                            }`}>
                              Severity: {risk.severity}
                            </span>
                          </div>

                          <div className="text-xs space-y-2.5 font-sans">
                            <div>
                              <span className="font-semibold text-deep-olive block font-mono text-[11px] uppercase">Transmission Mechanism:</span>
                              <p className="text-charcoal/90 mt-0.5 leading-relaxed">{risk.transmission_mechanism}</p>
                            </div>
                            <div className="bg-amber-50/70 p-3 rounded-lg border border-amber-200/80">
                              <span className="font-semibold text-amber-900 block font-mono text-[11px] uppercase">Countervailing Buffer / Mitigant:</span>
                              <p className="text-amber-950 mt-0.5 leading-relaxed font-sans">{risk.mitigating_buffer}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>
              )}

              {/* ────────────────────────────────────────────────────────────── */}
              {/* TAB 2: "IF I INVEST ₹10,000..." SIMULATOR                      */}
              {/* ────────────────────────────────────────────────────────────── */}
              {activeTab === 'simulation' && (
                <div className="space-y-8 max-w-6xl mx-auto">
                  
                  {/* Simulator Controls Card */}
                  <div className="bg-white rounded-2xl p-6 border border-soft-olive shadow-xs space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-soft-olive">
                      <div>
                        <div className="text-[10px] font-mono uppercase font-bold text-olive-700 tracking-wider">
                          INTERACTIVE SCENARIO SIMULATOR
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold font-serif text-deep-olive mt-0.5">
                          “If I invest in {data.instrument_name} under current conditions…”
                        </h3>
                      </div>
                      <div className="text-xs font-mono text-muted-grey bg-pale-olive px-3.5 py-1.5 rounded-lg border border-soft-olive self-start sm:self-auto">
                        Compounding Formula: <strong>V = P × (1 + r)ⁿ</strong>
                      </div>
                    </div>

                    {/* Inputs Row */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Investment Principal Input */}
                      <div className="space-y-2">
                        <label className="block text-xs font-mono text-charcoal font-bold">
                          Investment Principal (INR ₹):
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-2.5 text-muted-grey font-mono text-base font-semibold">₹</span>
                          <input
                            type="number"
                            min="1000"
                            step="1000"
                            value={simAmount}
                            onChange={e => runDynamicSimulation(Number(e.target.value) || 1000, simHorizon)}
                            className="w-full pl-9 pr-4 py-2.5 bg-warm-white border border-soft-olive rounded-xl text-base font-mono font-bold text-charcoal focus:outline-hidden focus:border-olive-600 focus:ring-1 focus:ring-olive-600 shadow-2xs"
                            placeholder="Enter amount"
                          />
                        </div>
                        {/* Quick Amount Buttons */}
                        <div className="flex flex-wrap gap-2 pt-1">
                          {[5000, 10000, 25000, 50000, 100000].map(amt => (
                            <button
                              key={amt}
                              onClick={() => runDynamicSimulation(amt, simHorizon)}
                              className={`px-3 py-1 rounded-lg text-xs font-mono transition ${
                                simAmount === amt
                                  ? 'bg-olive-800 text-white font-bold shadow-2xs'
                                  : 'bg-pale-olive text-muted-grey hover:bg-light-olive hover:text-charcoal'
                              }`}
                            >
                              ₹{amt.toLocaleString('en-IN')}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Horizon Duration Selection */}
                      <div className="space-y-2">
                        <label className="block text-xs font-mono text-charcoal font-bold">
                          Investment Duration Horizon:
                        </label>
                        <div className="grid grid-cols-3 gap-3">
                          {[
                            { y: 1, label: '1 Year', desc: 'Tactical Horizon' },
                            { y: 3, label: '3 Years', desc: 'Medium-Term' },
                            { y: 5, label: '5 Years', desc: 'Structural Cycle' }
                          ].map(h => (
                            <button
                              key={h.y}
                              onClick={() => runDynamicSimulation(simAmount, h.y)}
                              className={`p-3 rounded-xl border text-center transition ${
                                simHorizon === h.y
                                  ? 'bg-olive-800 text-white border-olive-900 shadow-xs'
                                  : 'bg-warm-white text-charcoal border-soft-olive hover:bg-pale-olive'
                              }`}
                            >
                              <div className="text-sm font-mono font-bold">{h.label}</div>
                              <div className={`text-[10px] mt-0.5 ${simHorizon === h.y ? 'text-olive-200' : 'text-muted-grey'}`}>
                                {h.desc}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] font-mono text-muted-grey bg-pale-olive/50 p-3 rounded-xl border border-soft-olive flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <span>Analytical Note: <strong>Illustrative Scenario Boundaries — Not Return Guarantees or Forecasts.</strong></span>
                      <span>Compounding: Annualized geometric progression</span>
                    </div>
                  </div>

                  {/* 3 Comparative Scenario Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {simOutcomes.map((outcome, idx) => {
                      const isPositive = outcome.total_gain_loss >= 0;
                      return (
                        <div
                          key={idx}
                          className={`rounded-2xl p-6 border shadow-xs flex flex-col justify-between transition-all ${
                            outcome.scenario_type === 'optimistic'
                              ? 'bg-gradient-to-b from-white to-[#F2F6ED] border-emerald-300'
                              : outcome.scenario_type === 'base'
                              ? 'bg-gradient-to-b from-white to-[#FAFBF8] border-soft-olive'
                              : 'bg-gradient-to-b from-white to-[#FDF4F2] border-rose-200'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between pb-3 border-b border-soft-olive/60">
                              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-grey">
                                {outcome.scenario_type} SCENARIO
                              </span>
                              <span className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                                isPositive ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-rose-100 text-rose-800 border border-rose-300'
                              }`}>
                                {outcome.assumed_return_percent > 0 ? '+' : ''}{outcome.assumed_return_percent}% p.a.
                              </span>
                            </div>

                            <h4 className="text-base font-bold font-serif text-deep-olive mt-3 mb-4 leading-snug">
                              {outcome.title}
                            </h4>

                            <div className="space-y-3 py-2 bg-white/70 p-3.5 rounded-xl border border-soft-olive/60">
                              <div className="flex items-baseline justify-between text-xs font-mono">
                                <span className="text-muted-grey">Initial Principal:</span>
                                <span className="font-bold text-charcoal">₹{outcome.initial_investment.toLocaleString('en-IN')}</span>
                              </div>
                              <div className="flex items-baseline justify-between text-xs font-mono">
                                <span className="text-muted-grey">Estimated Outcome:</span>
                                <span className="text-lg font-bold font-mono text-deep-olive">
                                  ₹{outcome.ending_value.toLocaleString('en-IN')}
                                </span>
                              </div>
                              <div className="flex items-baseline justify-between text-xs font-mono pt-2 border-t border-soft-olive/60">
                                <span className="text-muted-grey">Net Return:</span>
                                <span className={`font-bold ${isPositive ? 'text-emerald-700' : 'text-rose-700'}`}>
                                  {isPositive ? '+' : ''}₹{outcome.total_gain_loss.toLocaleString('en-IN')} ({isPositive ? '+' : ''}{outcome.percent_change}%)
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-soft-olive/60 text-[10px] font-mono text-muted-grey flex items-center justify-between">
                            <span>Horizon: {outcome.duration_years} Year{outcome.duration_years > 1 ? 's' : ''}</span>
                            <span>Geometric Compound</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Scenarios Assumptions, Variables & Triggers */}
                  <div className="bg-white rounded-2xl p-6 border border-soft-olive shadow-xs space-y-5">
                    <div className="flex items-center space-x-2.5 text-xs font-mono font-bold uppercase tracking-wider text-deep-olive pb-3 border-b border-soft-olive">
                      <BookOpen className="w-4 h-4 text-olive-700" />
                      <span>SCENARIO ASSUMPTIONS, VARIABLES & MONITORING TRIGGERS</span>
                    </div>

                    <div className="space-y-4">
                      {data.scenarios.map((scen, idx) => (
                        <div key={idx} className="p-5 rounded-xl bg-warm-white border border-soft-olive space-y-3">
                          <div className="flex items-center justify-between pb-2 border-b border-soft-olive/60">
                            <div className="flex items-center space-x-2">
                              <span className="w-2 h-2 rounded-full bg-olive-700" />
                              <span className="text-sm font-bold font-serif text-charcoal capitalize">
                                {scen.scenario_type} Scenario: {scen.title}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-white border border-soft-olive text-muted-grey font-medium">
                              Risk Level: <strong>{scen.risk_level}</strong>
                            </span>
                          </div>

                          <p className="text-xs text-charcoal/85 leading-relaxed font-sans">
                            {scen.description}
                          </p>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-xs font-sans">
                            <div className="bg-white p-3 rounded-lg border border-soft-olive">
                              <strong className="block text-[10px] font-mono uppercase text-olive-800 mb-1.5 font-bold">Key Assumptions:</strong>
                              <ul className="list-disc list-inside text-muted-grey space-y-1 text-[11px]">
                                {scen.assumptions.map((a, i) => <li key={i}>{a}</li>)}
                              </ul>
                            </div>
                            <div className="bg-white p-3 rounded-lg border border-soft-olive">
                              <strong className="block text-[10px] font-mono uppercase text-olive-800 mb-1.5 font-bold">Causal Variables:</strong>
                              <ul className="list-disc list-inside text-muted-grey space-y-1 text-[11px]">
                                {scen.relevant_variables.map((v, i) => <li key={i}>{v}</li>)}
                              </ul>
                            </div>
                            <div className="bg-white p-3 rounded-lg border border-soft-olive">
                              <strong className="block text-[10px] font-mono uppercase text-olive-800 mb-1.5 font-bold">Factors to Monitor:</strong>
                              <ul className="list-disc list-inside text-muted-grey space-y-1 text-[11px]">
                                {scen.factors_to_monitor.map((f, i) => <li key={i}>{f}</li>)}
                              </ul>
                            </div>
                          </div>

                          <div className="text-[11px] font-sans text-muted-grey italic pt-1">
                            <strong className="font-semibold text-deep-olive">Plausibility Analysis:</strong> {scen.plausibility_explanation}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>
              )}

              {/* ────────────────────────────────────────────────────────────── */}
              {/* TAB 3: 11-SECTION STRUCTURED RESEARCH REPORT                   */}
              {/* ────────────────────────────────────────────────────────────── */}
              {activeTab === 'report' && data.report && (
                <div className="bg-white rounded-2xl p-6 sm:p-8 border border-soft-olive shadow-xs space-y-6 max-w-5xl mx-auto">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-soft-olive gap-3">
                    <div>
                      <span className="text-[10px] font-mono uppercase font-bold text-olive-700 tracking-wider">
                        OFFICIAL AI INVESTIGATION DOSSIER
                      </span>
                      <h3 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-0.5">
                        {data.instrument_name} — Institutional Research Report
                      </h3>
                      <div className="text-[11px] font-mono text-muted-grey mt-1">
                        Generated: {new Date(data.analysis_timestamp).toLocaleString('en-IN')} · Reference: EP-INV-{data.instrument_id.toUpperCase()}
                      </div>
                    </div>

                    <button
                      onClick={copyReport}
                      className="flex items-center space-x-2 px-4 py-2 rounded-xl border border-soft-olive bg-warm-white hover:bg-pale-olive text-xs font-mono text-charcoal transition shadow-2xs self-start sm:self-auto"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5 text-muted-grey" />}
                      <span>{copied ? 'Copied to Clipboard!' : 'Copy Full Report'}</span>
                    </button>
                  </div>

                  {/* 11 Structured Sections */}
                  <div className="space-y-6 text-xs sm:text-sm font-sans leading-relaxed text-charcoal">
                    {/* Section 1 */}
                    <div className="p-5 bg-pale-olive/50 rounded-xl border border-soft-olive space-y-1.5">
                      <h4 className="font-bold font-serif text-deep-olive text-base">
                        1. Executive Summary
                      </h4>
                      <p className="text-charcoal/90 leading-relaxed">{data.report.executive_summary}</p>
                    </div>

                    {/* Section 2 */}
                    <div className="p-4 bg-warm-white rounded-xl border border-soft-olive/60 space-y-1">
                      <h4 className="font-bold font-serif text-deep-olive text-base">
                        2. Current Asset Conditions
                      </h4>
                      <p className="text-charcoal/85 leading-relaxed">{data.report.current_asset_conditions}</p>
                    </div>

                    {/* Section 3 */}
                    <div className="p-4 bg-warm-white rounded-xl border border-soft-olive/60 space-y-1">
                      <h4 className="font-bold font-serif text-deep-olive text-base">
                        3. Macro Environment
                      </h4>
                      <p className="text-charcoal/85 leading-relaxed">{data.report.macro_environment}</p>
                    </div>

                    {/* Section 4 */}
                    <div className="p-4 bg-warm-white rounded-xl border border-soft-olive/60 space-y-1">
                      <h4 className="font-bold font-serif text-deep-olive text-base">
                        4. Positive Drivers
                      </h4>
                      <p className="text-charcoal/85 leading-relaxed">{data.report.positive_drivers_summary}</p>
                    </div>

                    {/* Section 5 */}
                    <div className="p-4 bg-warm-white rounded-xl border border-soft-olive/60 space-y-1">
                      <h4 className="font-bold font-serif text-deep-olive text-base">
                        5. Downside Risks
                      </h4>
                      <p className="text-charcoal/85 leading-relaxed">{data.report.downside_risks_summary}</p>
                    </div>

                    {/* Section 6 */}
                    <div className="p-4 bg-warm-white rounded-xl border border-soft-olive/60 space-y-1">
                      <h4 className="font-bold font-serif text-deep-olive text-base">
                        6. Historical Behaviour
                      </h4>
                      <p className="text-charcoal/85 leading-relaxed">{data.report.historical_behaviour}</p>
                    </div>

                    {/* Section 7 */}
                    <div className="p-4 bg-warm-white rounded-xl border border-soft-olive/60 space-y-1">
                      <h4 className="font-bold font-serif text-deep-olive text-base">
                        7. Scenario Analysis
                      </h4>
                      <p className="text-charcoal/85 leading-relaxed">{data.report.scenario_analysis_summary}</p>
                    </div>

                    {/* Section 8 */}
                    <div className="p-4 bg-warm-white rounded-xl border border-soft-olive/60 space-y-1">
                      <h4 className="font-bold font-serif text-deep-olive text-base">
                        8. Risk Considerations
                      </h4>
                      <p className="text-charcoal/85 leading-relaxed">{data.report.risk_considerations}</p>
                    </div>

                    {/* Section 9 */}
                    <div className="p-4 bg-warm-white rounded-xl border border-soft-olive/60 space-y-1">
                      <h4 className="font-bold font-serif text-deep-olive text-base">
                        9. Factors to Monitor
                      </h4>
                      <p className="text-charcoal/85 leading-relaxed">{data.report.factors_to_monitor}</p>
                    </div>

                    {/* Section 10 */}
                    <div className="p-4 bg-warm-white rounded-xl border border-soft-olive/60 space-y-1">
                      <h4 className="font-bold font-serif text-deep-olive text-base">
                        10. Methodology and Limitations
                      </h4>
                      <p className="text-charcoal/85 leading-relaxed">{data.report.methodology_and_limitations}</p>
                    </div>

                    {/* Section 11 */}
                    <div className="p-4 bg-pale-olive/40 rounded-xl border border-soft-olive text-xs font-mono text-muted-grey">
                      <strong className="text-deep-olive block font-sans text-sm mb-1">11. Data Sources & Provenance:</strong>
                      <p>{data.report.data_sources.join(', ')}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* ────────────────────────────────────────────────────────────── */}
              {/* TAB 4: AI TRANSPARENCY & AUDIT                                 */}
              {/* ────────────────────────────────────────────────────────────── */}
              {activeTab === 'transparency' && data.transparency && (
                <div className="bg-white rounded-2xl p-6 sm:p-8 border border-soft-olive shadow-xs space-y-6 max-w-5xl mx-auto">
                  <div className="pb-4 border-b border-soft-olive">
                    <span className="text-[10px] font-mono uppercase font-bold text-olive-700 tracking-wider">
                      EPISTEMIC AUDIT & MODEL PROVENANCE
                    </span>
                    <h3 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-0.5">
                      How did AI synthesize this intelligence?
                    </h3>
                    <p className="text-xs sm:text-sm text-muted-grey mt-1 font-sans">
                      Complete architectural transparency into econometric variables, calculation models, and analytical boundaries.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Engine Architecture Card */}
                    <div className="p-5 rounded-xl bg-pale-olive/50 border border-soft-olive space-y-2.5">
                      <div className="text-[10px] font-mono uppercase text-olive-800 font-bold">
                        ANALYTICAL ENGINE
                      </div>
                      <div className="text-base font-bold font-serif text-charcoal">
                        {data.transparency.engine_name}
                      </div>
                      <div className="text-xs text-muted-grey font-sans">
                        {data.transparency.engine_type}
                      </div>
                      <div className="pt-2 text-xs font-mono text-olive-900 bg-white p-2.5 rounded-lg border border-soft-olive">
                        Runtime Status: <strong>{data.transparency.llm_integration_status}</strong>
                      </div>
                    </div>

                    {/* Confidence & Limitations */}
                    <div className="p-5 rounded-xl bg-pale-olive/50 border border-soft-olive space-y-2.5">
                      <div className="text-[10px] font-mono uppercase text-olive-800 font-bold">
                        CONFIDENCE LIMITATIONS
                      </div>
                      <p className="text-xs text-charcoal/90 leading-relaxed font-sans">
                        {data.transparency.confidence_limitations}
                      </p>
                      <div className="text-[11px] font-mono text-muted-grey pt-1">
                        Live Tick Feed: <strong>{data.transparency.live_data_available ? 'Connected' : 'Synthetic Benchmark Series'}</strong>
                      </div>
                    </div>

                    {/* Data Considered */}
                    <div className="p-5 rounded-xl bg-white border border-soft-olive space-y-2.5">
                      <div className="text-[10px] font-mono uppercase text-deep-olive font-bold">
                        Data Considered ({data.transparency.data_considered.length} Primary Series)
                      </div>
                      <ul className="list-disc list-inside text-xs font-sans text-muted-grey space-y-1 leading-relaxed">
                        {data.transparency.data_considered.map((d, i) => <li key={i}>{d}</li>)}
                      </ul>
                    </div>

                    {/* Variables Examined */}
                    <div className="p-5 rounded-xl bg-white border border-soft-olive space-y-2.5">
                      <div className="text-[10px] font-mono uppercase text-deep-olive font-bold">
                        Variables Examined
                      </div>
                      <ul className="list-disc list-inside text-xs font-sans text-muted-grey space-y-1 leading-relaxed">
                        {data.transparency.variables_examined.map((v, i) => <li key={i}>{v}</li>)}
                      </ul>
                    </div>

                    {/* Analytical Methods */}
                    <div className="p-5 rounded-xl bg-white border border-soft-olive space-y-2.5">
                      <div className="text-[10px] font-mono uppercase text-deep-olive font-bold">
                        Analytical Methods Applied
                      </div>
                      <ul className="list-disc list-inside text-xs font-sans text-muted-grey space-y-1 leading-relaxed">
                        {data.transparency.analytical_methods.map((m, i) => <li key={i}>{m}</li>)}
                      </ul>
                    </div>

                    {/* Missing Information / Acknowledged Gaps */}
                    <div className="p-5 rounded-xl bg-white border border-soft-olive space-y-2.5">
                      <div className="text-[10px] font-mono uppercase text-amber-800 font-bold">
                        Missing Information & Known Gaps
                      </div>
                      <ul className="list-disc list-inside text-xs font-sans text-muted-grey space-y-1 leading-relaxed">
                        {data.transparency.missing_information.map((m, i) => <li key={i}>{m}</li>)}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* ══════════════════════════════════════════════════════════════════════ */}
        {/* FIXED FOOTER (Never scrolled over, properly anchored)                */}
        {/* ══════════════════════════════════════════════════════════════════════ */}
        <div className="shrink-0 bg-white border-t border-soft-olive px-6 sm:px-8 py-3.5 flex items-center justify-between text-xs font-mono">
          <div className="flex items-center space-x-2 text-muted-grey text-[11px] truncate mr-4">
            <span className="w-1.5 h-1.5 rounded-full bg-olive-600 shrink-0" />
            <span className="truncate">Economic Pulse Intelligence Layer · Institutional Non-Partisan Macroeconomic Analysis</span>
          </div>

          <div className="flex items-center space-x-3 shrink-0">
            {activeTab === 'report' && (
              <button
                onClick={copyReport}
                className="hidden sm:flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border border-soft-olive bg-warm-white hover:bg-pale-olive text-xs font-mono text-charcoal transition"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5 text-muted-grey" />}
                <span>{copied ? 'Copied' : 'Copy Report'}</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-olive-900 hover:bg-olive-800 text-white font-medium text-xs font-mono transition shadow-xs active:scale-95"
            >
              Close Investigation
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
