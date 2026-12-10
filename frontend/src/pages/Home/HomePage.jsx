import React, { useEffect, useState } from 'react';
import {
  Activity, Globe, ArrowRight, ShieldCheck,
  ChevronRight, Landmark, GitBranch, Share2, Sliders, MapPin,
  Cpu, BookOpen, Info, Database, AlertCircle, RefreshCw
} from 'lucide-react';
import EconomyService from '../../services/economyService';
import { MarketsService } from '../../services/marketsService';
import IndicatorCard from '../../components/cards/IndicatorCard';
import MarketCard from '../../components/cards/MarketCard';
import { NoDataNotice } from '../../components/common/ProvenanceMetaBar';

const COUNTRY_CODES = new Set(['IND', 'USA', 'WLD', 'CHN', 'GBR']);

function formatMetricValue(val, unitCode) {
  if (val === null || val === undefined) return 'Official data awaiting onboarding';
  const num = Number(val);
  if (!Number.isFinite(num)) return String(val);
  if (unitCode === 'USD_BN_CURR' || unitCode === 'USD_BN_CONST_2015' || unitCode === 'USD_BN_FLOW_CURR') {
    if (Math.abs(num) >= 1000) return `$${(num / 1000).toFixed(2)}T`;
    return `$${num.toFixed(1)}B`;
  }
  if (unitCode === 'USD_PCAP_CURR' || unitCode === 'USD_PCAP_CONST_2015') {
    return `$${Math.round(num).toLocaleString()}`;
  }
  if (unitCode === 'INR_CRORE') {
    return `₹${Math.round(num).toLocaleString('en-IN')} Cr`;
  }
  if (unitCode === 'INR_PCAP') {
    return `₹${Math.round(num).toLocaleString('en-IN')}`;
  }
  if (unitCode === 'INR_PER_USD') {
    return `₹${num.toFixed(2)}/$`;
  }
  if (unitCode === 'INDEX_2010_100' || unitCode === 'INDEX_2012_100' || unitCode === 'INDEX_2024_100') {
    return num.toFixed(1);
  }
  if (unitCode === 'PCT_YOY' || unitCode === 'PCT') return `${num.toFixed(2)}%`;
  if (unitCode === 'PERSONS') {
    if (num >= 1e9) return `${(num / 1e9).toFixed(3)}B`;
    if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`;
    return num.toLocaleString();
  }
  return num.toLocaleString();
}

function mapIndicatorToCard(ind, regionCode, scopeLabel) {
  const val = ind.latest_normalized_value ?? ind.latest_original_value;
  const unitCode = ind.latest_normalized_unit_code || ind.canonical_unit_code;
  const yoy = ind.latest_yoy_delta !== null && ind.latest_yoy_delta !== undefined
    ? Number(ind.latest_yoy_delta)
    : null;
  const availStatus = ind.availability_status || (ind.data_available ? 'AVAILABLE' : 'AWAITING_OFFICIAL_DATA');

  let unavailableText = 'Official data awaiting onboarding';
  if (availStatus === 'QUARANTINED') {
    unavailableText = 'Quarantined awaiting validation';
  } else if (availStatus === 'SOURCE_NOT_ONBOARDED') {
    unavailableText = 'Source awaiting onboarding';
  }

  return {
    id: `${regionCode}-${ind.indicator_code}`,
    code: ind.indicator_code,
    regionCode,
    name: ind.title,
    category: ind.domain_category,
    scopeBadge: `${scopeLabel} • ${regionCode}`,
    frequency: ind.frequency_name,
    unitSymbol: ind.canonical_unit_symbol,
    shortExplanation: ind.data_available ? ind.description : ind.availability_message,
    displayValue: ind.data_available ? formatMetricValue(val, unitCode) : unavailableText,
    change:
      yoy !== null
        ? `${yoy >= 0 ? '+' : ''}${yoy.toFixed(2)}${ind.canonical_unit_symbol.includes('%') ? ' pp' : '%'}`
        : ind.data_available
          ? 'Observed'
          : availStatus === 'QUARANTINED'
            ? 'In DQ Review'
            : 'Awaiting Onboarding',
    previousValue: ind.latest_period_label || 'Official baseline',
    direction: yoy === null ? 'neutral' : yoy > 0 ? 'up' : yoy < 0 ? 'down' : 'neutral',
    source: `${ind.institution_code} • ${ind.dataset_code}`,
    confidenceScore: ind.latest_data_status || availStatus,
    methodologyNote: `${ind.canonical_unit_symbol} • ${
      ind.data_available ? 'Verified canonical observation' : ind.availability_message
    }`,
    baseYear: ind.latest_base_year || 'Current / Unindexed',
    lastPublished: ind.latest_vintage_tag || 'N/A',
    dataAvailable: ind.data_available,
    availabilityStatus: availStatus,
    quarantinedCount: ind.quarantined_count ?? 0,
    sparkline: ind.sparkline || null,
  };
}

export default function HomePage({
  setCurrentTab,
  evidenceMode = false,
  selectedState = '',
  setSelectedState,
  setSelectedIndicator,
}) {
  const [selectedRegion, setSelectedRegion] = useState(() => {
    const clean = String(selectedState || '').trim().toUpperCase();
    return COUNTRY_CODES.has(clean) ? clean : 'IND';
  });
  const [selectedStateRegion, setSelectedStateRegion] = useState(() => {
    const clean = String(selectedState || '').trim().toUpperCase();
    if (clean.startsWith('IN-')) return clean;
    if (/^[A-Z]{2}$/.test(clean) && clean !== 'IN') return `IN-${clean}`;
    return 'IN-TG';
  });
  const [indicatorsState, setIndicatorsState] = useState({ loading: true, error: '', items: [] });
  const [stateIndicatorsState, setStateIndicatorsState] = useState({ loading: true, error: '', items: [] });
  const [regionalData, setRegionalData] = useState({ loading: true, error: '', data: null });
  const [sourcesSummary, setSourcesSummary] = useState(null);
  const [marketTickers, setMarketTickers] = useState([]);
  const [marketsError, setMarketsError] = useState('');

  useEffect(() => {
    let active = true;
    setIndicatorsState((prev) => ({ ...prev, loading: true, error: '' }));
    EconomyService.listIndicators({ region_code: selectedRegion, scope: 'national', page_size: 50 })
      .then((res) => {
        if (!active) return;
        const raw = res.items || [];
        // Keep AVAILABLE verified metrics ahead of onboarding placeholders within each country
        const sorted = [...raw].sort((a, b) => Number(b.data_available) - Number(a.data_available));
        const cards = sorted.map((ind) => mapIndicatorToCard(ind, selectedRegion, 'National'));
        setIndicatorsState({ loading: false, error: '', items: cards });
      })
      .catch((err) => {
        if (!active) return;
        setIndicatorsState({
          loading: false,
          error: err.message || 'Unable to load verified national indicators.',
          items: [],
        });
      });

    return () => {
      active = false;
    };
  }, [selectedRegion]);

  useEffect(() => {
    let active = true;
    setStateIndicatorsState((prev) => ({ ...prev, loading: true, error: '' }));
    EconomyService.listIndicators({ region_code: selectedStateRegion, scope: 'subnational', page_size: 50 })
      .then((res) => {
        if (!active) return;
        const raw = res.items || [];
        const sorted = [...raw].sort((a, b) => Number(b.data_available) - Number(a.data_available));
        const cards = sorted.map((ind) => mapIndicatorToCard(ind, selectedStateRegion, 'State'));
        setStateIndicatorsState({ loading: false, error: '', items: cards });
      })
      .catch((err) => {
        if (!active) return;
        setStateIndicatorsState({
          loading: false,
          error: err.message || 'Unable to load verified state-level indicators.',
          items: [],
        });
      });

    return () => {
      active = false;
    };
  }, [selectedStateRegion]);

  useEffect(() => {
    let active = true;
    setRegionalData((prev) => ({ ...prev, loading: true, error: '' }));
    EconomyService.getRegionalAnalysis()
      .then((res) => {
        if (active) setRegionalData({ loading: false, error: '', data: res });
      })
      .catch((err) => {
        if (active) setRegionalData({ loading: false, error: err.message || 'Regional service unavailable.', data: null });
      });

    EconomyService.listSources()
      .then((res) => {
        if (active) setSourcesSummary(res);
      })
      .catch(() => {});

    MarketsService.getOverview()
      .then((res) => {
        if (!active) return;
        const rows = [];
        if (res?.indices) rows.push(...res.indices.slice(0, 2));
        if (res?.fixed_income) rows.push(...res.fixed_income.slice(0, 1));
        if (res?.commodities_currencies) rows.push(...res.commodities_currencies.slice(0, 3));
        setMarketTickers(rows);
      })
      .catch((err) => {
        if (active) setMarketsError(err.message || 'Markets service unavailable.');
      });

    return () => {
      active = false;
    };
  }, []);

  const handleExploreIndicator = (card) => {
    if (setSelectedIndicator) {
      setSelectedIndicator({ code: card.code, regionCode: card.regionCode });
    }
    setCurrentTab('indicators');
  };

  const quickNavModules = [
    { id: 'indicators', title: 'Economic Indicators', icon: Activity, desc: 'Verified official macroeconomic series with base-year separation and provenance.', count: `${indicatorsState.items.filter(i => i.dataAvailable).length} Active` },
    { id: 'markets', title: 'Financial Markets', icon: Landmark, desc: 'Market benchmarks governed cleanly through /api/v1/markets.', count: 'API Backed' },
    { id: 'relationships', title: 'Relationship Explorer', icon: Share2, desc: '7 macroeconomic transmission channels distinguishing theory from correlation.', count: '7 Channels' },
    { id: 'evidence', title: 'Claim Verification & Sources', icon: ShieldCheck, desc: 'Evaluate economic claims against official observations & inspect 30 dataset registries.', count: `${sourcesSummary?.datasets_count ?? 30} Datasets` },
    { id: 'regional', title: 'Regional Analysis', icon: MapPin, desc: 'Country benchmarks and transparent official state-data availability tracking.', count: regionalData.data?.status === 'AVAILABLE' ? 'Live States' : 'Awaiting States' },
    { id: 'forecasts', title: 'Economic Forecasts', icon: GitBranch, desc: 'Forecast architecture preview (clearly isolated from observed official truth).', count: 'Roadmap' },
    { id: 'scenarios', title: 'Scenario Simulator', icon: Sliders, desc: 'Policy simulation workflows separated cleanly from canonical observations.', count: 'Interactive' },
    { id: 'explainable-ai', title: 'Explainable AI', icon: Cpu, desc: 'SHAP/LIME attribution views tagged strictly non-causal.', count: 'XAI View' },
    { id: 'learn', title: 'Learn & Insights', icon: BookOpen, desc: 'Macroeconomic literacy and methodology notes.', count: 'Literacy' }
  ];

  const availableStateOptions = regionalData.data?.subnational_regions?.length
    ? regionalData.data.subnational_regions
    : [
        { region_code: 'IN-TG', region_name: 'Telangana', observation_count: 39 },
        { region_code: 'IN-AP', region_name: 'Andhra Pradesh', observation_count: 39 },
        { region_code: 'IN-MH', region_name: 'Maharashtra', observation_count: 42 },
        { region_code: 'IN-KA', region_name: 'Karnataka', observation_count: 42 },
        { region_code: 'IN-TN', region_name: 'Tamil Nadu', observation_count: 40 },
      ];

  const availableGeoOptions = regionalData.data?.country_benchmarks?.length
    ? regionalData.data.country_benchmarks
    : [
        { region_code: 'IND', region_name: 'India' },
        { region_code: 'USA', region_name: 'United States' },
        { region_code: 'WLD', region_name: 'World' },
      ];

  return (
    <div className="space-y-8 animate-fadeIn pb-12">
      {/* ── 1. HERO BRANDING & EXECUTIVE PULSE BANNER ── */}
      <section className="bg-card rounded-3xl border border-soft-olive p-6 sm:p-8 shadow-xs relative overflow-hidden">
        <div className="hero-glow absolute top-0 right-0 w-96 h-96 rounded-full -mr-20 -mt-20 pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-olive-600 animate-pulse" />
              <span className="text-xs font-mono font-bold tracking-widest text-olive-800 uppercase">
                OFFICIAL MACROECONOMIC INTELLIGENCE LAYER
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-pale-olive text-olive-700 border border-soft-olive">
                PostgreSQL Verified • World Bank WDI Live
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold font-serif text-deep-olive tracking-tight leading-tight">
              ECONOMIC PULSE
            </h1>

            <p className="text-base sm:text-lg text-charcoal font-serif italic max-w-2xl">
              "Understand the Economy. Question the Claims. Verify Every Number to Its Official Source."
            </p>

            <p className="text-xs sm:text-sm text-muted-grey font-sans leading-relaxed pt-1">
              Connected directly to `/api/v1/economy/*`. Displays verified official observations with explicit
              base-year isolation, SHA-256 provenance, and honest unavailability notices whenever a dataset awaits clearance or ingestion.
            </p>
          </div>

          <div className="bg-card border border-soft-olive p-4 rounded-2xl sm:w-72 shrink-0 space-y-2.5 shadow-2xs">
            <div className="text-[10px] font-mono uppercase font-bold text-olive-800 flex items-center justify-between">
              <span>GEOGRAPHIC BENCHMARK</span>
              <Globe className="w-3.5 h-3.5 text-olive-600" />
            </div>

            <select
              value={selectedRegion}
              onChange={(e) => {
                setSelectedRegion(e.target.value);
                if (setSelectedState) setSelectedState(e.target.value);
              }}
              className="w-full text-xs font-medium text-charcoal bg-card border border-soft-olive rounded-xl px-3 py-2 outline-none focus:border-olive-600 shadow-2xs"
            >
              {availableGeoOptions.map((g) => (
                <option key={g.region_code} value={g.region_code}>
                  {g.region_name} ({g.region_code})
                </option>
              ))}
            </select>

            <div className="text-[11px] font-mono text-muted-grey flex items-center justify-between pt-1">
              <span>Registered Sources:</span>
              <span className="text-olive-800 font-bold">
                {sourcesSummary ? `${sourcesSummary.institutions_count} Inst / ${sourcesSummary.datasets_count} Datasets` : '18 Inst / 30 Datasets'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. OFFICIAL MACROECONOMIC INDICATORS ── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
              NATIONAL &amp; GLOBAL BENCHMARKS ({selectedRegion}) • {indicatorsState.items.filter((i) => i.dataAvailable).length}/{indicatorsState.items.length} VERIFIED LIVE
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive">
              Verified National Macroeconomic Indicators
            </h2>
          </div>
          <button
            onClick={() => setCurrentTab('indicators')}
            className="text-xs font-semibold text-olive-700 hover:text-deep-olive flex items-center space-x-1 group"
          >
            <span>Explore detailed time series</span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        {indicatorsState.loading ? (
          <div className="p-8 rounded-2xl border border-soft-olive bg-card text-center text-xs font-mono text-muted-grey flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
            <span>Loading verified official indicators from PostgreSQL...</span>
          </div>
        ) : indicatorsState.error ? (
          <div className="p-4 rounded-2xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{indicatorsState.error}</span>
          </div>
        ) : indicatorsState.items.length === 0 ? (
          <NoDataNotice />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {indicatorsState.items.map((indicator) => (
              <IndicatorCard
                key={indicator.id}
                indicator={indicator}
                onClick={handleExploreIndicator}
                evidenceMode={evidenceMode}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── 2B. OFFICIAL STATE-LEVEL ECONOMIC INDICATORS (STRICTLY ISOLATED FROM NATIONAL IND) ── */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
              SUB-NATIONAL STATE LAYER ({selectedStateRegion}) • {stateIndicatorsState.items.filter((i) => i.dataAvailable).length}/{stateIndicatorsState.items.length} VERIFIED LIVE
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive">
              Official State &amp; UT Economic Indicators
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedStateRegion}
              onChange={(e) => {
                setSelectedStateRegion(e.target.value);
                if (setSelectedState) {
                  setSelectedState(e.target.value.replace('IN-', '').toLowerCase());
                }
              }}
              aria-label="Select Indian State or Union Territory"
              className="text-xs font-mono text-charcoal bg-card border border-soft-olive rounded-xl px-3 py-1.5 outline-none focus:border-olive-600"
            >
              {availableStateOptions.map((st) => (
                <option key={st.region_code} value={st.region_code}>
                  {st.region_name} ({st.region_code})
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                if (setSelectedState) {
                  setSelectedState(selectedStateRegion.replace('IN-', '').toLowerCase());
                }
                setCurrentTab('regional');
              }}
              className="text-xs font-semibold text-olive-700 hover:text-deep-olive flex items-center space-x-1 group"
            >
              <span>Open on India Atlas</span>
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>

        {stateIndicatorsState.loading ? (
          <div className="p-8 rounded-2xl border border-soft-olive bg-card text-center text-xs font-mono text-muted-grey flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
            <span>Loading verified state-level indicators from PostgreSQL...</span>
          </div>
        ) : stateIndicatorsState.error ? (
          <div className="p-4 rounded-2xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{stateIndicatorsState.error}</span>
          </div>
        ) : stateIndicatorsState.items.length === 0 ? (
          <NoDataNotice message={`No sub-national indicators registered for ${selectedStateRegion}.`} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {stateIndicatorsState.items.map((indicator) => (
              <IndicatorCard
                key={indicator.id}
                indicator={indicator}
                onClick={handleExploreIndicator}
                evidenceMode={evidenceMode}
              />
            ))}
          </div>
        )}
      </section>

      {/* ── 3. REGIONAL AVAILABILITY & GOVERNANCE SUMMARY ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-card rounded-2xl border border-soft-olive p-5 sm:p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-soft-olive">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-olive-700 font-bold">
                SUB-NATIONAL DATA GOVERNANCE
              </span>
              <h3 className="text-lg font-bold font-serif text-deep-olive">
                Regional & State Coverage Status
              </h3>
            </div>
            <MapPin className="w-4 h-4 text-olive-600" />
          </div>

          {regionalData.loading ? (
            <div className="text-xs font-mono text-muted-grey">Checking official regional availability...</div>
          ) : regionalData.data ? (
            <div className="space-y-3">
              <NoDataNotice
                message={regionalData.data.message}
                detail={`State observations currently in core PostgreSQL: ${regionalData.data.state_observations_available}. Registered country benchmarks: ${(regionalData.data.country_benchmarks || []).filter(c => c.observation_count > 0).map(c => `${c.region_name} (${c.observation_count})`).join(', ') || 'None'}.`}
              />
              <button
                onClick={() => setCurrentTab('regional')}
                className="px-4 py-2 rounded-xl bg-sidebar-olive text-white text-xs font-semibold hover:bg-olive-800 transition inline-flex items-center gap-1.5"
              >
                <span>Inspect Regional Availability Matrix</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <NoDataNotice />
          )}
        </div>

        <div className="lg:col-span-5 bg-card rounded-2xl border border-soft-olive p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-soft-olive">
              <span className="text-[10px] font-mono uppercase tracking-wider text-olive-700 font-bold">
                EVIDENCE & FACT-CHECK ENGINE
              </span>
              <Database className="w-4 h-4 text-olive-600" />
            </div>
            <p className="text-xs text-muted-grey leading-relaxed">
              Every claim and dashboard value resolves to versioned `core.economic_observations` rows,
              SHA-256 archived source files, and explicit Data Quality review states.
            </p>
          </div>
          <button
            onClick={() => setCurrentTab('evidence')}
            className="w-full py-2.5 rounded-xl bg-sidebar-olive text-white text-xs font-semibold hover:bg-olive-800 transition flex items-center justify-center space-x-1.5"
          >
            <span>Open Claim Verification & Sources</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* ── 4. FINANCIAL MARKETS PREVIEW (FROM /api/v1/markets/overview) ── */}
      {!marketsError && marketTickers.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
                CAPITAL MARKETS API (/api/v1/markets)
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive">
                Market Telemetry Snapshot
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
            {marketTickers.map((item) => (
              <MarketCard
                key={item.id}
                item={item}
                onClick={() => setCurrentTab('markets')}
                evidenceMode={evidenceMode}
              />
            ))}
          </div>
        </section>
      )}

      {/* ── 5. PLATFORM DIRECTORY ── */}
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
          <span className="text-xs font-mono text-muted-grey">{quickNavModules.length} Modules</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickNavModules.map((mod) => {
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
                    <span className="chip-category text-[10px] font-mono text-muted-grey bg-pale-olive px-2 py-0.5 rounded border border-soft-olive">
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
