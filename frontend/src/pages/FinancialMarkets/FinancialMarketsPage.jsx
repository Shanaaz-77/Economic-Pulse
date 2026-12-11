import React, { useState, useEffect, useMemo } from 'react';
import {
  Landmark, TrendingUp, TrendingDown, DollarSign, BarChart2,
  Calendar, Layers, ArrowUpRight, ShieldCheck, Globe, Percent,
  BookOpen, ShieldAlert, Activity, ArrowRight, CheckCircle2,
  RefreshCw, Scale, Flame, GitCompare, Info, Cpu, Check, AlertTriangle,
  Sparkles
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend
} from 'recharts';

import MarketsService from '../../services/marketsService';
import useThemeColors from '../../hooks/useThemeColors';
import { DisclosureAccordion } from '../../components/common/ProgressiveDisclosure';
import AIInvestmentModal from '../../components/markets/AIInvestmentModal';

const TIMEFRAMES = [
  { id: 'intraday', label: 'Intraday' },
  { id: '1d', label: '1D' },
  { id: '1w', label: '1W' },
  { id: '1m', label: '1M' },
  { id: '3m', label: '3M' },
  { id: '6m', label: '6M' },
  { id: '1y', label: '1Y' },
  { id: '5y', label: '5Y' }
];

const CATEGORY_TABS = [
  'All Instruments',
  'Equities',
  'Sovereign Debt',
  'Currencies',
  'Commodities'
];

const ASSET_COLOR_MAP = {
  nifty50: '#687747',
  sensex: '#3E5C3B',
  banknifty: '#8C6D23',
  usdinr: '#3B6E8C',
  gsec10y: '#8C4A2D',
  gold: '#B8860B',
  crude: '#4A5568'
};

function getFreshnessBadgeStyle(freshnessStatus) {
  switch (freshnessStatus) {
    case 'LIVE':
      return 'bg-emerald-50 text-emerald-900 border-emerald-300';
    case 'DELAYED':
      return 'bg-pale-olive text-olive-800 border-soft-olive';
    case 'HISTORICAL':
      return 'bg-amber-50 text-amber-900 border-amber-300';
    case 'STALE':
      return 'bg-orange-50 text-orange-900 border-orange-300';
    case 'UNAVAILABLE':
    default:
      return 'bg-stone-100 text-stone-700 border-stone-300';
  }
}

function formatInstrumentValue(val, unit = '') {
  if (val === null || val === undefined || Number.isNaN(Number(val))) {
    return 'Unavailable';
  }
  const num = Number(val);
  if (num >= 1000) return num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return num.toFixed(2);
}

export default function FinancialMarketsPage({ evidenceMode = false }) {
  const themeColors = useThemeColors();
  // Main view state (default to verified USD/INR official reference series)
  const [activeCategory, setActiveCategory] = useState('All Instruments');
  const [selectedAssetId, setSelectedAssetId] = useState('usdinr');
  const [timeframe, setTimeframe] = useState('1m');
  const [chartType, setChartType] = useState('area'); // 'area' | 'line' | 'bar'
  const [activeSubSection, setActiveSubSection] = useState('overview'); // 'overview' | 'transmissions' | 'intelligence' | 'compare'
  const [investigationModalOpen, setInvestigationModalOpen] = useState(false);

  // Comparison module state (default to verified daily pair: USD/INR vs Brent Crude)
  const [compareAssetIds, setCompareAssetIds] = useState(['usdinr', 'crude']);
  const [compareTimeframe, setCompareTimeframe] = useState('3m');

  // Active Transmission Channel
  const [selectedTransmissionId, setSelectedTransmissionId] = useState('rate_transmission');

  // Active Intelligence Category
  const [selectedIntelCategory, setSelectedIntelCategory] = useState('Currency Markets');

  // Backend / Dynamic Data State (never falls back silently to hardcoded demo prices)
  const [backendOverview, setBackendOverview] = useState(null);
  const [overviewError, setOverviewError] = useState('');
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [historyData, setHistoryData] = useState([]);
  const [historyMeta, setHistoryMeta] = useState(null);
  const [compareData, setCompareData] = useState(null);
  const [transmissionChannels, setTransmissionChannels] = useState([]);
  const [marketIntelligence, setMarketIntelligence] = useState([]);

  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [backendConnected, setBackendConnected] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState('');

  // 1. Initial Overview & Metadata Fetch
  useEffect(() => {
    let isMounted = true;
    setLoadingOverview(true);
    setOverviewError('');
    async function loadInitialData() {
      try {
        const [overviewRes, transRes, intelRes] = await Promise.all([
          MarketsService.getOverview(),
          MarketsService.getTransmissions().catch(() => []),
          MarketsService.getIntelligence().catch(() => [])
        ]);

        if (!isMounted) return;

        setBackendOverview(overviewRes);
        setBackendConnected(true);
        setLastRefreshed(
          overviewRes?.timestamp
            ? new Date(overviewRes.timestamp).toLocaleTimeString('en-IN')
            : new Date().toLocaleTimeString('en-IN')
        );
        if (Array.isArray(transRes)) setTransmissionChannels(transRes);
        if (Array.isArray(intelRes)) setMarketIntelligence(intelRes);
      } catch (err) {
        if (!isMounted) return;
        setOverviewError(err.message || 'Unable to load verified financial market feeds from backend.');
        setBackendConnected(false);
      } finally {
        if (isMounted) setLoadingOverview(false);
      }
    }
    loadInitialData();
    return () => { isMounted = false; };
  }, []);

  // 2. Fetch Historical Trajectory for selected asset & timeframe
  useEffect(() => {
    let isMounted = true;
    setLoadingHistory(true);
    async function fetchHistory() {
      try {
        const res = await MarketsService.getHistory(selectedAssetId, timeframe);
        if (!isMounted) return;
        setHistoryData(res.history || []);
        setHistoryMeta(res);
        setBackendConnected(true);
      } catch (err) {
        if (!isMounted) return;
        setHistoryData([]);
        setHistoryMeta({
          instrument_id: selectedAssetId,
          timeframe,
          data_status: 'SOURCE UNAVAILABLE',
          unavailable_reason: err.message || 'Unable to retrieve historical series from backend.',
        });
      } finally {
        if (isMounted) setLoadingHistory(false);
      }
    }
    fetchHistory();
    return () => { isMounted = false; };
  }, [selectedAssetId, timeframe]);

  // 3. Fetch Comparison Data when compare inputs change
  useEffect(() => {
    let isMounted = true;
    if (compareAssetIds.length < 2) return;
    setLoadingCompare(true);
    async function fetchCompare() {
      try {
        const res = await MarketsService.compare(compareAssetIds, compareTimeframe);
        if (!isMounted) return;
        setCompareData(res);
      } catch (err) {
        if (!isMounted) return;
        setCompareData({
          compatible: false,
          combined_timeline: [],
          methodology_note: err.message || 'Comparison request failed.',
        });
      } finally {
        if (isMounted) setLoadingCompare(false);
      }
    }
    fetchCompare();
    return () => { isMounted = false; };
  }, [compareAssetIds, compareTimeframe]);

  // Consolidated verified instrument list directly from backend provider API
  const allAssets = useMemo(() => {
    return backendOverview?.instruments || [];
  }, [backendOverview]);

  // Filtered asset list for selector
  const filteredAssets = useMemo(() => {
    if (activeCategory === 'All Instruments') return allAssets;
    return allAssets.filter(a => {
      const cat = (a.category || '').toLowerCase();
      const target = activeCategory.toLowerCase();
      if (target === 'equities') return cat.includes('equit');
      if (target === 'sovereign debt') return cat.includes('debt') || cat.includes('bond') || cat.includes('money');
      if (target === 'currencies') return cat.includes('currenc') || cat.includes('fx');
      if (target === 'commodities') return cat.includes('commodit');
      return true;
    });
  }, [allAssets, activeCategory]);

  const activeAsset = useMemo(() => {
    return allAssets.find(a => a.id === selectedAssetId) || allAssets[0] || {};
  }, [allAssets, selectedAssetId]);

  // Refresh handler
  const handleRefresh = async () => {
    setLoadingOverview(true);
    setOverviewError('');
    try {
      const overviewRes = await MarketsService.getOverview();
      setBackendOverview(overviewRes);
      const histRes = await MarketsService.getHistory(selectedAssetId, timeframe);
      setHistoryData(histRes.history || []);
      setHistoryMeta(histRes);
      setLastRefreshed(new Date().toLocaleTimeString('en-IN'));
      setBackendConnected(true);
    } catch (err) {
      setOverviewError(err.message || 'Refresh failed.');
    } finally {
      setLoadingOverview(false);
    }
  };

  // Toggle compare asset
  const toggleCompareAsset = (id) => {
    if (compareAssetIds.includes(id)) {
      if (compareAssetIds.length > 2) {
        setCompareAssetIds(compareAssetIds.filter(x => x !== id));
      }
    } else {
      if (compareAssetIds.length < 4) {
        setCompareAssetIds([...compareAssetIds, id]);
      }
    }
  };

  // Active transmission channel details
  const activeTransmission = useMemo(() => {
    const list = transmissionChannels.length > 0 ? transmissionChannels : [
      {
        id: 'rate_transmission',
        title: 'RBI Policy Rates → Bond Yields → Borrowing Costs',
        chain_summary: 'Policy repo rate changes propagate along the yield curve to alter lending rates and investment.',
        trigger_asset: 'RBI Policy Repo Rate (6.50%)',
        target_variable: 'Bank Lending Rates (MCLR/EBLR) & Corporate Capex',
        mechanism_type: 'Established Economic Mechanism',
        theoretical_foundation: 'Monetary Economics Interest Rate Channel (Keynesian and Neo-Wicksellian monetary transmission).',
        empirical_caveats: 'Transmission is asymmetric: lending rates adjust faster during rate hike cycles than rate cutting cycles.',
        stages: [
          { stage: '1. Policy Action', detail: 'RBI Monetary Policy Committee (MPC) sets the benchmark Repo Rate and systemic liquidity stance.' },
          { stage: '2. Money Market & G-Sec', detail: 'Call money, 91D T-Bill, and G-Sec yields adjust immediately to the expected interest path.' },
          { stage: '3. Commercial Banks', detail: 'Banks recalibrate Marginal Cost of Funds Based Lending Rate (MCLR) and External Benchmark Lending Rate (EBLR).' },
          { stage: '4. Real Economy Capex', detail: 'Corporate borrowing costs alter internal rate of return (IRR) hurdle rates, accelerating or delaying capital expansion.' }
        ],
        key_indicators: ['Policy Repo Rate', '10-Year G-Sec', 'MCLR', 'Non-Food Bank Credit YoY']
      }
    ];
    return list.find(t => t.id === selectedTransmissionId) || list[0];
  }, [transmissionChannels, selectedTransmissionId]);

  // Active market intelligence dossier
  const activeIntel = useMemo(() => {
    const list = marketIntelligence.length > 0 ? marketIntelligence : [
      {
        category: 'Equity Markets',
        title: 'Corporate Profitability, Retail Financialization & Enterprise Capex',
        primary_instruments: ['NIFTY 50', 'BSE SENSEX', 'NIFTY Bank'],
        macro_relevance: 'Equities aggregate expectations of corporate earnings, private investment cycles, and consumer spending. Over the past decade, Indian equity markets have transformed into deeply domestic retail-investor supported capital pools.',
        current_regime: 'Structural expansion supported by financialization of household savings, steady corporate return on equity (ROE ~15%), and infrastructure capital expenditure by public sector.',
        key_risks: [
          'High valuation multiples compared to historical 10-year medians',
          'Slowdown in mass rural consumption impacting fast-moving consumer goods (FMCG)',
          'Global geopolitical disruptions affecting export-heavy IT and chemical segments'
        ],
        policy_sensitivity: 'High sensitivity to RBI systemic liquidity, corporate tax policy, and capital gains tax structure.'
      }
    ];
    return list.find(i => i.category === selectedIntelCategory) || list[0];
  }, [marketIntelligence, selectedIntelCategory]);

  return (
    <div className="space-y-6 animate-fadeIn pb-16 font-sans">
      {/* ── Page Header ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <Landmark className="w-3.5 h-3.5" />
            <span>MODULE 3: FINANCIAL MARKET INTELLIGENCE & MACRO TRANSMISSION</span>
            {backendConnected && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-mono bg-olive-700 text-white font-bold ml-2">
                API LIVE
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Financial Pulse & Macroeconomic Transmissions
          </h1>
          <p className="text-xs text-muted-grey mt-0.5">
            Integrated intelligence monitoring Indian benchmark equities, sovereign yields, currencies, commodities, and causal real-economy transmission pipelines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {backendOverview?.freshness_summary && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono bg-warm-white border border-soft-olive px-2.5 py-1.5 rounded-xl">
              <span className="text-olive-800 font-bold">
                Verified Feeds: {(backendOverview.freshness_summary.DELAYED || 0) + (backendOverview.freshness_summary.LIVE || 0)} Daily/Delayed
              </span>
              <span className="text-muted-grey">•</span>
              <span className="text-amber-900 font-bold">
                {backendOverview.freshness_summary.HISTORICAL || 0} Historical
              </span>
              <span className="text-muted-grey">•</span>
              <span className="text-stone-700 font-bold">
                {backendOverview.freshness_summary.UNAVAILABLE || 0} License-Gated Unavailable
              </span>
            </div>
          )}
          <button
            onClick={handleRefresh}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-soft-olive bg-white hover:bg-pale-olive text-charcoal text-xs font-mono transition shadow-2xs"
            title="Refresh verified market providers (respects provider cache intervals)"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-olive-700 ${loadingOverview ? 'animate-spin' : ''}`} />
            <span>Sync{lastRefreshed ? ` (${lastRefreshed})` : ''}</span>
          </button>
          <button
            onClick={() => setInvestigationModalOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl border border-olive-700 bg-olive-800 hover:bg-olive-700 text-white text-xs font-mono font-bold transition shadow-xs active:scale-95"
            title="Investigate macroeconomic drivers for this instrument"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Investigate Investment</span>
          </button>
        </div>
      </div>

      {overviewError && (
        <div className="p-4 rounded-2xl border border-red-200 bg-red-50 text-xs text-red-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
            <span>{overviewError}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="px-3 py-1 rounded-lg bg-red-800 text-white font-mono"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── Section Mode Switcher ── */}
      <div className="flex items-center space-x-2 overflow-x-auto custom-scrollbar pb-1">
        {[
          { id: 'overview', label: '1. Executive Overview & Charts', icon: Activity },
          { id: 'compare', label: '2. Multi-Asset Comparison & Correlation', icon: GitCompare },
          { id: 'transmissions', label: '3. Economic Transmission Analysis', icon: Cpu },
          { id: 'intelligence', label: '4. Market Intelligence by Asset Class', icon: BookOpen }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeSubSection === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubSection(tab.id)}
              className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-mono font-semibold transition whitespace-nowrap ${
                isActive
                  ? 'bg-olive-800 text-white shadow-2xs'
                  : 'bg-white border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ── SECTION A & B: EXECUTIVE OVERVIEW & INTERACTIVE CHARTS ────── */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {activeSubSection === 'overview' && (
        <div className="space-y-6">
          {/* ── Category Filter Pills ── */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center space-x-1.5 overflow-x-auto custom-scrollbar">
              {CATEGORY_TABS.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition ${
                    activeCategory === cat
                      ? 'bg-pale-olive text-deep-olive border border-olive-600 font-bold'
                      : 'bg-white border border-soft-olive text-muted-grey hover:text-charcoal'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="text-[11px] font-mono text-muted-grey">
              Displaying <strong className="text-charcoal">{filteredAssets.length}</strong> instruments • Click any card to inspect
            </div>
          </div>

          {/* ── 7 Core Instruments Ticker Grid (Section A) ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {filteredAssets.map(asset => {
              const isSelected = selectedAssetId === asset.id;
              const price = asset.current_price;
              const hasPrice = price !== null && price !== undefined;
              const chgPct = asset.change_percent;
              const chgPts = asset.change_points;
              const isUp = typeof chgPct === 'number' && chgPct > 0;
              const isDown = typeof chgPct === 'number' && chgPct < 0;
              const freshSt = asset.freshness?.freshness_status || 'UNAVAILABLE';
              const badgeCls = getFreshnessBadgeStyle(freshSt);

              return (
                <div
                  key={asset.id}
                  onClick={() => setSelectedAssetId(asset.id)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-pale-olive/90 border-olive-700 shadow-xs ring-1 ring-olive-700/30'
                      : hasPrice
                        ? 'bg-white border-soft-olive hover:border-olive-400 hover:shadow-2xs'
                        : 'bg-warm-white border-stone-300 hover:border-olive-400'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[9px] font-mono font-bold text-olive-800 uppercase bg-white px-2 py-0.5 rounded border border-soft-olive">
                        {asset.category}
                      </span>
                      <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded border ${badgeCls}`}>
                        {asset.data_status || freshSt}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-2">
                      <h3 className="text-sm font-bold font-serif text-charcoal">
                        {asset.name}
                      </h3>
                      <span className="text-[10px] font-mono text-muted-grey shrink-0">{asset.ticker}</span>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-soft-olive/60 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <div className={`text-lg font-bold font-display leading-none ${hasPrice ? 'text-charcoal' : 'text-stone-500 text-sm font-mono'}`}>
                        {hasPrice ? formatInstrumentValue(price, asset.unit) : 'Unavailable'}
                        {hasPrice && asset.unit && (
                          <span className="text-[11px] font-normal text-muted-grey ml-1 font-mono">{asset.unit}</span>
                        )}
                      </div>
                      <div className="text-[9px] font-mono text-muted-grey mt-1 truncate">
                        {hasPrice
                          ? `Obs: ${asset.freshness?.observation_timestamp || asset.last_updated || 'N/A'}`
                          : asset.freshness?.access_requirement || 'Exchange license required'}
                      </div>
                      <div className="text-[9px] font-mono text-muted-grey truncate">
                        Src: {asset.data_source}
                      </div>
                    </div>

                    {hasPrice && typeof chgPct === 'number' ? (
                      <div className="text-right shrink-0">
                        <span
                          className={`inline-flex items-center text-xs font-mono font-bold ${
                            isUp ? 'text-olive-700' : isDown ? 'text-amber-900' : 'text-muted-grey'
                          }`}
                        >
                          {isUp && <TrendingUp className="w-3.5 h-3.5 mr-0.5" />}
                          {isDown && <TrendingDown className="w-3.5 h-3.5 mr-0.5" />}
                          {isUp ? '+' : ''}{chgPct}%
                        </span>
                        <div className="text-[10px] font-mono text-muted-grey">
                          {typeof chgPts === 'number' ? `${chgPts > 0 ? '+' : ''}${chgPts.toFixed(2)}` : ''}
                        </div>
                      </div>
                    ) : (
                      <span className="text-[10px] font-mono text-stone-500 shrink-0">License Gated</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Active Instrument Inspector & Interactive Chart Canvas (Section B) ── */}
          {activeAsset?.id && (
          <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
            {/* Header with Active Instrument Metadata & Data Integrity Stamp */}
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-soft-olive">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-mono uppercase font-bold text-olive-800 bg-pale-olive px-2.5 py-0.5 rounded border border-soft-olive">
                    {activeAsset.category}
                  </span>
                  <span className="text-xs font-mono text-muted-grey">{activeAsset.ticker}</span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold border ${getFreshnessBadgeStyle(
                      activeAsset.freshness?.freshness_status
                    )}`}
                  >
                    {activeAsset.data_status || 'SOURCE UNAVAILABLE'}
                  </span>
                  {activeAsset.freshness?.rate_type && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-warm-white border border-soft-olive text-charcoal">
                      {activeAsset.freshness.rate_type}
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive">
                  {activeAsset.name}
                </h2>
                <p className="text-xs text-muted-grey max-w-2xl">
                  {activeAsset.macro_link}
                </p>
              </div>

              <div className="text-left lg:text-right bg-pale-olive/40 p-4 rounded-2xl border border-soft-olive min-w-[240px]">
                {activeAsset.current_price !== null && activeAsset.current_price !== undefined ? (
                  <>
                    <div className="text-2xl sm:text-3xl font-bold font-display text-charcoal">
                      {formatInstrumentValue(activeAsset.current_price, activeAsset.unit)}
                      {activeAsset.unit && (
                        <span className="text-sm font-normal text-muted-grey ml-1 font-mono">{activeAsset.unit}</span>
                      )}
                    </div>
                    <div className="flex items-center lg:justify-end space-x-2 mt-1 text-xs font-mono">
                      <span
                        className={`font-bold ${
                          (activeAsset.change_percent ?? 0) > 0
                            ? 'text-olive-700'
                            : (activeAsset.change_percent ?? 0) < 0
                              ? 'text-amber-900'
                              : 'text-muted-grey'
                        }`}
                      >
                        {activeAsset.change_percent > 0 ? '+' : ''}
                        {activeAsset.change_percent}%
                      </span>
                      <span className="text-muted-grey">
                        ({activeAsset.change_points > 0 ? '+' : ''}
                        {activeAsset.change_points?.toFixed?.(2) ?? activeAsset.change_points})
                      </span>
                    </div>
                    {activeAsset.previous_close !== null && activeAsset.previous_close !== undefined && (
                      <div className="text-[10px] font-mono text-muted-grey mt-1">
                        Prev Close ({activeAsset.freshness?.previous_observation_date}):{' '}
                        <strong className="text-charcoal">
                          {formatInstrumentValue(activeAsset.previous_close)} {activeAsset.unit}
                        </strong>
                      </div>
                    )}
                    <div className="text-[10px] font-mono text-muted-grey mt-0.5">
                      Observation Date: <strong className="text-charcoal">{activeAsset.freshness?.observation_timestamp}</strong>
                    </div>
                  </>
                ) : (
                  <div className="space-y-1">
                    <div className="text-lg font-bold font-mono text-stone-700">SOURCE UNAVAILABLE</div>
                    <p className="text-[11px] font-sans text-muted-grey">
                      {activeAsset.freshness?.access_requirement || 'Authorized market data license required.'}
                    </p>
                  </div>
                )}

                <button
                  onClick={() => setInvestigationModalOpen(true)}
                  className="mt-3 w-full inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-olive-800 to-deep-olive hover:from-olive-700 hover:to-olive-800 text-white font-mono font-bold text-xs shadow-xs transition"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>Investigate Investment</span>
                  <ArrowRight className="w-3 h-3 text-pale-olive" />
                </button>
              </div>
            </div>

            {/* Secondary FX Rate Type Comparison (e.g. ECB Official Reference vs Commercial Mid-Market vs RBI/FBIL note) */}
            {activeAsset.secondary_reference && (
              <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
                <div>
                  <span className="text-[10px] uppercase text-olive-800 font-bold block">
                    Primary: Official Daily Reference (ECB)
                  </span>
                  <div className="font-bold text-deep-olive text-sm mt-0.5">
                    {formatInstrumentValue(activeAsset.current_price)} {activeAsset.unit}
                  </div>
                  <div className="text-[10px] text-muted-grey">
                    Obs Date: {activeAsset.freshness?.observation_timestamp}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-olive-800 font-bold block">
                    Cross-Check: Mid-Market Indicative
                  </span>
                  <div className="font-bold text-charcoal text-sm mt-0.5">
                    {formatInstrumentValue(activeAsset.secondary_reference.rate)} {activeAsset.unit}
                  </div>
                  <div className="text-[10px] text-muted-grey truncate" title={activeAsset.secondary_reference.observation_timestamp}>
                    {activeAsset.secondary_reference.provider}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-muted-grey font-bold block">
                    Onshore Settlement Fix: RBI / FBIL
                  </span>
                  <div className="text-[11px] font-sans text-muted-grey mt-0.5">
                    13:30 IST onshore polled fix requires RBI DBIE / FBIL institutional clearance (never substituted silently).
                  </div>
                </div>
              </div>
            )}

            {/* Centralized Data-Freshness & Licensing Strip */}
            {activeAsset.freshness && (
              <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 text-[10px] font-mono">
                <div>
                  <span className="text-muted-grey uppercase block">Source ID</span>
                  <strong className="text-charcoal break-all">{activeAsset.freshness.source_id}</strong>
                </div>
                <div>
                  <span className="text-muted-grey uppercase block">Observation Time</span>
                  <strong className="text-charcoal">{activeAsset.freshness.observation_timestamp || 'Unavailable'}</strong>
                </div>
                <div>
                  <span className="text-muted-grey uppercase block">Retrieved (UTC)</span>
                  <strong className="text-charcoal">
                    {activeAsset.freshness.retrieved_at
                      ? new Date(activeAsset.freshness.retrieved_at).toLocaleString('en-IN')
                      : 'Unavailable'}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-grey uppercase block">Frequency</span>
                  <strong className="text-charcoal">{activeAsset.freshness.frequency}</strong>
                </div>
                <div>
                  <span className="text-muted-grey uppercase block">Unit</span>
                  <strong className="text-charcoal">{activeAsset.freshness.unit}</strong>
                </div>
                <div>
                  <span className="text-muted-grey uppercase block">License / Access</span>
                  <strong className="text-charcoal">{activeAsset.freshness.license_status}</strong>
                </div>
                <div>
                  <span className="text-muted-grey uppercase block">Freshness</span>
                  <strong className="text-olive-800">{activeAsset.freshness.freshness_status}</strong>
                </div>
              </div>
            )}

            {/* Timeframe Controls & Chart Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex items-center space-x-1 overflow-x-auto custom-scrollbar bg-pale-olive p-1 rounded-xl border border-soft-olive">
                {TIMEFRAMES.map(tf => (
                  <button
                    key={tf.id}
                    onClick={() => setTimeframe(tf.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition whitespace-nowrap ${
                      timeframe === tf.id
                        ? 'bg-olive-800 text-white shadow-2xs'
                        : 'text-muted-grey hover:text-charcoal'
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center space-x-1.5 text-xs font-mono bg-white p-1 rounded-xl border border-soft-olive">
                <span className="text-[10px] text-muted-grey px-1 font-bold">TYPE:</span>
                <button
                  onClick={() => setChartType('area')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                    chartType === 'area' ? 'bg-olive-800 text-white shadow-2xs' : 'text-muted-grey hover:text-charcoal'
                  }`}
                >
                  Area
                </button>
                <button
                  onClick={() => setChartType('line')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                    chartType === 'line' ? 'bg-olive-800 text-white shadow-2xs' : 'text-muted-grey hover:text-charcoal'
                  }`}
                >
                  Line
                </button>
                <button
                  onClick={() => setChartType('bar')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                    chartType === 'bar' ? 'bg-olive-800 text-white shadow-2xs' : 'text-muted-grey hover:text-charcoal'
                  }`}
                >
                  Bar
                </button>
              </div>
            </div>

            {/* Chart Canvas */}
            <div className="bg-pale-olive/20 rounded-2xl p-4 border border-soft-olive relative">
              {loadingHistory && (
                <div className="absolute inset-0 bg-white/70 backdrop-blur-xs flex items-center justify-center rounded-2xl z-10">
                  <div className="flex items-center space-x-2 text-xs font-mono text-olive-800 font-bold">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Loading verified {activeAsset.name} {timeframe.toUpperCase()} series...</span>
                  </div>
                </div>
              )}

              {historyData.length === 0 ? (
                <div className="p-8 rounded-xl bg-warm-white border border-soft-olive text-center space-y-2 my-4">
                  <div className="text-xs font-mono font-bold uppercase text-charcoal">
                    {activeAsset.data_status === 'SOURCE UNAVAILABLE'
                      ? `${activeAsset.name} — Source Unavailable`
                      : `No Verified ${timeframe.toUpperCase()} Data Points Available`}
                  </div>
                  <p className="text-xs font-sans text-muted-grey max-w-xl mx-auto">
                    {historyMeta?.unavailable_reason ||
                      activeAsset.freshness?.access_requirement ||
                      'Select 1W–5Y for official daily feeds or 3M–5Y for monthly OECD bond yields.'}
                  </p>
                </div>
              ) : (
                <div className="w-full min-w-0 overflow-hidden relative" style={{ height: 320 }}>
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    {chartType === 'area' ? (
                      <AreaChart data={historyData} margin={{ top: 10, right: 15, left: 14, bottom: 5 }}>
                        <defs>
                          <linearGradient id="assetGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={ASSET_COLOR_MAP[activeAsset.id] || '#687747'} stopOpacity={0.35} />
                            <stop offset="95%" stopColor={ASSET_COLOR_MAP[activeAsset.id] || '#687747'} stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                        <XAxis
                          dataKey="period"
                          tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                          axisLine={{ stroke: themeColors.axisStroke }}
                          minTickGap={18}
                          tickLine={false}
                        />
                        <YAxis
                          width={74}
                          domain={['auto', 'auto']}
                          tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                          axisLine={{ stroke: themeColors.axisStroke }}
                          tickLine={false}
                          tickFormatter={(v) => Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                        />
                        <Tooltip
                          content={({ active, payload, label }) => {
                            if (active && payload && payload.length) {
                              return (
                                <div className="bg-white/95 backdrop-blur-md border border-soft-olive p-3 rounded-xl shadow-lg text-xs font-mono space-y-1">
                                  <div className="text-muted-grey font-bold text-[10px] pb-1 border-b border-soft-olive">
                                    Observation: {label}
                                  </div>
                                  <div className="flex items-center justify-between gap-4 text-deep-olive font-bold">
                                    <span>{activeAsset.name}:</span>
                                    <span>{payload[0].value} {activeAsset.unit}</span>
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke={ASSET_COLOR_MAP[activeAsset.id] || '#687747'}
                          strokeWidth={2.5}
                          fill="url(#assetGradient)"
                          dot={historyData.length <= 45 ? { r: 2.2, fill: ASSET_COLOR_MAP[activeAsset.id] || '#687747' } : false}
                        />
                      </AreaChart>
                    ) : chartType === 'line' ? (
                      <LineChart data={historyData} margin={{ top: 10, right: 15, left: 14, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                        <XAxis
                          dataKey="period"
                          tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                          axisLine={{ stroke: themeColors.axisStroke }}
                          minTickGap={18}
                          tickLine={false}
                        />
                        <YAxis
                          width={74}
                          domain={['auto', 'auto']}
                          tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                          axisLine={{ stroke: themeColors.axisStroke }}
                          tickLine={false}
                        />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="value"
                          stroke={ASSET_COLOR_MAP[activeAsset.id] || '#687747'}
                          strokeWidth={2.5}
                          dot={historyData.length <= 45 ? { r: 2.5, fill: ASSET_COLOR_MAP[activeAsset.id] || '#687747' } : false}
                        />
                      </LineChart>
                    ) : (
                      <BarChart data={historyData} margin={{ top: 10, right: 15, left: 14, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                        <XAxis
                          dataKey="period"
                          tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                          axisLine={{ stroke: themeColors.axisStroke }}
                          minTickGap={18}
                          tickLine={false}
                        />
                        <YAxis
                          width={74}
                          domain={['auto', 'auto']}
                          tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                          axisLine={{ stroke: themeColors.axisStroke }}
                          tickLine={false}
                        />
                        <Tooltip />
                        <Bar
                          dataKey="value"
                          fill={ASSET_COLOR_MAP[activeAsset.id] || '#687747'}
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                </div>
              )}

              {/* Data Integrity Footnote */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] font-mono text-muted-grey pt-2 border-t border-soft-olive/60 mt-2">
                <span>Provider: {activeAsset.data_source}</span>
                <span className="text-olive-800 font-bold">
                  {activeAsset.data_status_label}
                </span>
              </div>
            </div>

            {/* Valuation & Market Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey uppercase">52-Week High</div>
                <div className="font-bold text-charcoal mt-0.5">
                  {activeAsset.valuation?.high_52w ?? 'Unavailable'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey uppercase">52-Week Low</div>
                <div className="font-bold text-charcoal mt-0.5">
                  {activeAsset.valuation?.low_52w ?? 'Unavailable'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey uppercase">
                  {activeAsset.category === 'Sovereign Debt' ? 'Latest Official YTM' : 'P/E / Benchmark Multiple'}
                </div>
                <div className="font-bold text-charcoal mt-0.5">
                  {activeAsset.valuation?.yield_to_maturity
                    ? `${activeAsset.valuation.yield_to_maturity}%`
                    : (activeAsset.valuation?.pe_ratio ?? 'Unavailable')}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey uppercase">Previous Close</div>
                <div className="font-bold text-charcoal mt-0.5 truncate">
                  {activeAsset.previous_close !== null && activeAsset.previous_close !== undefined
                    ? `${formatInstrumentValue(activeAsset.previous_close)} ${activeAsset.unit}`
                    : 'Unavailable'}
                </div>
              </div>
            </div>

            {/* Global Market Benchmarks Comparative Reference */}
            <div className="pt-4 border-t border-soft-olive space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800">
                  GLOBAL MARKET BENCHMARKS (VERIFIED FRED SERIES &amp; LICENSE STATUS)
                </span>
                <Globe className="w-3.5 h-3.5 text-olive-700" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(backendOverview?.global_benchmarks || []).map((intl, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-pale-olive/30 border border-soft-olive space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] font-bold font-serif text-charcoal truncate">{intl.name}</div>
                      <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${getFreshnessBadgeStyle(intl.freshness_status)}`}>
                        {intl.freshness_status}
                      </span>
                    </div>
                    <div className="text-sm font-mono font-bold text-deep-olive">
                      {intl.value || 'Unavailable'}
                      {intl.change && <span className="text-[10px] font-normal text-olive-700 ml-1.5">{intl.change}</span>}
                    </div>
                    <div className="text-[9px] font-mono text-muted-grey truncate">
                      {intl.observation_date ? `Obs: ${intl.observation_date} • ${intl.source}` : (intl.license_note || intl.source)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* ── LAYER 2: DETAILED ECONOMIC ANALYSIS (7 RESEARCH QUESTIONS) ── */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {activeAsset?.id && (
          <DisclosureAccordion
            title={`Explore Detailed Economic Analysis: ${activeAsset.name}`}
            subtitle="7-part macroeconomic research breakdown: valuation drivers, fundamental cash flow anchors, and balance sheet transmission."
            icon={BookOpen}
            badge="Layer 2 Analysis"
            badgeColor="olive"
            defaultOpen={true}
          >
            <div className="space-y-4 pt-3 text-xs font-sans">
              {/* Question 1 & 2 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="bg-white p-4 rounded-xl border border-soft-olive space-y-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800 flex items-center space-x-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-olive-700" />
                    <span>1. Current Valuation Dynamics & Momentum</span>
                  </span>
                  <p className="text-charcoal leading-relaxed text-[11px]">
                    {activeAsset.layer2?.what_is_happening || activeAsset.macro_link || activeAsset.macroLink}
                  </p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-soft-olive space-y-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800 flex items-center space-x-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-olive-700" />
                    <span>2. What Does This Instrument Measure?</span>
                  </span>
                  <p className="text-muted-grey leading-relaxed text-[11px]">
                    {activeAsset.layer2?.what_it_measures || "Measures aggregate capital market expectations, sovereign fiscal solvency, and inflation-discounted future returns across Indian enterprise balance sheets."}
                  </p>
                </div>
              </div>

              {/* Question 3 & 4 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="bg-white p-4 rounded-xl border border-soft-olive space-y-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800 flex items-center space-x-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-olive-700" />
                    <span>3. Why Does It Matter to the Macroeconomy?</span>
                  </span>
                  <p className="text-muted-grey text-[11px] leading-relaxed">
                    {activeAsset.layer2?.why_it_matters || "Serves as the vital pricing baseline for commercial debt issuance, household wealth allocation, and foreign exchange reserves sustainability."}
                  </p>
                </div>
                <div className="bg-white p-4 rounded-xl border border-soft-olive space-y-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800 flex items-center space-x-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-olive-700" />
                    <span>4. Primary Domestic & Global Influencing Factors</span>
                  </span>
                  <ul className="text-muted-grey text-[11px] space-y-1 list-disc list-inside">
                    {(activeAsset.layer2?.contributing_factors || [
                      "RBI systemic liquidity stance and policy repo rate",
                      "Domestic retail mutual fund systematic investment plan (SIP) volume",
                      "Global crude oil benchmark prices and US Federal Reserve yield spread"
                    ]).map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Question 5: Transmission Flow */}
              <div className="bg-white p-4 rounded-xl border border-soft-olive space-y-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800 flex items-center space-x-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-olive-700" />
                  <span>5. Step-by-Step Transmission into the Wider Economy</span>
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 font-mono text-[10px]">
                  {(activeAsset.layer2?.transmission_channels || [
                    "Policy Action: Interbank interest rates adjust to repo stance",
                    "Cost of Capital: Corporate debt spreads and borrowing hurdle rates shift",
                    "Real Capex: Factory capacity expansion and employment respond"
                  ]).map((t, idx) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-pale-olive/60 border border-soft-olive">
                      <strong className="text-olive-800 block">Stage {idx + 1}</strong>
                      <span className="text-muted-grey font-sans text-[11px]">{t}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Question 6 & 7 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="bg-white p-4 rounded-xl border border-soft-olive space-y-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800 flex items-center space-x-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-olive-700" />
                    <span>6. Historical Stress Regimes & Evidence</span>
                  </span>
                  <ul className="text-muted-grey text-[11px] space-y-1 list-disc list-inside">
                    {(activeAsset.layer2?.historical_evidence || [
                      "2008 Global Financial Crisis: Severe liquidity tightening followed by rapid domestic monetary easing",
                      "2013 Taper Tantrum: Rupee depreciation pressured yields until FX swap windows stabilized flows",
                      "2020 Pandemic: Aggressive regulatory moratoriums and G-SAP anchored stability"
                    ]).map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
                <div className="bg-white p-4 rounded-xl border border-soft-olive space-y-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800 flex items-center space-x-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-olive-700" />
                    <span>7. Potential Implications & Forward Risks</span>
                  </span>
                  <ul className="text-muted-grey text-[11px] space-y-1 list-disc list-inside">
                    {(activeAsset.layer2?.potential_implications || [
                      "High multiples compress forward equity risk premia over sovereign debt",
                      "Sensitivity to rural consumption revival and food inflation prints"
                    ]).map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </DisclosureAccordion>
          )}

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* ── LAYER 3: RESEARCH, VALUATION METHODOLOGY & PROVENANCE ─────── */}
          {/* ════════════════════════════════════════════════════════════════ */}
          {activeAsset?.id && (
          <DisclosureAccordion
            title="Institutional Valuation Models, Term Premium & Data Provenance"
            subtitle="Examine theoretical pricing frameworks, equity risk premia, data sources, frequency, and statistical limitations."
            icon={ShieldAlert}
            badge="Layer 3 Technical"
            badgeColor="gold"
            defaultOpen={false}
          >
            <div className="space-y-4 pt-3 text-xs font-mono">
              <div className="bg-card p-4 rounded-xl border border-callout-amber-border space-y-2">
                <span className="text-[10px] font-bold text-callout-amber-text uppercase tracking-wider">
                  EQUITY RISK PREMIUM &amp; SOVEREIGN SPREAD METHODOLOGY
                </span>
                <p className="text-charcoal font-sans text-xs leading-relaxed">
                  The Implied Equity Risk Premium (ERP) is defined as:
                  <code className="block my-2 p-2.5 rounded-lg bg-pale-olive/60 font-mono text-[11px] text-deep-olive border border-soft-olive">
                    ERP = (1 / P/E_Equity_Index) − Y_10Y_GSec
                  </code>
                  Empirical calculation requires BOTH a licensed equity index P/E multiple and a matching daily sovereign G-Sec yield; Economic Pulse refuses to compute fake ERP spreads from stale placeholder numbers.
                </p>
              </div>

              <div className="bg-white p-4 rounded-xl border border-soft-olive grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <span className="text-muted-grey text-[10px] uppercase block">Benchmark Exchange & Sources:</span>
                  <div className="font-bold text-charcoal mt-0.5">
                    {activeAsset.layer3?.data_sources?.join(' • ') || activeAsset.data_source || 'NSE / BSE / CCIL / RBI'}
                  </div>
                </div>
                <div>
                  <span className="text-muted-grey text-[10px] uppercase block">Data Frequency:</span>
                  <div className="font-bold text-charcoal mt-0.5">
                    {activeAsset.layer3?.data_frequency || 'Continuous Tick / EOD Settlement'}
                  </div>
                </div>
                <div>
                  <span className="text-muted-grey text-[10px] uppercase block">Historical Coverage:</span>
                  <div className="font-bold text-charcoal mt-0.5">
                    {activeAsset.layer3?.historical_coverage || 'Multi-decade historical database'}
                  </div>
                </div>
                <div>
                  <span className="text-muted-grey text-[10px] uppercase block">Methodology:</span>
                  <div className="font-bold text-charcoal mt-0.5">
                    {activeAsset.layer3?.methodology || 'Free-float market cap / FIMMDA semi-annual YTM'}
                  </div>
                </div>
              </div>

              {/* Statistical Limitations */}
              <div className="bg-white p-4 rounded-xl border border-soft-olive space-y-1.5">
                <span className="text-[10px] uppercase text-muted-grey font-bold block">Statistical Limitations & Uncertainty:</span>
                <ul className="text-muted-grey font-sans text-xs space-y-1 list-disc list-inside">
                  {(activeAsset.layer3?.statistical_limitations || [
                    "Liquidity concentration in top index constituents",
                    "Corporate earnings announcements carry 45-day reporting lag",
                    "Intervention in FX forward book suppresses spot volatility"
                  ]).map((lim, i) => (
                    <li key={i}>{lim}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded-xl bg-pale-olive border border-soft-olive text-[11px] text-olive-900 font-mono">
                <strong>Data Provenance Notice:</strong> {activeAsset.data_status_label || 'Verified provider provenance active.'}
              </div>
            </div>
          </DisclosureAccordion>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ── SECTION E: MULTI-ASSET COMPARISON & CORRELATION ANALYSIS ─── */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {activeSubSection === 'compare' && (
        <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
            <div>
              <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
                <GitCompare className="w-3.5 h-3.5" />
                <span>CROSS-ASSET NORMALIZED PERFORMANCE & EMPIRICAL CORRELATION</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-1">
                Multi-Asset Movement Comparison
              </h2>
              <p className="text-xs text-muted-grey mt-0.5">
                Select 2 to 4 financial instruments to compare relative price performance indexed to 100.0 over a synchronized timeframe.
              </p>
            </div>

            {/* Timeframe Selector for Comparison */}
            <div className="flex items-center space-x-1 bg-pale-olive p-1 rounded-xl border border-soft-olive">
              {TIMEFRAMES.slice(1).map(tf => (
                <button
                  key={tf.id}
                  onClick={() => setCompareTimeframe(tf.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition ${
                    compareTimeframe === tf.id
                      ? 'bg-olive-800 text-white shadow-2xs'
                      : 'text-muted-grey hover:text-charcoal'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          </div>

          {/* Instrument Selection Checkboxes */}
          <div className="space-y-2">
            <span className="text-[11px] font-mono text-muted-grey font-bold uppercase">
              SELECT INSTRUMENTS TO COMPARE (2 TO 4):
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {allAssets.map(asset => {
                const isChecked = compareAssetIds.includes(asset.id);
                return (
                  <button
                    key={asset.id}
                    onClick={() => toggleCompareAsset(asset.id)}
                    className={`p-2.5 rounded-xl border text-left transition flex items-center justify-between ${
                      isChecked
                        ? 'bg-pale-olive border-olive-700 text-deep-olive font-bold'
                        : 'bg-white border-soft-olive text-muted-grey hover:bg-pale-olive/50'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-serif text-charcoal">{asset.name}</div>
                      <div className="text-[9px] font-mono text-muted-grey">{asset.ticker}</div>
                    </div>
                    {isChecked && <Check className="w-3.5 h-3.5 text-olive-800 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Normalized Comparison Chart Canvas */}
          <div className="bg-pale-olive/20 rounded-2xl p-4 border border-soft-olive relative">
            {loadingCompare && (
              <div className="absolute inset-0 bg-white/70 backdrop-blur-xs flex items-center justify-center rounded-2xl z-10">
                <div className="flex items-center space-x-2 text-xs font-mono text-olive-800 font-bold">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Computing normalized comparative series...</span>
                </div>
              </div>
            )}

            <div className="text-xs font-mono text-charcoal font-bold mb-3 flex items-center justify-between">
              <span>NORMALIZED PERFORMANCE (TIMEFRAME COMMENCEMENT = 100.0)</span>
              <span className="text-[10px] text-muted-grey font-normal">Indexed to 100 at t = 0</span>
            </div>

            <div className="w-full min-w-0 overflow-hidden relative" style={{ height: 340 }}>
              {compareData && !compareData.compatible ? (
                <div className="p-8 rounded-2xl bg-warm-white border border-soft-olive text-center space-y-2 my-6">
                  <div className="text-xs font-mono font-bold uppercase text-charcoal">
                    Multi-Asset Comparison Unavailable
                  </div>
                  <p className="text-xs font-sans text-muted-grey max-w-xl mx-auto">
                    {compareData.methodology_note}
                  </p>
                  {compareData.unavailable_instruments?.length > 0 && (
                    <div className="text-[11px] font-mono text-amber-900 pt-2 space-y-1">
                      {compareData.unavailable_instruments.map((u) => (
                        <div key={u.instrument_id}>
                          • {u.name}: {u.reason}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart data={compareData?.combined_timeline || []} margin={{ top: 10, right: 20, left: 14, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                    <XAxis
                      dataKey="period"
                      tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      axisLine={{ stroke: themeColors.axisStroke }}
                      minTickGap={18}
                      tickLine={false}
                    />
                    <YAxis
                      width={60}
                      domain={['auto', 'auto']}
                      tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      axisLine={{ stroke: themeColors.axisStroke }}
                      tickLine={false}
                      unit=" pts"
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (active && payload && payload.length) {
                          return (
                            <div className="bg-white/95 backdrop-blur-md border border-soft-olive p-3 rounded-xl shadow-lg text-xs font-mono space-y-1.5">
                              <div className="text-muted-grey font-bold text-[10px] pb-1 border-b border-soft-olive">
                                Period: {label}
                              </div>
                              {payload.map((p, idx) => (
                                <div key={idx} className="flex items-center justify-between gap-4 font-semibold" style={{ color: p.color }}>
                                  <span>{p.name}:</span>
                                  <span>{p.value} (Idx)</span>
                                </div>
                              ))}
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Legend wrapperStyle={{ fontFamily: 'JetBrains Mono', fontSize: '11px', paddingTop: '10px' }} />
                    {(compareData?.series || []).map(ser => {
                      const color = ASSET_COLOR_MAP[ser.instrument_id] || '#687747';
                      return (
                        <Line
                          key={ser.instrument_id}
                          type="monotone"
                          dataKey={`${ser.instrument_id}_normalized`}
                          name={ser.name}
                          stroke={color}
                          strokeWidth={2.5}
                          dot={false}
                        />
                      );
                    })}
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Correlation Analysis Box (When 2 instruments are selected) */}
          {compareData?.correlation ? (
            <div className="p-4 rounded-2xl bg-white border border-soft-olive space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-soft-olive">
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
                    STATISTICAL CORRELATION COEFFICIENT
                  </span>
                  <span className="text-xs font-bold font-serif text-charcoal">
                    {compareData.correlation.pair}
                  </span>
                </div>
                <div className="text-base font-bold font-mono text-deep-olive">
                  r = {compareData.correlation.correlation_coefficient > 0 ? '+' : ''}{compareData.correlation.correlation_coefficient}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
                <div className="p-2.5 rounded-xl bg-pale-olive/50 border border-soft-olive">
                  <span className="text-[10px] text-muted-grey uppercase block">Relationship Direction:</span>
                  <span className="font-bold text-charcoal capitalize">{compareData.correlation.direction}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-pale-olive/50 border border-soft-olive">
                  <span className="text-[10px] text-muted-grey uppercase block">Correlation Strength:</span>
                  <span className="font-bold text-charcoal capitalize">{compareData.correlation.strength}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-pale-olive/50 border border-soft-olive">
                  <span className="text-[10px] text-muted-grey uppercase block">Sample Observations:</span>
                  <span className="font-bold text-charcoal">{compareData.correlation.sample_periods} periods ({compareTimeframe.toUpperCase()})</span>
                </div>
              </div>

              {/* Critical Epistemic Disclaimer */}
              <div className="p-3 rounded-xl bg-callout-amber-bg border border-callout-amber-border flex items-start space-x-2.5 text-xs text-charcoal">
                <AlertTriangle className="w-4 h-4 text-callout-amber-text shrink-0 mt-0.5" />
                <div className="font-sans leading-relaxed">
                  <strong className="text-callout-amber-text font-mono text-[10px] uppercase block">
                    CRITICAL CAUSALITY & METHODOLOGY DISCLAIMER:
                  </strong>
                  Correlation does not establish causation. Observed statistical co-movements often stem from common exogenous macro shocks (such as changes in global liquidity, Federal Reserve rate pivots, or geopolitical conflicts) rather than a direct bilateral causal relationship.
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-pale-olive/50 border border-soft-olive text-xs font-mono text-muted-grey">
              Select exactly 2 instruments above to compute Pearson correlation coefficient ($r$), sample size, and statistical relationship breakdown.
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ── SECTION D: ECONOMIC TRANSMISSION ANALYSIS ─────────────────── */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {activeSubSection === 'transmissions' && (
        <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
          <div>
            <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
              <Cpu className="w-3.5 h-3.5" />
              <span>MACRO TRANSMISSION CHANNELS & CAUSAL MECHANISMS</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-1">
              Economic Transmission Analysis
            </h2>
            <p className="text-xs text-muted-grey mt-0.5">
              Interactive pipeline tracing how financial asset movements transmit through corporate balance sheets, consumer budgets, and sovereign accounts.
            </p>
          </div>

          {/* Transmission Channel Selector Tabs */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
            {(transmissionChannels.length > 0 ? transmissionChannels : [
              { id: 'rate_transmission', title: 'RBI Rates → Yields → Capex' },
              { id: 'oil_transmission', title: 'Crude Oil → Imports → CPI' },
              { id: 'currency_transmission', title: 'USD/INR → Import Costs → CAD' },
              { id: 'bond_transmission', title: '10Y Yields → Sovereign Debt' },
              { id: 'global_transmission', title: 'Fed Rates → FPI → Equities' }
            ]).map(t => {
              const isActive = selectedTransmissionId === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedTransmissionId(t.id)}
                  className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between ${
                    isActive
                      ? 'bg-pale-olive border-olive-700 shadow-xs'
                      : 'bg-white border-soft-olive hover:bg-pale-olive/40'
                  }`}
                >
                  <span className="text-[10px] font-mono font-bold uppercase text-olive-800">
                    CHANNEL {t.id.slice(0, 4)}
                  </span>
                  <div className="text-xs font-bold font-serif text-charcoal mt-1">
                    {t.title}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Transmission Pipeline Display */}
          <div className="bg-pale-olive/30 rounded-2xl p-5 border border-soft-olive space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-soft-olive">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800 bg-white px-2 py-0.5 rounded border border-soft-olive">
                  {activeTransmission.mechanism_type || 'Established Economic Mechanism'}
                </span>
                <h3 className="text-lg font-bold font-serif text-deep-olive mt-1">
                  {activeTransmission.title}
                </h3>
              </div>

              <div className="text-xs font-mono text-muted-grey">
                Trigger: <strong className="text-charcoal">{activeTransmission.trigger_asset}</strong>
              </div>
            </div>

            {/* 4-Stage Visual Transmission Pipeline */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(activeTransmission.stages || []).map((stg, idx) => (
                <div key={idx} className="bg-white p-3.5 rounded-xl border border-soft-olive relative space-y-1.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold text-olive-800">
                      STAGE {idx + 1}
                    </span>
                    {idx < 3 && <ArrowRight className="w-3.5 h-3.5 text-muted-grey hidden lg:block" />}
                  </div>
                  <h4 className="text-xs font-bold font-serif text-charcoal">{stg.stage}</h4>
                  <p className="text-[11px] text-muted-grey font-sans leading-relaxed">{stg.detail}</p>
                </div>
              ))}
            </div>

            {/* Theoretical Foundations vs Empirical Realities */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2">
              <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase text-olive-800 block">
                  THEORETICAL ECONOMIC FOUNDATION:
                </span>
                <p className="text-xs text-charcoal font-sans leading-relaxed">
                  {activeTransmission.theoretical_foundation}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-white border border-soft-olive space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase text-olive-800 block">
                  EMPIRICAL CAVEATS & STRUCTURAL FRICTIONS:
                </span>
                <p className="text-xs text-muted-grey font-sans leading-relaxed">
                  {activeTransmission.empirical_caveats}
                </p>
              </div>
            </div>

            {/* Monitored Macro Indicators */}
            <div className="flex items-center space-x-2 pt-2 border-t border-soft-olive text-xs font-mono">
              <span className="text-muted-grey font-bold text-[10px] uppercase">Monitored Transmission Indicators:</span>
              <div className="flex flex-wrap gap-1.5">
                {(activeTransmission.key_indicators || []).map((ind, i) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-white border border-soft-olive text-charcoal text-[11px]">
                    {ind}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════ */}
      {/* ── SECTION C: MARKET INTELLIGENCE BY ASSET CLASS ────────────── */}
      {/* ════════════════════════════════════════════════════════════════ */}
      {activeSubSection === 'intelligence' && (
        <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
          <div>
            <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
              <BookOpen className="w-3.5 h-3.5" />
              <span>MACROECONOMIC RELEVANCE & ASSET DOMAIN REGIMES</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-1">
              Market Intelligence Dossiers
            </h2>
            <p className="text-xs text-muted-grey mt-0.5">
              Comprehensive institutional breakdown of India's 5 core financial market pillars and their role in economic policy.
            </p>
          </div>

          {/* 5 Domain Navigation Tabs */}
          <div className="flex items-center space-x-2 overflow-x-auto custom-scrollbar pb-1">
            {['Equity Markets', 'Currency Markets', 'Government Bonds', 'Commodities', 'Interest Rates'].map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedIntelCategory(cat)}
                className={`px-4 py-2 rounded-xl text-xs font-mono font-semibold transition whitespace-nowrap ${
                  selectedIntelCategory === cat
                    ? 'bg-olive-800 text-white shadow-2xs'
                    : 'bg-white border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Active Intelligence Dossier Card */}
          <div className="bg-pale-olive/20 rounded-2xl p-5 border border-soft-olive space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-soft-olive">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase text-olive-800 bg-white px-2 py-0.5 rounded border border-soft-olive">
                  {activeIntel.category}
                </span>
                <h3 className="text-lg font-bold font-serif text-deep-olive mt-1">
                  {activeIntel.title}
                </h3>
              </div>
              <div className="flex items-center space-x-1.5 text-xs font-mono text-muted-grey">
                <span>Key Instruments:</span>
                <strong className="text-charcoal">{(activeIntel.primary_instruments || []).join(', ')}</strong>
              </div>
            </div>

            {/* Macro Relevance Breakdown */}
            <div className="bg-white p-4 rounded-xl border border-soft-olive space-y-2">
              <span className="text-[10px] font-mono font-bold uppercase text-olive-800 block">
                MACROECONOMIC RELEVANCE & CAPITAL FORMATION:
              </span>
              <p className="text-xs text-charcoal font-sans leading-relaxed">
                {activeIntel.macro_relevance}
              </p>
            </div>

            {/* Current Regime & Policy Sensitivity */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="bg-white p-4 rounded-xl border border-soft-olive space-y-1.5">
                <span className="text-[10px] font-mono font-bold uppercase text-olive-800 block">
                  CURRENT OPERATING REGIME:
                </span>
                <p className="text-xs text-muted-grey font-sans leading-relaxed">
                  {activeIntel.current_regime}
                </p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-soft-olive space-y-1.5">
                <span className="text-[10px] font-mono font-bold uppercase text-olive-800 block">
                  POLICY & MONETARY SENSITIVITY:
                </span>
                <p className="text-xs text-muted-grey font-sans leading-relaxed">
                  {activeIntel.policy_sensitivity}
                </p>
              </div>
            </div>

            {/* Key Downside & Structural Risks */}
            <div className="bg-white p-4 rounded-xl border border-soft-olive space-y-2">
              <span className="text-[10px] font-mono font-bold uppercase text-olive-800 block">
                KEY SYSTEMIC RISKS TO MONITOR:
              </span>
              <ul className="text-xs text-muted-grey font-sans space-y-1 list-disc list-inside">
                {(activeIntel.key_risks || []).map((risk, idx) => (
                  <li key={idx}>{risk}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* AI Investment Intelligence Modal */}
      <AIInvestmentModal
        asset={activeAsset}
        isOpen={investigationModalOpen}
        onClose={() => setInvestigationModalOpen(false)}
      />
    </div>
  );
}
