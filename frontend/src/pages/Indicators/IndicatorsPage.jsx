import React, { useState, useMemo } from 'react';
import {
  Activity, Search, Filter, TrendingUp, TrendingDown, Minus,
  Calendar, Database, Info, ArrowUpDown, ChevronRight, Layers,
  SlidersHorizontal, ArrowRight, BookOpen, ShieldAlert, CheckCircle2,
  ExternalLink, BarChart3, LineChart as LineChartIcon, Sparkles, Scale
} from 'lucide-react';
import { INDICATORS_DATA } from '../../data/indicatorsData';
import InteractiveChart from '../../components/charts/InteractiveChart';
import DemoDataBadge from '../../components/common/DemoDataBadge';
import { DisclosureAccordion, ResearchNote } from '../../components/common/ProgressiveDisclosure';

const CATEGORIES = [
  'All Categories',
  'National Output',
  'Prices & Inflation',
  'Labour Market',
  'Fiscal Policy',
  'External Sector',
  'Monetary Policy',
  'Capital Flows'
];

export default function IndicatorsPage({ evidenceMode = false }) {
  const [selectedId, setSelectedId] = useState('gdp');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [searchQuery, setSearchQuery] = useState('');
  const [timeHorizon, setTimeHorizon] = useState('ALL'); // '1Y' | '3Y' | '5Y' | 'ALL'
  const [chartType, setChartType] = useState('area'); // 'area' | 'line' | 'bar'
  
  // Comparison state
  const [compareMode, setCompareMode] = useState(false);
  const [secondaryId, setSecondaryId] = useState('cpi');

  const activeIndicator = INDICATORS_DATA.find(i => i.id === selectedId) || INDICATORS_DATA[0];
  const secondaryIndicator = INDICATORS_DATA.find(i => i.id === secondaryId) || INDICATORS_DATA[1];

  const dossier = activeIndicator.researchPublication || {
    whatIsHappening: activeIndicator.detailedContext,
    whatItMeasures: activeIndicator.shortExplanation,
    whyItMatters: "Macroeconomic stability and resource allocation.",
    contributingFactors: [],
    transmissionChannels: [],
    historicalEvidence: [],
    potentialImplications: [],
    limitations: [],
    dataSources: {
      primaryAgency: activeIndicator.source,
      frequency: activeIndicator.frequency,
      baseYear: activeIndicator.baseYear,
      revisionCycle: "Standard NSO revision cycle",
      officialPortal: activeIndicator.sourceUrl
    }
  };

  // Filter indicators for sidebar list
  const filteredIndicators = INDICATORS_DATA.filter(ind => {
    const matchesCat = selectedCategory === 'All Categories' || ind.category === selectedCategory;
    const matchesQuery = ind.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         ind.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         ind.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesQuery;
  });

  // Filter historical data points by horizon
  const getHistoricalPoints = (indicator) => {
    if (!indicator || !indicator.historical) return [];
    const list = indicator.historical;
    if (timeHorizon === '1Y') return list.slice(-4);
    if (timeHorizon === '3Y') return list.slice(-10);
    if (timeHorizon === '5Y') return list.slice(-16);
    return list;
  };

  const chartPoints = getHistoricalPoints(activeIndicator);

  // Compute correlation if comparison is active
  const comparisonStats = useMemo(() => {
    if (!compareMode || !secondaryIndicator?.historical) return null;
    
    // Match common periods
    const p1 = activeIndicator.historical || [];
    const p2 = secondaryIndicator.historical || [];
    const map2 = new Map(p2.map(item => [item.period, item.value]));

    const paired = [];
    p1.forEach(item => {
      if (map2.has(item.period)) {
        paired.push({ period: item.period, v1: item.value, v2: map2.get(item.period) });
      }
    });

    if (paired.length < 3) {
      return { correlation: '0.00', sampleSize: paired.length, pairedData: [] };
    }

    // Pearson r calculation
    const n = paired.length;
    const mean1 = paired.reduce((acc, d) => acc + d.v1, 0) / n;
    const mean2 = paired.reduce((acc, d) => acc + d.v2, 0) / n;

    let num = 0;
    let den1 = 0;
    let den2 = 0;
    paired.forEach(d => {
      const diff1 = d.v1 - mean1;
      const diff2 = d.v2 - mean2;
      num += diff1 * diff2;
      den1 += diff1 * diff1;
      den2 += diff2 * diff2;
    });

    const r = (den1 > 0 && den2 > 0) ? (num / Math.sqrt(den1 * den2)) : 0;
    return {
      correlation: r.toFixed(2),
      sampleSize: n,
      pairedData: paired.map(d => ({
        period: d.period,
        value: d.v1,
        secondaryValue: d.v2
      }))
    };
  }, [compareMode, activeIndicator, secondaryIndicator]);

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ── Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <Activity className="w-3.5 h-3.5" />
            <span>MODULE 2: MACROECONOMIC INDICATORS & RESEARCH DOSSIERS</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Economic Indicators & Historical Trends
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans">
            Inspect all 16 core macroeconomic indicators with 3-layer progressive disclosure: Executive Overview, Detailed Economic Analysis, and Epistemic Research Provenance.
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          <button
            onClick={() => setCompareMode(prev => !prev)}
            className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl text-xs font-mono font-semibold transition border ${
              compareMode
                ? 'bg-olive-800 text-white border-olive-900 shadow-2xs'
                : 'bg-white text-olive-800 border-soft-olive hover:bg-pale-olive'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>{compareMode ? 'Exit Comparison' : 'Compare 2 Indicators'}</span>
          </button>
          <DemoDataBadge inline />
        </div>
      </div>

      {/* ── Category & Search Toolbar ── */}
      <div className="bg-white p-3.5 rounded-2xl border border-soft-olive shadow-2xs flex flex-col md:flex-row gap-3 items-center justify-between">
        {/* Search */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-muted-grey absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search 16 indicators (e.g. GDP, CPI, Repo)..."
            className="w-full text-xs bg-pale-olive/60 border border-soft-olive rounded-xl pl-9 pr-3 py-2 outline-none focus:border-olive-600 font-sans"
          />
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar w-full md:w-auto pb-1 md:pb-0">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono whitespace-nowrap transition ${
                selectedCategory === cat
                  ? 'bg-olive-800 text-white font-bold shadow-2xs'
                  : 'bg-pale-olive text-muted-grey hover:bg-light-olive hover:text-charcoal'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* ── Comparison Selector Banner (When compareMode active) ── */}
      {compareMode && (
        <div className="p-4 rounded-2xl bg-white border-2 border-olive-600 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fadeIn">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-xs font-mono font-bold text-olive-800 uppercase">
              <Scale className="w-4 h-4 text-olive-700" />
              <span>DUAL-INDICATOR COMPARATIVE ANALYSIS ENGINE</span>
            </div>
            <p className="text-xs text-muted-grey font-sans">
              Comparing primary: <strong className="text-charcoal">{activeIndicator.name}</strong> vs. secondary benchmark below.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <span className="text-xs font-mono text-muted-grey">Compare against:</span>
            <select
              value={secondaryId}
              onChange={(e) => setSecondaryId(e.target.value)}
              className="text-xs font-mono font-bold bg-pale-olive border border-soft-olive rounded-xl px-3 py-1.5 text-charcoal outline-none focus:border-olive-600"
            >
              {INDICATORS_DATA.filter(i => i.id !== activeIndicator.id).map(ind => (
                <option key={ind.id} value={ind.id}>
                  {ind.name} ({ind.displayValue})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* ── Main Two-Column Analysis Dossier ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: 16 Indicator Cards List (5 cols) */}
        <div className="lg:col-span-5 space-y-2.5 max-h-[820px] overflow-y-auto custom-scrollbar pr-1">
          <div className="text-[11px] font-mono text-muted-grey px-1 flex items-center justify-between">
            <span>SHOWING {filteredIndicators.length} OF 16 INDICATORS</span>
            <span>CLICK TO INSPECT DOSSIER</span>
          </div>

          {filteredIndicators.map(ind => {
            const isSelected = selectedId === ind.id;
            const isUp = ind.direction === 'up';
            const isDown = ind.direction === 'down';

            return (
              <div
                key={ind.id}
                onClick={() => setSelectedId(ind.id)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                  isSelected
                    ? 'bg-pale-olive border-olive-600 shadow-xs ring-1 ring-olive-600/30'
                    : 'bg-white border-soft-olive hover:border-olive-300'
                }`}
              >
                <div className="flex-1 min-w-0 pr-3">
                  <div className="flex items-center space-x-2">
                    <span className="text-[9px] font-mono font-bold text-olive-800 uppercase bg-white px-1.5 py-0.5 rounded border border-soft-olive">
                      {ind.category}
                    </span>
                    <span className="text-[10px] font-mono text-muted-grey truncate">
                      {ind.frequency}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold font-serif text-charcoal mt-1 truncate">
                    {ind.name}
                  </h4>
                  <div className="text-[10px] text-muted-grey font-mono truncate">
                    {ind.benchmarkPeriod}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-lg font-bold font-display text-charcoal">
                    {ind.displayValue}
                  </div>
                  <span
                    className={`inline-flex items-center text-[10px] font-mono font-semibold ${
                      isUp ? 'text-olive-700' : isDown ? 'text-olive-900' : 'text-muted-grey'
                    }`}
                  >
                    {isUp && <TrendingUp className="w-3 h-3 mr-0.5 inline" />}
                    {isDown && <TrendingDown className="w-3 h-3 mr-0.5 inline" />}
                    {ind.change}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column: Detailed Indicator Intelligence Dossier (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 1: EXECUTIVE OVERVIEW (DEFAULT VIEW) ─────────── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
            {/* Dossier Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-soft-olive">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-olive-800 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
                    {activeIndicator.code}
                  </span>
                  <span className="text-xs font-mono text-muted-grey">
                    Base Year: {activeIndicator.baseYear}
                  </span>
                </div>
                <h2 className="text-2xl font-bold font-serif text-deep-olive mt-1">
                  {activeIndicator.name}
                </h2>
                <div className="text-xs text-muted-grey font-sans mt-0.5">
                  {activeIndicator.shortExplanation}
                </div>
              </div>

              <div className="text-left sm:text-right shrink-0">
                <div className="text-3xl font-bold font-display text-charcoal">
                  {activeIndicator.displayValue}
                </div>
                <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-pale-olive text-olive-800 border border-soft-olive mt-1">
                  {activeIndicator.status}
                </span>
              </div>
            </div>

            {/* Time Horizon Selector & Interactive Chart */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-charcoal">
                  HISTORICAL TIME SERIES ({activeIndicator.unit})
                </span>
                
                <div className="flex items-center space-x-2">
                  {/* Chart Type Switcher */}
                  <div className="flex items-center space-x-1 text-xs font-mono bg-pale-olive p-1 rounded-xl border border-soft-olive">
                    <button
                      onClick={() => setChartType('area')}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition ${
                        chartType === 'area' ? 'bg-olive-800 text-white shadow-2xs' : 'text-muted-grey hover:text-charcoal'
                      }`}
                    >
                      Area
                    </button>
                    <button
                      onClick={() => setChartType('line')}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition ${
                        chartType === 'line' ? 'bg-olive-800 text-white shadow-2xs' : 'text-muted-grey hover:text-charcoal'
                      }`}
                    >
                      Line
                    </button>
                    <button
                      onClick={() => setChartType('bar')}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition ${
                        chartType === 'bar' ? 'bg-olive-800 text-white shadow-2xs' : 'text-muted-grey hover:text-charcoal'
                      }`}
                    >
                      Bar
                    </button>
                  </div>

                  {/* Horizon Pills */}
                  <div className="flex items-center space-x-1 text-xs font-mono bg-pale-olive p-1 rounded-xl border border-soft-olive">
                    {['1Y', '3Y', '5Y', 'ALL'].map(h => (
                      <button
                        key={h}
                        onClick={() => setTimeHorizon(h)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold transition ${
                          timeHorizon === h ? 'bg-olive-800 text-white shadow-2xs' : 'text-muted-grey hover:text-charcoal'
                        }`}
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Chart Render */}
              <div className="bg-pale-olive/30 rounded-2xl p-3 border border-soft-olive">
                <InteractiveChart
                  data={compareMode && comparisonStats ? comparisonStats.pairedData : chartPoints}
                  dataKey="value"
                  secondaryKey={compareMode ? "secondaryValue" : undefined}
                  secondaryName={compareMode ? secondaryIndicator.name : undefined}
                  xAxisKey="period"
                  baselineKey={compareMode ? undefined : "baseline"}
                  unit={activeIndicator.unit}
                  color="#687747"
                  height={280}
                  type={chartType}
                />
              </div>

              {/* Comparison Stats Pill when active */}
              {compareMode && comparisonStats && (
                <div className="flex items-center justify-between text-xs font-mono bg-warm-white p-3 rounded-xl border border-soft-olive">
                  <div>
                    <span className="text-muted-grey">Pearson Correlation: </span>
                    <strong className="text-olive-800 font-bold">r = {comparisonStats.correlation}</strong>
                    <span className="text-[10px] text-muted-grey ml-1">
                      ({Number(comparisonStats.correlation) > 0.5 ? 'Moderate to Strong Positive Co-movement' :
                        Number(comparisonStats.correlation) < -0.5 ? 'Strong Inverse Co-movement' : 'Weak or Non-linear Association'})
                    </span>
                  </div>
                  <span className="text-[10px] text-muted-grey font-mono">
                    Sample: {comparisonStats.sampleSize} matching periods
                  </span>
                </div>
              )}
            </div>

            {/* Sub-Sector Composition Breakdown (Layer 1 Snapshot) */}
            {activeIndicator.breakdown && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800">
                  COMPONENT DECOMPOSITION & SECTOR SHARES
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {activeIndicator.breakdown.map((item, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                      <div className="text-xs font-bold font-serif text-charcoal">{item.name}</div>
                      <div className="text-[11px] font-mono text-muted-grey mt-0.5">{item.share}</div>
                      <div className="text-xs font-mono font-bold text-olive-800 mt-1">{item.growth}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 2: DETAILED ECONOMIC ANALYSIS (PROGRESSIVE) ─── */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <DisclosureAccordion
            title="Explore Detailed Economic Analysis & Causal Transmission"
            subtitle="7-part research breakdown: What is happening, why it matters, causal channels, and historical evidence."
            icon={BookOpen}
            badge="Layer 2 Analysis"
            badgeColor="olive"
            defaultOpen={false}
          >
            <div className="space-y-6 pt-3">
              {/* Part 1: What is happening? */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-mono uppercase font-bold text-olive-800 tracking-wider">
                  1. CURRENT MACROECONOMIC OBSERVATION & TRAJECTORY
                </span>
                <p className="text-xs text-charcoal font-sans leading-relaxed bg-white p-3.5 rounded-xl border border-soft-olive">
                  {dossier.whatIsHappening}
                </p>
              </div>

              {/* Part 2 & 3: What does it measure & Why does it matter? */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-sans">
                <div className="bg-white p-3.5 rounded-xl border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono uppercase font-bold text-olive-800">
                    2. FORMAL ECONOMIC MEASUREMENT
                  </span>
                  <p className="text-muted-grey leading-relaxed text-[11px]">
                    {dossier.whatItMeasures}
                  </p>
                </div>
                <div className="bg-white p-3.5 rounded-xl border border-soft-olive space-y-1">
                  <span className="text-[10px] font-mono uppercase font-bold text-olive-800">
                    3. WHY THIS INDICATOR MATTERS
                  </span>
                  <p className="text-muted-grey leading-relaxed text-[11px]">
                    {dossier.whyItMatters}
                  </p>
                </div>
              </div>

              {/* Part 4: Contributing Economic Factors */}
              {dossier.contributingFactors?.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase font-bold text-olive-800 tracking-wider">
                    4. PRIMARY CONTRIBUTING ECONOMIC DRIVERS
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {dossier.contributingFactors.map((factor, idx) => (
                      <div key={idx} className="bg-white p-3 rounded-xl border border-soft-olive text-xs font-sans">
                        <div className="font-bold font-serif text-deep-olive flex items-center space-x-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-olive-600 shrink-0" />
                          <span>{factor.title}</span>
                        </div>
                        <p className="text-muted-grey mt-1 text-[11px] leading-relaxed">
                          {factor.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Part 5: Transmission Channels (Sequential Flowchart) */}
              {dossier.transmissionChannels?.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase font-bold text-olive-800 tracking-wider">
                    5. STEP-BY-STEP CAUSAL TRANSMISSION MECHANISM
                  </span>
                  <div className="space-y-2">
                    {dossier.transmissionChannels.map((stage, idx) => (
                      <div key={idx} className="flex items-start space-x-3 bg-white p-3 rounded-xl border border-soft-olive text-xs font-sans">
                        <div className="w-6 h-6 rounded-lg bg-pale-olive flex items-center justify-center font-mono font-bold text-olive-800 text-[10px] shrink-0 border border-soft-olive">
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h5 className="font-bold font-serif text-deep-olive">{stage.stage}</h5>
                          <p className="text-muted-grey mt-0.5 text-[11px] leading-relaxed">{stage.effect}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Part 6: Historical Empirical Evidence */}
              {dossier.historicalEvidence?.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase font-bold text-olive-800 tracking-wider">
                    6. HISTORICAL EMPIRICAL PRECEDENT & SHOCK EPISODES
                  </span>
                  <div className="space-y-2">
                    {dossier.historicalEvidence.map((ep, idx) => (
                      <div key={idx} className="bg-white p-3.5 rounded-xl border border-soft-olive text-xs font-sans">
                        <div className="font-bold font-mono text-olive-800 text-[11px]">
                          {ep.period}
                        </div>
                        <p className="text-charcoal mt-1 text-[11px] leading-relaxed">
                          {ep.context}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Part 7: Potential Forward Policy Implications */}
              {dossier.potentialImplications?.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase font-bold text-olive-800 tracking-wider">
                    7. FORWARD POLICY & SECTORAL IMPLICATIONS
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {dossier.potentialImplications.map((imp, idx) => (
                      <div key={idx} className="bg-white p-3 rounded-xl border border-soft-olive text-xs font-sans">
                        <div className="font-bold font-serif text-charcoal">{imp.sector}</div>
                        <p className="text-muted-grey mt-1 text-[11px] leading-relaxed">{imp.takeaway}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </DisclosureAccordion>

          {/* ═══════════════════════════════════════════════════════════ */}
          {/* ── LAYER 3: RESEARCH METHODOLOGY & PROVENANCE (PROGRESSIVE) */}
          {/* ═══════════════════════════════════════════════════════════ */}
          <DisclosureAccordion
            title="Statistical Methodology, Epistemic Uncertainty & Data Provenance"
            subtitle="Understand analytical limitations, base-effect caveats, and official reporting metadata."
            icon={ShieldAlert}
            badge="Layer 3 Provenance"
            badgeColor="gold"
            defaultOpen={false}
          >
            <div className="space-y-5 pt-3">
              {/* Part 8: Analytical Limitations & Epistemic Boundaries */}
              {dossier.limitations?.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-mono uppercase font-bold text-callout-amber-text tracking-wider flex items-center space-x-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-callout-amber-text" />
                    <span>8. STATISTICAL LIMITATIONS & MEASUREMENT CAVEATS</span>
                  </span>
                  <div className="space-y-2">
                    {dossier.limitations.map((lim, idx) => (
                      <div key={idx} className="bg-card p-3.5 rounded-xl border border-callout-amber-border text-xs font-sans">
                        <h5 className="font-bold font-serif text-charcoal">{lim.caveat}</h5>
                        <p className="text-muted-grey mt-1 text-[11px] leading-relaxed">{lim.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Part 9: Official Data Provenance & Harmonization Metadata */}
              <div className="space-y-2">
                <span className="text-[10px] font-mono uppercase font-bold text-olive-800 tracking-wider">
                  9. OFFICIAL DATA PROVENANCE & HARMONIZATION CADENCE
                </span>
                <div className="bg-white p-4 rounded-xl border border-soft-olive grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                  <div>
                    <span className="text-muted-grey">Primary Agency: </span>
                    <div className="font-bold text-charcoal mt-0.5">{dossier.dataSources?.primaryAgency || activeIndicator.source}</div>
                  </div>
                  <div>
                    <span className="text-muted-grey">Release Cadence: </span>
                    <div className="font-bold text-charcoal mt-0.5">{dossier.dataSources?.frequency || activeIndicator.frequency}</div>
                  </div>
                  <div>
                    <span className="text-muted-grey">Base Year / Series: </span>
                    <div className="font-bold text-charcoal mt-0.5">{dossier.dataSources?.baseYear || activeIndicator.baseYear}</div>
                  </div>
                  <div>
                    <span className="text-muted-grey">Confidence Rating: </span>
                    <div className="font-bold text-olive-800 mt-0.5">{activeIndicator.confidenceScore}</div>
                  </div>
                  <div className="sm:col-span-2 pt-2 border-t border-soft-olive">
                    <span className="text-muted-grey">Revision Schedule: </span>
                    <div className="text-[11px] text-charcoal mt-0.5 font-sans">
                      {dossier.dataSources?.revisionCycle || activeIndicator.methodologyNote}
                    </div>
                  </div>
                  {activeIndicator.sourceUrl && (
                    <div className="sm:col-span-2 pt-1 flex items-center justify-between">
                      <span className="text-[10px] text-muted-grey">Official Dissemination Portal:</span>
                      <a
                        href={activeIndicator.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center space-x-1 text-olive-700 hover:text-olive-900 text-xs font-semibold"
                      >
                        <span>Visit Authority Portal</span>
                        <ExternalLink className="w-3 h-3 ml-0.5" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </DisclosureAccordion>
        </div>
      </div>
    </div>
  );
}
