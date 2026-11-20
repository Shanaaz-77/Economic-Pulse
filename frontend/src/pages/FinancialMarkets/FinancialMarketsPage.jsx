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

import { FINANCIAL_MARKETS_DATA } from '../../data/marketsData';
import MarketsService from '../../services/marketsService';
import useThemeColors from '../../hooks/useThemeColors';
import DemoDataBadge from '../../components/common/DemoDataBadge';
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

export default function FinancialMarketsPage({ evidenceMode = false }) {
  const themeColors = useThemeColors();
  // Main view state
  const [activeCategory, setActiveCategory] = useState('All Instruments');
  const [selectedAssetId, setSelectedAssetId] = useState('nifty50');
  const [timeframe, setTimeframe] = useState('1m');
  const [chartType, setChartType] = useState('area'); // 'area' | 'line' | 'bar'
  const [activeSubSection, setActiveSubSection] = useState('overview'); // 'overview' | 'transmissions' | 'intelligence' | 'compare'
  const [investigationModalOpen, setInvestigationModalOpen] = useState(false);

  // Comparison module state
  const [compareAssetIds, setCompareAssetIds] = useState(['nifty50', 'crude']);
  const [compareTimeframe, setCompareTimeframe] = useState('1m');

  // Active Transmission Channel
  const [selectedTransmissionId, setSelectedTransmissionId] = useState('rate_transmission');

  // Active Intelligence Category
  const [selectedIntelCategory, setSelectedIntelCategory] = useState('Equity Markets');

  // Backend / Dynamic Data State
  const [backendOverview, setBackendOverview] = useState(null);
  const [historyData, setHistoryData] = useState([]);
  const [historyMeta, setHistoryMeta] = useState(null);
  const [compareData, setCompareData] = useState(null);
  const [transmissionChannels, setTransmissionChannels] = useState([]);
  const [marketIntelligence, setMarketIntelligence] = useState([]);
  
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [backendConnected, setBackendConnected] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState(new Date().toLocaleTimeString());

  // 1. Initial Overview & Metadata Fetch
  useEffect(() => {
    let isMounted = true;
    async function loadInitialData() {
      try {
        const [overviewRes, transRes, intelRes] = await Promise.all([
          MarketsService.getOverview().catch(() => null),
          MarketsService.getTransmissions().catch(() => null),
          MarketsService.getIntelligence().catch(() => null)
        ]);

        if (!isMounted) return;

        if (overviewRes && overviewRes.instruments) {
          setBackendOverview(overviewRes);
          setBackendConnected(true);
        }
        if (transRes && Array.isArray(transRes)) {
          setTransmissionChannels(transRes);
        }
        if (intelRes && Array.isArray(intelRes)) {
          setMarketIntelligence(intelRes);
        }
      } catch (err) {
        console.warn('Initial data load error:', err);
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
        console.warn(`Fallback for history (${selectedAssetId}, ${timeframe}):`, err);
        // Fallback to local data
        const fallbackAsset = allAssets.find(a => a.id === selectedAssetId);
        if (fallbackAsset && fallbackAsset.historical) {
          setHistoryData(fallbackAsset.historical);
          setHistoryMeta({
            instrument_id: fallbackAsset.id,
            timeframe,
            unit: fallbackAsset.unit || '',
            data_status: 'DEMO DATA',
            data_source: fallbackAsset.data_source || 'Exchange Settlement'
          });
        }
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
        console.warn('Comparison fetch error:', err);
      } finally {
        if (isMounted) setLoadingCompare(false);
      }
    }
    fetchCompare();
    return () => { isMounted = false; };
  }, [compareAssetIds, compareTimeframe]);

  // Consolidate asset list from backend or local fallback
  const allAssets = useMemo(() => {
    if (backendOverview && backendOverview.instruments) {
      return backendOverview.instruments;
    }
    // Default fallback from marketsData.js
    return [
      ...FINANCIAL_MARKETS_DATA.indices,
      ...FINANCIAL_MARKETS_DATA.fixedIncome,
      ...FINANCIAL_MARKETS_DATA.commoditiesCurrencies
    ].map(a => ({
      ...a,
      current_price: a.currentPrice ?? a.current_price,
      change_points: a.changePoints ?? a.change_points,
      change_percent: a.changePercent ?? a.change_percent,
      data_source: a.data_source || (a.category === 'Equities' ? 'NSE / BSE' : a.category === 'Sovereign Debt' ? 'CCIL / RBI NDS-OM' : 'MCX / ICE'),
      data_status: 'DEMO DATA',
      data_status_label: 'DEMO DATA — Replace with validated official data in production.'
    }));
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
    try {
      const overviewRes = await MarketsService.getOverview();
      if (overviewRes) setBackendOverview(overviewRes);
      const histRes = await MarketsService.getHistory(selectedAssetId, timeframe);
      if (histRes) {
        setHistoryData(histRes.history || []);
        setHistoryMeta(histRes);
      }
      setLastRefreshed(new Date().toLocaleTimeString());
      setBackendConnected(true);
    } catch {
      setLastRefreshed(new Date().toLocaleTimeString());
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
          <DemoDataBadge inline note="Simulated institutional benchmark values." />
          <button
            onClick={handleRefresh}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-soft-olive bg-white hover:bg-pale-olive text-charcoal text-xs font-mono transition shadow-2xs"
            title="Refresh market indicators from backend"
          >
            <RefreshCw className="w-3.5 h-3.5 text-olive-700" />
            <span>Sync ({lastRefreshed})</span>
          </button>
          <button
            onClick={() => setInvestigationModalOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl border border-olive-700 bg-olive-800 hover:bg-olive-700 text-white text-xs font-mono font-bold transition shadow-xs active:scale-95"
            title="Investigate if you invest in this asset under current macroeconomic conditions"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
            <span>Investigate Investment</span>
          </button>
        </div>
      </div>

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
              const price = asset.current_price ?? asset.currentPrice ?? 0;
              const chgPct = asset.change_percent ?? asset.changePercent ?? 0;
              const chgPts = asset.change_points ?? asset.changePoints ?? 0;
              const isUp = chgPct > 0;
              const isDown = chgPct < 0;

              return (
                <div
                  key={asset.id}
                  onClick={() => setSelectedAssetId(asset.id)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-pale-olive/90 border-olive-700 shadow-xs ring-1 ring-olive-700/30'
                      : 'bg-white border-soft-olive hover:border-olive-400 hover:shadow-2xs'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-mono font-bold text-olive-800 uppercase bg-white px-2 py-0.5 rounded border border-soft-olive">
                        {asset.category}
                      </span>
                      <div className="flex items-center space-x-1.5">
                        <span className="text-[10px] font-mono text-muted-grey">{asset.ticker}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedAssetId(asset.id);
                            setInvestigationModalOpen(true);
                          }}
                          className="p-1 rounded-md bg-pale-olive hover:bg-olive-200 text-olive-800 transition"
                          title={`Investigate ${asset.name} with AI`}
                          aria-label={`Investigate ${asset.name}`}
                        >
                          <Sparkles className="w-3 h-3 text-amber-600" />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-sm font-bold font-serif text-charcoal mt-2">
                      {asset.name}
                    </h3>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-soft-olive/60 flex items-end justify-between">
                    <div>
                      <div className="text-lg font-bold font-display text-charcoal leading-none">
                        {typeof price === 'number'
                          ? (price > 1000 ? price.toLocaleString('en-IN') : price.toFixed(2))
                          : price}
                        {asset.unit && <span className="text-[11px] font-normal text-muted-grey ml-1 font-mono">{asset.unit}</span>}
                      </div>
                      <div className="text-[9px] font-mono text-muted-grey mt-0.5 truncate max-w-[120px]">
                        Src: {asset.data_source || 'Exchange'}
                      </div>
                    </div>

                    <div className="text-right">
                      <span
                        className={`inline-flex items-center text-xs font-mono font-bold ${
                          isUp ? 'text-olive-700' : isDown ? 'text-olive-900' : 'text-muted-grey'
                        }`}
                      >
                        {isUp && <TrendingUp className="w-3.5 h-3.5 mr-0.5" />}
                        {isDown && <TrendingDown className="w-3.5 h-3.5 mr-0.5" />}
                        {isUp ? '+' : ''}{chgPct}%
                      </span>
                      <div className="text-[10px] font-mono text-muted-grey">
                        {isUp ? '+' : ''}{typeof chgPts === 'number' ? chgPts.toFixed(2) : chgPts}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Active Instrument Inspector & Interactive Chart Canvas (Section B) ── */}
          <div className="bg-white rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-6">
            {/* Header with Active Instrument Metadata & Data Integrity Stamp */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-soft-olive">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-mono uppercase font-bold text-olive-800 bg-pale-olive px-2.5 py-0.5 rounded border border-soft-olive">
                    {activeAsset.category}
                  </span>
                  <span className="text-xs font-mono text-muted-grey">{activeAsset.ticker}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-pale-olive text-olive-800 font-semibold border border-soft-olive">
                    {activeAsset.data_status || 'DEMO DATA'}
                  </span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1.5">
                  {activeAsset.name}
                </h2>
                <p className="text-xs text-muted-grey mt-1 max-w-2xl">
                  {activeAsset.macro_link || activeAsset.macroLink}
                </p>
              </div>

              <div className="text-left lg:text-right bg-pale-olive/40 p-3.5 rounded-2xl border border-soft-olive">
                <div className="text-2xl sm:text-3xl font-bold font-display text-charcoal">
                  {typeof (activeAsset.current_price ?? activeAsset.currentPrice) === 'number'
                    ? ((activeAsset.current_price ?? activeAsset.currentPrice) > 1000
                        ? (activeAsset.current_price ?? activeAsset.currentPrice).toLocaleString('en-IN')
                        : (activeAsset.current_price ?? activeAsset.currentPrice).toFixed(2))
                    : (activeAsset.current_price ?? activeAsset.currentPrice)}
                  {activeAsset.unit && <span className="text-sm font-normal text-muted-grey ml-1 font-mono">{activeAsset.unit}</span>}
                </div>
                <div className="flex items-center lg:justify-end space-x-2 mt-1">
                  <span
                    className={`inline-flex items-center text-xs font-mono font-bold ${
                      (activeAsset.change_percent ?? activeAsset.changePercent ?? 0) > 0 ? 'text-olive-700' : 'text-olive-900'
                    }`}
                  >
                    {(activeAsset.change_percent ?? activeAsset.changePercent ?? 0) > 0 ? '+' : ''}
                    {activeAsset.change_percent ?? activeAsset.changePercent}%
                  </span>
                  <span className="text-[10px] font-mono text-muted-grey">
                    ({(activeAsset.change_points ?? activeAsset.changePoints ?? 0) > 0 ? '+' : ''}
                    {activeAsset.change_points ?? activeAsset.changePoints})
                  </span>
                </div>
                <div className="text-[10px] font-mono text-muted-grey mt-1">
                  Updated: {activeAsset.last_updated ? new Date(activeAsset.last_updated).toLocaleString('en-IN') : 'Latest EOD Session'}
                </div>
                <button
                  onClick={() => setInvestigationModalOpen(true)}
                  className="mt-2.5 w-full inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-olive-800 to-deep-olive hover:from-olive-700 hover:to-olive-800 text-white font-mono font-bold text-xs shadow-xs transition active:scale-95 border border-olive-600/40"
                  title="Run macroeconomic AI investment analysis for this asset"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                  <span>Investigate Investment</span>
                  <ArrowRight className="w-3 h-3 text-pale-olive" />
                </button>
              </div>
            </div>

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
                    <span>Loading {activeAsset.name} {timeframe.toUpperCase()} series...</span>
                  </div>
                </div>
              )}

              <div className="w-full min-w-0 overflow-hidden relative" style={{ height: 320 }}>
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  {chartType === 'area' ? (
                    <AreaChart data={historyData} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                      <defs>
                        <linearGradient id="assetGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={ASSET_COLOR_MAP[activeAsset.id] || '#687747'} stopOpacity={0.35} />
                          <stop offset="95%" stopColor={ASSET_COLOR_MAP[activeAsset.id] || '#687747'} stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                      <XAxis
                        dataKey="period"
                        tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        axisLine={{ stroke: themeColors.axisStroke }}
                        tickLine={false}
                      />
                      <YAxis
                        width={54}
                        domain={['auto', 'auto']}
                        tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        axisLine={{ stroke: themeColors.axisStroke }}
                        tickLine={false}
                        unit={activeAsset.unit ? ` ${activeAsset.unit}` : ''}
                      />
                      <Tooltip
                        content={({ active, payload, label }) => {
                          if (active && payload && payload.length) {
                            return (
                              <div className="bg-white/95 backdrop-blur-md border border-soft-olive p-3 rounded-xl shadow-lg text-xs font-mono space-y-1">
                                <div className="text-muted-grey font-bold text-[10px] pb-1 border-b border-soft-olive">
                                  {label}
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
                        dot={{ r: 2.5, fill: ASSET_COLOR_MAP[activeAsset.id] || '#687747' }}
                      />
                    </AreaChart>
                  ) : chartType === 'line' ? (
                    <LineChart data={historyData} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                      <XAxis
                        dataKey="period"
                        tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        axisLine={{ stroke: themeColors.axisStroke }}
                        tickLine={false}
                      />
                      <YAxis
                        width={54}
                        domain={['auto', 'auto']}
                        tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        axisLine={{ stroke: themeColors.axisStroke }}
                        tickLine={false}
                        unit={activeAsset.unit ? ` ${activeAsset.unit}` : ''}
                      />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke={ASSET_COLOR_MAP[activeAsset.id] || '#687747'}
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: ASSET_COLOR_MAP[activeAsset.id] || '#687747' }}
                      />
                    </LineChart>
                  ) : (
                    <BarChart data={historyData} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                      <XAxis
                        dataKey="period"
                        tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        axisLine={{ stroke: themeColors.axisStroke }}
                        tickLine={false}
                      />
                      <YAxis
                        width={54}
                        domain={['auto', 'auto']}
                        tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                        axisLine={{ stroke: themeColors.axisStroke }}
                        tickLine={false}
                        unit={activeAsset.unit ? ` ${activeAsset.unit}` : ''}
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

              {/* Data Integrity Footnote */}
              <div className="flex items-center justify-between text-[10px] font-mono text-muted-grey pt-2 border-t border-soft-olive/60 mt-2">
                <span>Verified Source: {activeAsset.data_source || 'National Stock Exchange / CCIL / RBI'}</span>
                <span className="text-olive-800 font-bold">
                  {activeAsset.data_status_label || 'DEMO DATA — Replace with validated official data in production.'}
                </span>
              </div>
            </div>

            {/* Valuation & Market Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey uppercase">52-Week High</div>
                <div className="font-bold text-charcoal mt-0.5">
                  {activeAsset.valuation?.high_52w ?? activeAsset.high52 ?? 'N/A'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey uppercase">52-Week Low</div>
                <div className="font-bold text-charcoal mt-0.5">
                  {activeAsset.valuation?.low_52w ?? activeAsset.low52 ?? 'N/A'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey uppercase">
                  {activeAsset.category === 'Sovereign Debt' ? 'YTM / Coupon' : 'P/E / Multiplier'}
                </div>
                <div className="font-bold text-charcoal mt-0.5">
                  {activeAsset.valuation?.yield_to_maturity
                    ? `${activeAsset.valuation.yield_to_maturity}% (${activeAsset.valuation.coupon || 'Benchmark'})`
                    : (activeAsset.valuation?.pe_ratio ?? activeAsset.peRatio ?? 'N/A')}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                <div className="text-[10px] text-muted-grey uppercase">Volume / Turnover</div>
                <div className="font-bold text-charcoal mt-0.5 truncate">
                  {activeAsset.valuation?.turnover ?? activeAsset.turnover ?? 'High Interbank Liquidity'}
                </div>
              </div>
            </div>

            {/* Global Market Benchmarks Comparative Reference */}
            <div className="pt-4 border-t border-soft-olive space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800">
                  GLOBAL MARKET BENCHMARKS (COMPARATIVE REFERENCE)
                </span>
                <Globe className="w-3.5 h-3.5 text-olive-700" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(backendOverview?.global_benchmarks || FINANCIAL_MARKETS_DATA.internationalIndices).map((intl, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-pale-olive/30 border border-soft-olive">
                    <div className="text-[11px] font-bold font-serif text-charcoal truncate">{intl.name}</div>
                    <div className="text-xs font-mono font-bold text-deep-olive mt-0.5">{intl.value}</div>
                    <div className="text-[10px] font-mono text-olive-700">{intl.change}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* ── LAYER 2: DETAILED ECONOMIC ANALYSIS (7 RESEARCH QUESTIONS) ── */}
          {/* ════════════════════════════════════════════════════════════════ */}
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

          {/* ════════════════════════════════════════════════════════════════ */}
          {/* ── LAYER 3: RESEARCH, VALUATION METHODOLOGY & PROVENANCE ─────── */}
          {/* ════════════════════════════════════════════════════════════════ */}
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
                  EQUITY RISK PREMIUM & SOVEREIGN SPREAD FORMULATION
                </span>
                <p className="text-charcoal font-sans text-xs leading-relaxed">
                  The Implied Equity Risk Premium (ERP) for Indian equities is computed as the reciprocal of the trailing earnings yield minus the 10-Year G-Sec sovereign yield:
                  <code className="block my-2 p-2.5 rounded-lg bg-pale-olive/60 font-mono text-[11px] text-deep-olive border border-soft-olive">
                    ERP = (1 / P/E_Nifty) - Y_10Y_GSec = (1 / 22.8) - 6.86% = 4.38% - 6.86% = -2.48% (Yield Gap)
                  </code>
                  Historically, negative yield gap episodes occur during corporate earnings expansion phases when investors price in sustained future double-digit EPS growth.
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
                <strong>Data Provenance Notice:</strong> {activeAsset.data_status_label || 'DEMO DATA — Replace with validated official data in production.'}
              </div>
            </div>
          </DisclosureAccordion>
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
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={compareData?.combined_timeline || []} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                  <XAxis
                    dataKey="period"
                    tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: themeColors.axisStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    width={52}
                    domain={['auto', 'auto']}
                    tick={{ fill: themeColors.axisText, fontSize: 11, fontFamily: 'JetBrains Mono' }}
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
                                <span>{p.value} (Norm)</span>
                              </div>
                            ))}
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend wrapperStyle={{ fontFamily: 'JetBrains Mono', fontSize: '11px', paddingTop: '10px' }} />
                  {compareAssetIds.map(id => {
                    const inst = allAssets.find(a => a.id === id);
                    const color = ASSET_COLOR_MAP[id] || '#687747';
                    return (
                      <Line
                        key={id}
                        type="monotone"
                        dataKey={`${id}_normalized`}
                        name={inst?.name || id}
                        stroke={color}
                        strokeWidth={2.5}
                        dot={{ r: 2.5, fill: color }}
                      />
                    );
                  })}
                </LineChart>
              </ResponsiveContainer>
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
