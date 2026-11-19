import React, { useState } from 'react';
import {
  Activity, Globe, TrendingUp, ArrowRight, ShieldCheck,
  ChevronRight, Landmark, GitBranch, Share2, Sliders, MapPin,
  Cpu, BookOpen, Info, ExternalLink, Calendar, AlertCircle
} from 'lucide-react';
import { INDICATORS_DATA } from '../../data/indicatorsData';
import { FINANCIAL_MARKETS_DATA } from '../../data/marketsData';
import { REGIONAL_DATA } from '../../data/regionalData';
import IndicatorCard from '../../components/cards/IndicatorCard';
import MarketCard from '../../components/cards/MarketCard';
import DemoDataBadge from '../../components/common/DemoDataBadge';

export default function HomePage({
  setCurrentTab,
  evidenceMode = false,
  selectedState = '',
  setSelectedState
}) {
  const [selectedRegion, setSelectedRegion] = useState(selectedState || 'all');

  // Key indicators for executive pulse
  const topIndicators = INDICATORS_DATA.filter(i =>
    ['gdp', 'cpi', 'repo_rate', 'unemployment', 'forex', 'fiscal_deficit'].includes(i.id)
  );

  // Key market tickers
  const marketTickers = [
    ...FINANCIAL_MARKETS_DATA.indices.slice(0, 2),
    ...FINANCIAL_MARKETS_DATA.fixedIncome.slice(0, 1),
    ...FINANCIAL_MARKETS_DATA.commoditiesCurrencies.slice(0, 3)
  ];

  const quickNavModules = [
    { id: 'indicators', title: 'Economic Indicators', icon: Activity, desc: '16 core macroeconomic indicators with historical multi-year series.', count: '16 Metrics' },
    { id: 'markets', title: 'Financial Markets', icon: Landmark, desc: 'Equities, sovereign bond yields, currencies, and energy commodities.', count: 'Live Benchmarks' },
    { id: 'forecasts', title: 'Economic Forecasts', icon: GitBranch, desc: 'ML/DL nowcasts and forecasts with 80% & 95% uncertainty bands.', count: '4 Models' },
    { id: 'relationships', title: 'Relationship Explorer', icon: Share2, desc: 'Transmission channels, causality vs. correlation, and empirical lags.', count: '8 Channels' },
    { id: 'scenarios', title: 'Scenario Simulator', icon: Sliders, desc: 'What-if policy stress tests: crude spikes, rate hikes, and rupee shocks.', count: 'Interactive' },
    { id: 'regional', title: 'Regional Analysis', icon: MapPin, desc: 'Interactive geographic heatmap of 28 Indian states & district clusters.', count: '28 States' },
    { id: 'explainable-ai', title: 'Explainable AI', icon: Cpu, desc: 'SHAP feature attributions and LIME local explanation surrogates.', count: 'XAI Engine' },
    { id: 'learn', title: 'Learn & Insights', icon: BookOpen, desc: 'Economic literacy, historical case studies, and interactive quizzes.', count: 'Literacy Hub' },
    { id: 'about', title: 'About Economic Pulse', icon: Info, desc: 'Mission, non-partisan charter, data transparency, and methodology.', count: 'Methodology' }
  ];

  const curatedBriefs = [
    {
      date: 'Sept 26, 2026',
      source: 'MoSPI / NSO',
      title: 'Real GDP Growth Sustained at 7.4% in Q1 2026-27',
      summary: 'Public infrastructure capital outlay and robust services exports drive healthy output expansion, while private manufacturing investment shows gradual sequential revival.',
      badge: 'Official Release'
    },
    {
      date: 'Sept 20, 2026',
      source: 'RBI Weekly Supplement',
      title: 'Foreign Exchange Reserves Touch Record Peak of $682.1 Billion',
      summary: 'Strong foreign institutional inflows and stable current account dynamics provide over 11.5 months of projected import cover, buffering against external volatility.',
      badge: 'Reserve Moat'
    },
    {
      date: 'Sept 14, 2026',
      source: 'DPIIT / Commerce Ministry',
      title: 'WPI Inflation Moderates to 1.8% as Producer Input Pressures Ease',
      summary: 'Benign global crude oil pricing and stable basic metals indices keep wholesale producer costs subdued, supporting downstream consumer price stability.',
      badge: 'Prices'
    }
  ];

  return (
    <div className="space-y-8 animate-fadeIn pb-12">
      {/* ── 1. HERO BRANDING & EXECUTIVE PULSE BANNER ── */}
      <section className="bg-white rounded-3xl border border-soft-olive p-6 sm:p-8 shadow-xs relative overflow-hidden">
        {/* Subtle decorative background pattern */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-pale-olive/50 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-olive-600 animate-pulse" />
              <span className="text-xs font-mono font-bold tracking-widest text-olive-800 uppercase">
                MACROECONOMIC INTELLIGENCE LAYER
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-pale-olive text-olive-700 border border-soft-olive">
                September 2026 Benchmark
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-serif text-deep-olive tracking-tight leading-tight">
              ECONOMIC PULSE
            </h1>

            <p className="text-base sm:text-lg text-charcoal/90 font-serif italic max-w-2xl">
              "Understand the Economy. Question the Claims. Explore the Trade-offs."
            </p>

            <p className="text-xs sm:text-sm text-muted-grey font-sans leading-relaxed pt-1">
              An evidence-driven, non-partisan platform for analyzing macroeconomic indicators, financial markets,
              structural relationships, regional disparities, forecasting models, and counterfactual policy simulations.
            </p>
          </div>

          {/* Region / Benchmark Selector Card */}
          <div className="bg-pale-olive/80 border border-soft-olive p-4 rounded-2xl sm:w-72 shrink-0 space-y-2.5 shadow-2xs">
            <div className="text-[10px] font-mono uppercase font-bold text-olive-800 flex items-center justify-between">
              <span>GEOGRAPHIC FILTER</span>
              <Globe className="w-3.5 h-3.5 text-olive-600" />
            </div>

            <select
              value={selectedRegion}
              onChange={(e) => {
                setSelectedRegion(e.target.value);
                if (setSelectedState) setSelectedState(e.target.value === 'all' ? '' : e.target.value);
              }}
              className="w-full text-xs font-medium text-charcoal bg-white border border-soft-olive rounded-xl px-3 py-2 outline-none focus:border-olive-600 shadow-2xs"
            >
              <option value="all">India (National Benchmark)</option>
              {REGIONAL_DATA.states.map(s => (
                <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
              ))}
            </select>

            <div className="text-[11px] font-mono text-muted-grey flex items-center justify-between pt-1">
              <span>Benchmark GSDP:</span>
              <span className="text-olive-800 font-bold">
                {selectedRegion === 'all'
                  ? '7.4% YoY'
                  : `${REGIONAL_DATA.states.find(s => s.id === selectedRegion)?.gsdpGrowth}% YoY`}
              </span>
            </div>
          </div>
        </div>

        {/* Global Demo Data Notice */}
        <div className="mt-6 pt-4 border-t border-soft-olive">
          <DemoDataBadge note="This deployment reflects illustrative benchmark data for policy simulation and research validation." />
        </div>
      </section>

      {/* ── 2. EXECUTIVE INDICATOR CARDS (6 Core Metrics) ── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
              NATIONAL MACRO PULSE
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive">
              Key Macroeconomic Indicators
            </h2>
          </div>
          <button
            onClick={() => setCurrentTab('indicators')}
            className="text-xs font-semibold text-olive-700 hover:text-deep-olive flex items-center space-x-1 group"
          >
            <span>View all 16 indicators</span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {topIndicators.map(indicator => (
            <IndicatorCard
              key={indicator.id}
              indicator={indicator}
              onClick={() => setCurrentTab('indicators')}
              evidenceMode={evidenceMode}
            />
          ))}
        </div>
      </section>

      {/* ── 3. FINANCIAL MARKETS OVERVIEW (Equities, Yields, FX, Oil) ── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
              CAPITAL MARKETS & COMMODITIES
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive">
              Financial Market Conditions
            </h2>
          </div>
          <button
            onClick={() => setCurrentTab('markets')}
            className="text-xs font-semibold text-olive-700 hover:text-deep-olive flex items-center space-x-1 group"
          >
            <span>Explore full markets view</span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {marketTickers.map(item => (
            <MarketCard
              key={item.id}
              item={item}
              onClick={() => setCurrentTab('markets')}
              evidenceMode={evidenceMode}
            />
          ))}
        </div>
      </section>

      {/* ── 4. CURATED ECONOMIC BRIEFS & REGIONAL SNAPSHOT ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Curated Macro Briefs (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-soft-olive p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-soft-olive">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-olive-700 font-bold">
                EVIDENCE LOG
              </span>
              <h3 className="text-lg font-bold font-serif text-deep-olive">
                Latest Economic Developments & Releases
              </h3>
            </div>
            <Calendar className="w-4 h-4 text-olive-600" />
          </div>

          <div className="space-y-3.5">
            {curatedBriefs.map((brief, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-pale-olive/50 border border-soft-olive hover:border-olive-300 transition-colors"
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-muted-grey mb-1">
                  <span className="text-olive-800 font-semibold">{brief.source}</span>
                  <span>{brief.date}</span>
                </div>
                <h4 className="text-sm font-bold font-serif text-charcoal">
                  {brief.title}
                </h4>
                <p className="text-xs text-muted-grey mt-1 font-sans leading-relaxed">
                  {brief.summary}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Regional Intelligence Spotlight (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-soft-olive p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-soft-olive">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-olive-700 font-bold">
                  REGIONAL SPOTLIGHT
                </span>
                <h3 className="text-lg font-bold font-serif text-deep-olive">
                  State Growth Leaders
                </h3>
              </div>
              <MapPin className="w-4 h-4 text-olive-600" />
            </div>

            <div className="mt-4 space-y-2.5">
              {REGIONAL_DATA.states.slice(0, 4).map(st => (
                <div
                  key={st.id}
                  onClick={() => setCurrentTab('regional')}
                  className="flex items-center justify-between p-2.5 rounded-xl hover:bg-pale-olive border border-transparent hover:border-soft-olive transition cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-bold font-serif text-charcoal">{st.name}</div>
                    <div className="text-[10px] font-mono text-muted-grey">GSDP: {st.gsdp}</div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-mono font-bold text-olive-800 bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
                      +{st.gsdpGrowth}% YoY
                    </span>
                    <div className="text-[10px] font-mono text-muted-grey mt-0.5">
                      PCI: ₹{st.perCapitaIncome}L
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => setCurrentTab('regional')}
            className="w-full py-2.5 rounded-xl bg-sidebar-olive text-white text-xs font-semibold hover:bg-olive-800 transition flex items-center justify-center space-x-1.5 shadow-2xs"
          >
            <span>Open Interactive India Heatmap</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* ── 5. QUICK NAVIGATION TO ALL PRIMARY MODULES ── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
              PLATFORM DIRECTORY
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive">
              Explore Economic Pulse Modules
            </h2>
          </div>
          <span className="text-xs font-mono text-muted-grey">10 Dedicated Modules</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickNavModules.map(mod => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.id}
                onClick={() => setCurrentTab(mod.id)}
                className="card-premium p-4 sm:p-5 flex flex-col justify-between hover:border-olive-400 transition-all cursor-pointer group"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-8 h-8 rounded-lg bg-pale-olive flex items-center justify-center text-olive-800 border border-soft-olive group-hover:bg-olive-800 group-hover:text-white transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-mono text-muted-grey bg-warm-white px-2 py-0.5 rounded border border-soft-olive">
                      {mod.count}
                    </span>
                  </div>
                  <h4 className="text-base font-bold font-serif text-deep-olive group-hover:text-olive-800 transition-colors">
                    {mod.title}
                  </h4>
                  <p className="text-xs text-muted-grey mt-1 font-sans leading-relaxed">
                    {mod.desc}
                  </p>
                </div>

                <div className="pt-3 mt-3 border-t border-soft-olive flex items-center justify-between text-xs font-semibold text-olive-700 group-hover:text-deep-olive">
                  <span>Enter Module</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
