import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  RefreshCw,
  AlertCircle,
  AlertTriangle,
  Globe,
  ShieldCheck,
  Database,
  Scale,
  Plus,
  X,
  Info,
  FileSearch,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import EconomyService from '../../services/economyService';
import IndiaStateMap from '../../components/maps/IndiaStateMap';
import HotspotIntelligenceCard from '../../components/regional/HotspotIntelligenceCard';
import DistrictExplorerDrawer from '../../components/regional/DistrictExplorerDrawer';
import StateEconomicProfilePanel from '../../components/regional/StateEconomicProfilePanel';
import ProvenanceMetaBar, { NoDataNotice } from '../../components/common/ProvenanceMetaBar';
import ProvenanceModal from '../../components/common/ProvenanceModal';
import {
  INDIA_STATES_CATALOG,
  INDIA_STATE_BY_ID,
  resolveStateIdFromSelection,
} from '../../data/indiaStatesCatalog';
import useThemeColors from '../../hooks/useThemeColors';

const REGIONAL_DOMAIN_LABELS = {
  growth: 'State GDP & Growth',
  monetary: 'Monetary & Credit',
  inflation: 'Prices & Inflation',
  industrial: 'Industrial Performance',
  employment: 'Employment & Labour',
  fiscal: 'Fiscal & Revenue',
  external: 'External Trade & FDI',
  demographics: 'Demographics & Per-Capita',
};

const COMPARE_LINE_COLORS = [
  '#546237',
  '#4A6B82',
  '#C87D32',
  '#7D8D5C',
  '#8C6D23',
  '#3F4A30',
];

const PERIOD_PRESETS = [
  { id: 'all', label: 'All Available', startYear: '', endYear: '' },
  { id: 'post2014', label: 'Post-2014 (AP/TG)', startYear: '2014', endYear: '' },
  { id: '10y', label: '2015–2025 (10Y)', startYear: '2015', endYear: '2025' },
  { id: '5y', label: '2020–2025 (5Y)', startYear: '2020', endYear: '2025' },
];

const PENDING_DOMESTIC_DATASETS = new Set([
  'RBI_MOSPI_STATE_GSDP_PANEL',
  'AP_DES_GSDP_ABSTRACT',
  'AP_DES_DISTRICT_DOMESTIC_PRODUCT',
  'MOSPI_NAS_GDP',
  'MOSPI_PLFS_LABOUR',
  'MOSPI_CPI_RETAIL',
  'MOSPI_IIP_INDUSTRIAL',
  'MOSPI_ASI_INDUSTRIES',
]);

const NATIONAL_CONTEXT_CODES = [
  'WB_GDP_GROWTH_PCT',
  'WB_GDP_PER_CAPITA_CURRENT_USD',
  'WB_INFLATION_CPI_PCT',
  'WB_GVA_AGRI_PCT_GDP',
  'WB_GVA_INDUSTRY_PCT_GDP',
  'WB_GVA_SERVICES_PCT_GDP',
  'WB_UNEMPLOYMENT_ILO_PCT',
];

const CHOROPLETH_INDICATOR_WHITELIST = [
  'IN_STATE_PC_NSDP_CURRENT_INR',
  'IN_STATE_NSDP_CURRENT_INR',
  'IN_STATE_NSDP_GROWTH_PCT',
  'IN_STATE_PC_NSDP_GROWTH_PCT',
  'IN_STATE_GSDP_CONST_GROWTH_PCT',
  'IN_STATE_PLFS_LFPR_CWS_PCT',
  'IN_STATE_PLFS_WPR_CWS_PCT',
  'IN_STATE_PLFS_UR_CWS_PCT',
  'WB_GDP_GROWTH_PCT',
  'WB_GDP_PER_CAPITA_CURRENT_USD',
  'WB_INFLATION_CPI_PCT',
  'WB_GVA_AGRI_PCT_GDP',
  'WB_GVA_INDUSTRY_PCT_GDP',
  'WB_GVA_SERVICES_PCT_GDP',
  'WB_UNEMPLOYMENT_ILO_PCT',
];

const COMPARISON_INDICATOR_WHITELIST = [
  'IN_STATE_PC_NSDP_CURRENT_INR',
  'IN_STATE_NSDP_CURRENT_INR',
  'IN_STATE_NSDP_GROWTH_PCT',
  'IN_STATE_PC_NSDP_GROWTH_PCT',
  'IN_STATE_GSDP_CONST_GROWTH_PCT',
  'IN_STATE_PLFS_LFPR_CWS_PCT',
  'IN_STATE_PLFS_WPR_CWS_PCT',
  'IN_STATE_PLFS_UR_CWS_PCT',
  'WB_GDP_PER_CAPITA_CURRENT_USD',
  'WB_GDP_CURRENT_USD',
  'WB_GDP_CONSTANT_2015_USD',
  'WB_GDP_GROWTH_PCT',
  'WB_INFLATION_CPI_PCT',
  'WB_GVA_AGRI_PCT_GDP',
  'WB_GVA_INDUSTRY_PCT_GDP',
  'WB_GVA_SERVICES_PCT_GDP',
  'WB_UNEMPLOYMENT_ILO_PCT',
];

const COVERAGE_BADGE_STYLES = {
  INTEGRATED_OFFICIAL_DATA: {
    label: 'Official Data Integrated',
    cls: 'bg-pale-olive text-olive-800 border-soft-olive',
  },
  AWAITING_VALIDATION: {
    label: 'Awaiting Validation (Staged / Quarantined)',
    cls: 'bg-amber-50 text-amber-900 border-amber-300',
  },
  OFFICIAL_EXISTS_AWAITING_INGESTION: {
    label: 'Official Data Exists (Awaiting Ingestion)',
    cls: 'bg-warm-white text-charcoal border-soft-olive',
  },
  GENUINELY_UNAVAILABLE: {
    label: 'Genuinely Unavailable',
    cls: 'bg-warm-white text-muted-grey border-soft-olive',
  },
};

function classifyRegionalRole(metric) {
  const code = (metric?.indicator_code || '').toUpperCase();
  const title = (metric?.indicator_title || metric?.title || '').toLowerCase();
  if (code.includes('PC_NSDP') || code.includes('PER_CAPITA') || title.includes('per capita')) {
    return 'Per-Capita Income';
  }
  if (code.includes('NSDP') || code.includes('GSDP')) return 'State GDP / NSDP';
  if (code.includes('PLFS') || code.includes('UNEMPLOYMENT') || code.includes('LABOR')) {
    return 'Employment & Labour (PLFS)';
  }
  if (code.includes('AGRI') || title.includes('agriculture')) return 'Agricultural Performance';
  if (code.includes('INDUSTRY') || code.includes('MFG') || title.includes('manufacturing')) {
    return 'Industrial Performance';
  }
  if (code.includes('GVA_')) return 'Sectoral Composition';
  if (code.includes('GDP')) return 'State GDP & Growth';
  return REGIONAL_DOMAIN_LABELS[metric?.domain_category] || 'Macroeconomic Indicator';
}

function formatNumeric(val) {
  if (val === null || val === undefined || val === '') return 'N/A';
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return num.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export default function RegionalAnalysisPage({ selectedState, setSelectedState }) {
  const themeColors = useThemeColors();

  // Base regional + indicator + source registry state
  const [regionalData, setRegionalData] = useState(null);
  const [indicatorsCatalog, setIndicatorsCatalog] = useState([]);
  const [pendingFeeds, setPendingFeeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Selected map entity state (null = full All-India overview; synced with App.jsx when provided)
  const [localStateId, setLocalStateId] = useState(() =>
    selectedState ? resolveStateIdFromSelection(selectedState) : null
  );
  const activeStateId = selectedState ? resolveStateIdFromSelection(selectedState) : localStateId;

  // Interactive Economic Geography Explorer state (Hotspots, State Identity Profile, District Explorer)
  const [allHotspots, setAllHotspots] = useState([]);
  const [selectedHotspot, setSelectedHotspot] = useState(null);
  const [stateProfile, setStateProfile] = useState(null);
  const [stateProfileLoading, setStateProfileLoading] = useState(false);
  const [selectedDistrictName, setSelectedDistrictName] = useState('');
  const [districtProfile, setDistrictProfile] = useState(null);
  const [districtLoading, setDistrictLoading] = useState(false);
  const [districtError, setDistrictError] = useState('');

  const handleSelectState = useCallback(
    (stId) => {
      const normalized = stId || null;
      setLocalStateId(normalized);
      setSelectedHotspot(null);
      setSelectedDistrictName('');
      setDistrictProfile(null);
      setDistrictError('');
      if (setSelectedState) {
        setSelectedState(normalized || '');
      }
    },
    [setSelectedState]
  );

  const handleResetView = useCallback(() => {
    setLocalStateId(null);
    setSelectedHotspot(null);
    setSelectedDistrictName('');
    setDistrictProfile(null);
    setDistrictError('');
    if (setSelectedState) {
      setSelectedState('');
    }
  }, [setSelectedState]);

  const handleSelectHotspot = useCallback(
    (hotspot) => {
      if (!hotspot) {
        setSelectedHotspot(null);
        return;
      }
      setSelectedHotspot(hotspot);
      if (hotspot.region_code) {
        const targetId = resolveStateIdFromSelection(hotspot.region_code);
        if (targetId && targetId !== activeStateId) {
          setLocalStateId(targetId);
          setSelectedDistrictName('');
          setDistrictProfile(null);
          setDistrictError('');
          if (setSelectedState) {
            setSelectedState(targetId);
          }
        }
      }
    },
    [activeStateId, setSelectedState]
  );

  const handleSelectDistrict = useCallback((districtName) => {
    setSelectedDistrictName(districtName || '');
    if (!districtName) {
      setDistrictProfile(null);
      setDistrictError('');
    }
  }, []);

  // Active choropleth indicator selector (automatically prefers integrated state indicators when populated)
  const [activeMetricCode, setActiveMetricCode] = useState('IN_STATE_PC_NSDP_CURRENT_INR');

  // Provenance inspection modal state
  const [provenanceObsId, setProvenanceObsId] = useState(null);

  // Multi-state & benchmark comparison studio state
  const [comparedRegions, setComparedRegions] = useState(['IN-TG', 'IN-AP', 'IN-KA', 'IN-MH', 'IN-TN']);
  const [compareIndicators, setCompareIndicators] = useState(['IN_STATE_PC_NSDP_CURRENT_INR']);
  const [periodPreset, setPeriodPreset] = useState('all');
  const [startYear, setStartYear] = useState('');
  const [endYear, setEndYear] = useState('');
  const [compareResult, setCompareResult] = useState(null);
  const [compareError, setCompareError] = useState('');
  const [compareLoading, setCompareLoading] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [regRes, indRes, srcRes, hotRes] = await Promise.all([
        EconomyService.getRegionalAnalysis(),
        EconomyService.listIndicators({ region_code: 'IND', page_size: 50 }),
        EconomyService.listSources(),
        EconomyService.getRegionalHotspots().catch(() => ({ hotspots: [] })),
      ]);
      setRegionalData(regRes);
      setAllHotspots(hotRes?.hotspots || []);
      const loadedInds = indRes?.items || [];
      setIndicatorsCatalog(loadedInds);
      if ((regRes?.state_observations_available ?? 0) === 0) {
        setActiveMetricCode('WB_GDP_GROWTH_PCT');
        setCompareIndicators(['WB_GDP_PER_CAPITA_CURRENT_USD']);
        setComparedRegions(['IN-MH', 'IN-KA', 'IND']);
      }
      const filteredSources = (srcRes?.datasets || []).filter((ds) =>
        PENDING_DOMESTIC_DATASETS.has(ds.dataset_code)
      );
      setPendingFeeds(filteredSources);
    } catch (err) {
      setError(err.message || 'Unable to load regional coverage analysis.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Lookup map of DB subnational_regions keyed by ISO code (e.g., IN-MH -> summary)
  const regionDataByCode = useMemo(() => {
    const map = {};
    (regionalData?.subnational_regions || []).forEach((reg) => {
      map[reg.region_code] = reg;
    });
    return map;
  }, [regionalData]);

  // Selected geography merged metadata (null when at initial All-India overview)
  const selectedGeo = useMemo(() => {
    if (!activeStateId) return null;
    const base = INDIA_STATE_BY_ID[activeStateId];
    if (!base) return null;
    const dbReg = regionDataByCode[base.regionCode] || null;
    return {
      ...base,
      dbRegistered: Boolean(dbReg),
      lgdCode: dbReg?.lgd_code || null,
      validFrom: dbReg?.valid_from || null,
      observationCount: dbReg?.observation_count ?? 0,
      quarantinedCount: dbReg?.quarantined_count ?? 0,
      missingOfficialCount: dbReg?.missing_official_count ?? 0,
      quarantinedPeriods: dbReg?.quarantined_periods || [],
      domainCoverage: dbReg?.domain_coverage || [],
      coverageClassification:
        dbReg?.coverage_classification || 'OFFICIAL_EXISTS_AWAITING_INGESTION',
      status: dbReg?.status || 'AWAITING_OFFICIAL_DATA',
      latestMetrics: dbReg?.latest_metrics || [],
    };
  }, [activeStateId, regionDataByCode]);

  const activeMetricMeta = useMemo(
    () => indicatorsCatalog.find((i) => i.indicator_code === activeMetricCode) || null,
    [indicatorsCatalog, activeMetricCode]
  );

  // Fetch tailored state economic profile whenever a state is focused
  useEffect(() => {
    if (!selectedGeo?.regionCode) {
      setStateProfile(null);
      setStateProfileLoading(false);
      return;
    }
    let active = true;
    setStateProfileLoading(true);
    EconomyService.getRegionalStateProfile(selectedGeo.regionCode)
      .then((res) => {
        if (active) setStateProfile(res);
      })
      .catch(() => {
        if (active) setStateProfile(null);
      })
      .finally(() => {
        if (active) setStateProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedGeo?.regionCode]);

  // Fetch honest district economic profile whenever a district polygon is selected
  useEffect(() => {
    if (!selectedGeo?.regionCode || !selectedDistrictName) {
      setDistrictProfile(null);
      setDistrictLoading(false);
      setDistrictError('');
      return;
    }
    let active = true;
    setDistrictLoading(true);
    setDistrictError('');
    EconomyService.getRegionalDistrictProfile(selectedGeo.regionCode, selectedDistrictName)
      .then((res) => {
        if (active) setDistrictProfile(res);
      })
      .catch((err) => {
        if (active) {
          setDistrictProfile(null);
          setDistrictError(err.message || 'Unable to inspect district coverage.');
        }
      })
      .finally(() => {
        if (active) setDistrictLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedGeo?.regionCode, selectedDistrictName]);

  // Verified All-India national context items (explicitly labeled as National Benchmark, never State data)
  const nationalContextItems = useMemo(() => {
    const byCode = Object.fromEntries(indicatorsCatalog.map((i) => [i.indicator_code, i]));
    return NATIONAL_CONTEXT_CODES.map((code) => byCode[code]).filter(
      (item) => item && item.data_available
    );
  }, [indicatorsCatalog]);

  // Run multi-region & compatibility-guarded comparison whenever controls change
  useEffect(() => {
    if (!comparedRegions.length || !compareIndicators.length) {
      setCompareResult(null);
      setCompareError('');
      return;
    }

    let active = true;
    setCompareLoading(true);
    setCompareError('');

    const params = {
      indicator_codes: compareIndicators,
      region_codes: comparedRegions,
    };
    if (startYear && /^\d{4}$/.test(startYear)) {
      params.start_date = `${startYear}-01-01`;
    }
    if (endYear && /^\d{4}$/.test(endYear)) {
      params.end_date = `${endYear}-12-31`;
    }

    EconomyService.compareIndicators(params)
      .then((res) => {
        if (active) setCompareResult(res);
      })
      .catch((err) => {
        if (active) {
          setCompareResult(null);
          setCompareError(
            err.message || 'Selected series cannot be compared cleanly due to incompatible methodologies.'
          );
        }
      })
      .finally(() => {
        if (active) setCompareLoading(false);
      });

    return () => {
      active = false;
    };
  }, [comparedRegions, compareIndicators, startYear, endYear]);

  const toggleComparedRegion = (regionCode) => {
    setComparedRegions((prev) => {
      if (prev.includes(regionCode)) {
        return prev.length > 1 ? prev.filter((c) => c !== regionCode) : prev;
      }
      if (prev.length >= 6) return prev;
      return [...prev, regionCode];
    });
  };

  const toggleCompareIndicator = (code) => {
    setCompareIndicators((prev) => {
      if (prev.includes(code)) {
        return prev.length > 1 ? prev.filter((c) => c !== code) : prev;
      }
      if (prev.length >= 2) {
        return [prev[1], code];
      }
      return [...prev, code];
    });
  };

  const applyPeriodPreset = (preset) => {
    setPeriodPreset(preset.id);
    setStartYear(preset.startYear);
    setEndYear(preset.endYear);
  };

  // Transform compatible API segments into Recharts period-aligned dataset
  const { chartData, seriesKeys } = useMemo(() => {
    const segments = compareResult?.segments || [];
    if (!segments.length) return { chartData: [], seriesKeys: [] };

    const rowsByPeriod = {};
    const keys = [];

    segments.forEach((seg, idx) => {
      const seriesKey = `${seg.region_code} · ${seg.indicator_code}`;
      keys.push({
        key: seriesKey,
        label: `${seg.region_name} — ${seg.indicator_title}`,
        unit: seg.canonical_unit_symbol,
        color: COMPARE_LINE_COLORS[idx % COMPARE_LINE_COLORS.length],
        segment: seg,
      });

      (seg.observations || []).forEach((pt) => {
        if (pt.is_missing) return;
        const val = pt.normalized_value ?? pt.original_value;
        if (val === null || val === undefined) return;
        const periodKey = pt.reference_period_label;
        if (!rowsByPeriod[periodKey]) {
          rowsByPeriod[periodKey] = {
            period: periodKey,
            sortDate: pt.period_start_date,
          };
        }
        rowsByPeriod[periodKey][seriesKey] = Number(val);
      });
    });

    const sortedRows = Object.values(rowsByPeriod).sort((a, b) =>
      String(a.sortDate).localeCompare(String(b.sortDate))
    );
    return { chartData: sortedRows, seriesKeys: keys };
  }, [compareResult]);

  // Identify compared regions that currently lack observations
  const comparedRegionsWithNoData = useMemo(() => {
    const present = new Set((compareResult?.segments || []).map((s) => s.region_code));
    return comparedRegions.filter((rc) => !present.has(rc));
  }, [comparedRegions, compareResult]);

  const dbSubnationalCount = regionalData?.subnational_regions?.length ?? 0;

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* ── Editorial Page Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <MapPin className="w-3.5 h-3.5" />
            <span>REGIONAL &amp; SUB-NATIONAL ECONOMIC ANALYSIS</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Interactive India Economic Atlas &amp; Verified Benchmarks
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans">
            Official Survey of India state and union territory boundaries connected strictly to verified PostgreSQL observations—never fabricated figures or arbitrary rankings.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          {regionalData && (
            <span
              className={`px-3 py-1.5 rounded-xl text-[11px] font-mono font-bold border ${
                regionalData.status === 'AVAILABLE'
                  ? 'bg-pale-olive text-olive-800 border-soft-olive'
                  : 'bg-warm-white text-charcoal border-soft-olive'
              }`}
            >
              State Data: {regionalData.status}
            </span>
          )}
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-soft-olive bg-card hover:bg-pale-olive text-xs font-mono font-semibold text-charcoal transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ── Indicator Context Switcher Bar ── */}
      {indicatorsCatalog.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800">
            SELECT VERIFIED MACRO INDICATOR (CHOROPLETH TARGET WHEN STATE SERIES ARE AVAILABLE)
          </div>
          <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-1">
            {indicatorsCatalog
              .filter((ind) => CHOROPLETH_INDICATOR_WHITELIST.includes(ind.indicator_code))
              .map((ind) => (
                <button
                  key={ind.indicator_code}
                  type="button"
                  onClick={() => setActiveMetricCode(ind.indicator_code)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-mono font-semibold transition whitespace-nowrap ${
                    activeMetricCode === ind.indicator_code
                      ? 'bg-olive-800 text-white shadow-2xs'
                      : 'bg-card border border-soft-olive text-muted-grey hover:bg-pale-olive hover:text-charcoal'
                  }`}
                >
                  {ind.short_label || ind.title}
                </button>
              ))}
          </div>
        </div>
      )}

      {loading && !regionalData ? (
        <div className="p-8 rounded-2xl border border-soft-olive bg-card text-center text-xs font-mono text-muted-grey flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
          <span>Querying official regional observations in PostgreSQL...</span>
        </div>
      ) : error ? (
        <div className="p-4 rounded-2xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : (
        <div className="space-y-6">
          {/* ── Main Two-Column Atlas Layout: LEFT Map / RIGHT Selected State Panel ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN: Interactive State-Level India Map + Coverage Summary */}
            <div className="lg:col-span-6 space-y-4">
              <IndiaStateMap
                selectedStateId={activeStateId}
                onSelectState={handleSelectState}
                onResetView={handleResetView}
                regionDataByCode={regionDataByCode}
                activeMetricCode={activeMetricCode}
                activeMetricLabel={activeMetricMeta?.short_label || activeMetricMeta?.title}
                comparedRegionCodes={comparedRegions}
                allHotspots={allHotspots}
                selectedHotspotId={selectedHotspot?.hotspot_id || null}
                onSelectHotspot={handleSelectHotspot}
                selectedDistrictName={selectedDistrictName}
                onSelectDistrict={handleSelectDistrict}
              />

              {/* Honest Registry Coverage Summary Card */}
              <div className="bg-card rounded-2xl border border-soft-olive p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-soft-olive">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-olive-800 font-bold">
                    SUB-NATIONAL OFFICIAL COVERAGE SUMMARY
                  </span>
                  <Database className="w-3.5 h-3.5 text-olive-700" />
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-xs font-mono">
                  <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                    <div className="text-[10px] text-muted-grey">SURVEY ATLAS</div>
                    <div className="font-bold text-charcoal mt-0.5 text-base">36 / 37</div>
                    <div className="text-[10px] text-muted-grey">28 States · 8 UTs</div>
                  </div>
                  <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                    <div className="text-[10px] text-muted-grey">DB REGISTERED</div>
                    <div className="font-bold text-charcoal mt-0.5 text-base">{dbSubnationalCount}</div>
                    <div className="text-[10px] text-muted-grey">States &amp; UTs</div>
                  </div>
                  <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive">
                    <div className="text-[10px] text-muted-grey">VERIFIED OBS</div>
                    <div className="font-bold text-charcoal mt-0.5 text-base">
                      {regionalData?.state_observations_available ?? 0}
                    </div>
                    <div className="text-[10px] text-muted-grey">Official rows</div>
                  </div>
                </div>

                {regionalData?.limitations?.length > 0 && (
                  <div className="text-[11px] font-sans text-muted-grey space-y-1 pt-1">
                    {regionalData.limitations.slice(0, 2).map((lim, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <Info className="w-3.5 h-3.5 text-olive-700 shrink-0 mt-0.5" />
                        <span>{lim}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Selected State Information Panel / All-India Overview */}
            <div className="lg:col-span-6 space-y-5">
              {selectedGeo ? (
                <div key={selectedGeo.id} className="ep-state-panel-enter space-y-4">
                  <HotspotIntelligenceCard
                    hotspot={selectedHotspot}
                    onClose={() => setSelectedHotspot(null)}
                  />
                  <DistrictExplorerDrawer
                    districtProfile={districtProfile}
                    loading={districtLoading}
                    error={districtError}
                    onSelectHotspot={handleSelectHotspot}
                    onClose={() => {
                      setSelectedDistrictName('');
                      setDistrictProfile(null);
                      setDistrictError('');
                    }}
                  />
                  <StateEconomicProfilePanel
                    selectedGeo={selectedGeo}
                    stateProfile={stateProfile}
                    profileLoading={stateProfileLoading}
                    comparedRegions={comparedRegions}
                    onToggleCompareRegion={toggleComparedRegion}
                    onSelectHotspot={handleSelectHotspot}
                    onInspectProvenance={(obsId) => setProvenanceObsId(obsId)}
                  />
                </div>
              ) : (
                <div
                  key="india-overview"
                  className="ep-state-panel-enter bg-card rounded-3xl border border-soft-olive p-5 sm:p-6 shadow-xs space-y-5"
                >
                  <div className="pb-4 border-b border-soft-olive space-y-1.5">
                    <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>ALL-INDIA REGIONAL OVERVIEW</span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive">
                      Select a State or Union Territory
                    </h2>
                    <p className="text-xs text-muted-grey font-sans">
                      Click any boundary on the India map or choose a priority state below to focus the atlas and inspect official data availability, pending institutional feeds, and structural notes.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800">
                      REGISTERED STATES &amp; UNION TERRITORIES (QUICK FOCUS)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto custom-scrollbar pr-1">
                      {[...(regionalData?.subnational_regions || [])]
                        .sort((a, b) => (b.observation_count || 0) - (a.observation_count || 0))
                        .map((reg) => {
                        const catEntry = INDIA_STATES_CATALOG.find((s) => s.regionCode === reg.region_code);
                        const covStyle =
                          COVERAGE_BADGE_STYLES[reg.coverage_classification] ||
                          COVERAGE_BADGE_STYLES.OFFICIAL_EXISTS_AWAITING_INGESTION;
                        return (
                          <button
                            key={reg.region_code}
                            type="button"
                            onClick={() => catEntry && handleSelectState(catEntry.id)}
                            className="text-left p-3.5 rounded-2xl border border-soft-olive bg-warm-white hover:bg-pale-olive transition space-y-1"
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                              <span className="font-bold text-olive-800">{reg.region_code}</span>
                              <span className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold ${covStyle.cls}`}>
                                {covStyle.label}
                              </span>
                            </div>
                            <div className="text-sm font-bold font-serif text-deep-olive">
                              {reg.region_name}
                            </div>
                            <div className="text-[10px] font-mono text-muted-grey">
                              LGD {reg.lgd_code || 'N/A'} • {reg.observation_count} verified obs
                              {reg.quarantined_count > 0 ? ` • ${reg.quarantined_count} staged` : ''}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {nationalContextItems.length > 0 && (
                    <div className="pt-3 border-t border-soft-olive space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
                          ALL-INDIA NATIONAL BENCHMARK (IND) — VERIFIED BASELINE
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-olive-700 font-semibold">
                          <ShieldCheck className="w-3 h-3" /> Official Verified
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {nationalContextItems.map((item) => (
                          <div
                            key={item.indicator_code}
                            className="p-3 rounded-xl bg-pale-olive/40 border border-soft-olive text-xs font-mono space-y-1"
                          >
                            <div className="text-[10px] text-muted-grey truncate" title={item.title}>
                              {item.short_label || item.title}
                            </div>
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-sm font-bold text-deep-olive">
                                {formatNumeric(item.latest_normalized_value)}{' '}
                                <span className="text-[10px] font-normal text-muted-grey">
                                  {item.canonical_unit_symbol}
                                </span>
                              </span>
                              <span className="text-[10px] text-muted-grey">
                                {item.latest_period_label}
                              </span>
                            </div>
                            <div className="text-[9px] text-muted-grey truncate">
                              {item.institution_code} • {item.latest_vintage_tag}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ── BELOW: Regional & Historical Comparison Studio (Compatibility-Guarded) ── */}
          <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-soft-olive">
              <div>
                <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
                  <Scale className="w-3.5 h-3.5" />
                  <span>MULTI-REGION &amp; HISTORICAL COMPARISON STUDIO</span>
                </div>
                <h2 className="text-xl font-bold font-serif text-deep-olive mt-0.5">
                  Compatible State &amp; National Benchmark Comparison
                </h2>
                <p className="text-xs text-muted-grey font-sans mt-0.5">
                  Enforces frequency, base-year, and price-basis compatibility via PostgreSQL validation; incompatible pairings are rejected without composite state rankings.
                </p>
              </div>
            </div>

            {/* Comparison Controls */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Region Multi-Selection */}
              <div className="lg:col-span-5 space-y-2">
                <label className="block text-[11px] font-mono font-bold uppercase text-olive-800">
                  1. Geographies Selected (Up to 6 — Click Map or Add Below)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {comparedRegions.map((rc) => {
                    const stateEntry = INDIA_STATES_CATALOG.find((s) => s.regionCode === rc);
                    const label = stateEntry ? `${stateEntry.name} (${rc})` : rc;
                    return (
                      <button
                        key={rc}
                        type="button"
                        onClick={() => toggleComparedRegion(rc)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pale-olive border border-soft-olive text-xs font-mono text-deep-olive hover:bg-light-olive transition"
                      >
                        <span>{label}</span>
                        {comparedRegions.length > 1 && <X className="w-3 h-3" />}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) toggleComparedRegion(e.target.value);
                    }}
                    className="text-xs font-mono bg-warm-white border border-soft-olive rounded-xl px-2.5 py-1.5 text-charcoal outline-none"
                    aria-label="Add state or benchmark to comparison"
                  >
                    <option value="">+ Add state / benchmark...</option>
                    <optgroup label="Verified Country Benchmarks">
                      <option value="IND">India (IND)</option>
                      <option value="WLD">World (WLD)</option>
                      <option value="USA">United States (USA)</option>
                    </optgroup>
                    <optgroup label="Indian States & Union Territories">
                      {INDIA_STATES_CATALOG.map((s) => (
                        <option key={s.regionCode} value={s.regionCode}>
                          {s.name} ({s.regionCode})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
              </div>

              {/* Indicator Selection */}
              <div className="lg:col-span-4 space-y-2">
                <label className="block text-[11px] font-mono font-bold uppercase text-olive-800">
                  2. Indicators (Select 1 or 2 Compatible Series)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {indicatorsCatalog
                    .filter((ind) => COMPARISON_INDICATOR_WHITELIST.includes(ind.indicator_code))
                    .map((ind) => {
                      const active = compareIndicators.includes(ind.indicator_code);
                      return (
                        <button
                          key={ind.indicator_code}
                          type="button"
                          onClick={() => toggleCompareIndicator(ind.indicator_code)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition ${
                            active
                              ? 'bg-olive-800 text-white border-olive-800'
                              : 'bg-warm-white text-muted-grey border-soft-olive hover:bg-pale-olive hover:text-charcoal'
                          }`}
                        >
                          {ind.short_label || ind.indicator_code}
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Reference Period Selection */}
              <div className="lg:col-span-3 space-y-2">
                <label className="block text-[11px] font-mono font-bold uppercase text-olive-800">
                  3. Reference Period Window
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PERIOD_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPeriodPreset(p)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-mono border transition ${
                        periodPreset === p.id
                          ? 'bg-olive-800 text-white border-olive-800'
                          : 'bg-warm-white text-muted-grey border-soft-olive hover:bg-pale-olive'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-xs font-mono pt-1">
                  <Calendar className="w-3.5 h-3.5 text-olive-700 shrink-0" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="Start Yr"
                    value={startYear}
                    onChange={(e) => {
                      setPeriodPreset('custom');
                      setStartYear(e.target.value.replace(/\D/g, ''));
                    }}
                    className="w-20 px-2 py-1 rounded-lg border border-soft-olive bg-warm-white text-charcoal text-xs outline-none"
                    aria-label="Comparison start year"
                  />
                  <span className="text-muted-grey">to</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="End Yr"
                    value={endYear}
                    onChange={(e) => {
                      setPeriodPreset('custom');
                      setEndYear(e.target.value.replace(/\D/g, ''));
                    }}
                    className="w-20 px-2 py-1 rounded-lg border border-soft-olive bg-warm-white text-charcoal text-xs outline-none"
                    aria-label="Comparison end year"
                  />
                </div>
              </div>
            </div>

            {/* Comparison Output / Compatibility Notice */}
            {compareLoading ? (
              <div className="p-6 rounded-2xl border border-soft-olive bg-warm-white text-xs font-mono text-muted-grey flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
                <span>Validating frequency, base-year, and methodology compatibility...</span>
              </div>
            ) : compareError ? (
              <div className="p-4 rounded-2xl border border-amber-300 bg-amber-50/70 text-xs text-amber-950 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold font-mono uppercase text-[11px]">
                    Incompatible Comparison Rejected
                  </div>
                  <p className="font-sans">{compareError}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {comparedRegionsWithNoData.length > 0 && (
                  <NoDataNotice
                    message={`Awaiting verified official observations for: ${comparedRegionsWithNoData.join(', ')}.`}
                    detail={
                      chartData.length > 0
                        ? 'Chart below displays only verified compatible geographies present in PostgreSQL; missing states are never padded with synthetic numbers or ranked.'
                        : 'Select All-India (IND) or global benchmarks (WLD, USA) alongside states to inspect verified historical comparison series while state DES / MoSPI feeds await ingestion.'
                    }
                  />
                )}

                {chartData.length > 0 && (
                  <>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-muted-grey bg-pale-olive/50 px-3.5 py-2 rounded-xl border border-soft-olive">
                      <span>
                        <strong className="text-charcoal">Compatibility:</strong>{' '}
                        {compareResult?.compatible ? 'Verified Compatible' : 'Checked'}
                      </span>
                      {compareResult?.shared_frequency && (
                        <span>
                          <strong className="text-charcoal">Frequency:</strong>{' '}
                          {compareResult.shared_frequency}
                        </span>
                      )}
                      <span>
                        <strong className="text-charcoal">Base Year:</strong>{' '}
                        {compareResult?.shared_base_year || 'Current / Rate'}
                      </span>
                    </div>

                    <div className="w-full h-[290px] bg-warm-white rounded-2xl border border-soft-olive p-3">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <LineChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                          <XAxis
                            dataKey="period"
                            tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                          />
                          <YAxis
                            width={68}
                            tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                            tickFormatter={(v) => Number(v).toLocaleString()}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: themeColors.cardBg,
                              borderColor: themeColors.cardBorder,
                              color: themeColors.cardText,
                              fontSize: '11px',
                              fontFamily: 'JetBrains Mono',
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono' }} />
                          {seriesKeys.map((s) => (
                            <Line
                              key={s.key}
                              type="monotone"
                              dataKey={s.key}
                              name={`${s.segment.region_code} · ${s.segment.indicator_title} (${s.unit})`}
                              stroke={s.color}
                              strokeWidth={2.3}
                              dot={{ r: 3 }}
                              connectNulls={false}
                            />
                          ))}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Provenance Strip for Each Compared Segment */}
                    <div className="space-y-2">
                      {seriesKeys.map(({ key, segment }) => {
                        const latestPt = segment.observations?.[segment.observations.length - 1];
                        return (
                          <ProvenanceMetaBar
                            key={key}
                            indicatorName={`${segment.indicator_title} (${segment.methodology_code})`}
                            unit={segment.canonical_unit_symbol}
                            geography={`${segment.region_name} (${segment.region_code})`}
                            period={`${segment.coverage_start || ''} to ${segment.coverage_end || ''}`}
                            source={segment.institution_name}
                            vintage={latestPt?.vintage_tag}
                            baseYear={segment.base_year}
                            observationId={latestPt?.observation_id}
                            onInspectProvenance={(obsId) => setProvenanceObsId(obsId)}
                          />
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          {/* ── Verified National & Global Benchmarks Reference Section ── */}
          {regionalData?.country_benchmarks?.length > 0 && (
            <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-soft-olive">
                <div>
                  <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
                    CROSS-COUNTRY BENCHMARKS
                  </div>
                  <h2 className="text-xl font-bold font-serif text-deep-olive">
                    Verified National &amp; Global Reference Series
                  </h2>
                </div>
                <Globe className="w-4 h-4 text-olive-700" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {regionalData.country_benchmarks.map((reg) => (
                  <div
                    key={reg.region_code}
                    className="p-4 rounded-2xl border border-soft-olive bg-warm-white space-y-2"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="font-bold text-olive-800 uppercase">{reg.region_code}</span>
                      <span className="inline-flex items-center gap-1 text-olive-700 font-semibold">
                        <ShieldCheck className="w-3 h-3" /> {reg.observation_count} Obs
                      </span>
                    </div>
                    <div className="text-base font-bold font-serif text-charcoal">{reg.region_name}</div>
                    {reg.observation_count === 0 ? (
                      <div className="text-xs text-muted-grey">
                        Official data is not currently available for this region.
                      </div>
                    ) : (
                      <div className="space-y-1 pt-1">
                        {reg.latest_metrics.slice(0, 6).map((m) => (
                          <div
                            key={m.indicator_code}
                            className="text-[11px] font-mono text-charcoal flex justify-between gap-2"
                          >
                            <span className="truncate">{m.short_label || m.indicator_title}</span>
                            <span className="font-bold shrink-0">
                              {formatNumeric(m.value)} {m.unit_symbol || ''} ({m.period})
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ── Observation Provenance Modal ── */}
      {provenanceObsId && (
        <ProvenanceModal
          observationId={provenanceObsId}
          onClose={() => setProvenanceObsId(null)}
        />
      )}
    </div>
  );
}
