import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Lock,
  Network,
  RefreshCw,
} from 'lucide-react';
import EconomyService from '../../services/economyService';
import RelationshipExplorerBar from '../../components/relationships/RelationshipExplorerBar';
import TransmissionChartsPanel from '../../components/relationships/TransmissionChartsPanel';
import StatisticalDiagnosticsPanel from '../../components/relationships/StatisticalDiagnosticsPanel';
import TransmissionTheoryPanel from '../../components/relationships/TransmissionTheoryPanel';
import HistoricalEventsAndProvenancePanel from '../../components/relationships/HistoricalEventsAndProvenancePanel';

const DEFAULT_REGION_OPTIONS = [
  { code: 'IND', name: 'India' },
  { code: 'WLD', name: 'World' },
  { code: 'USA', name: 'United States' },
  { code: 'CHN', name: 'China' },
  { code: 'GBR', name: 'United Kingdom' },
];

export default function RelationshipsPage({ evidenceMode = false }) {
  // Catalog & region options
  const [regionOptions, setRegionOptions] = useState(DEFAULT_REGION_OPTIONS);
  const [indicators, setIndicators] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState('');

  // Draft query state
  const [activeTemplateCode, setActiveTemplateCode] = useState('cpi_vs_policy_rate');
  const [regionCode, setRegionCode] = useState('IND');
  const [indicatorA, setIndicatorA] = useState('FRED_IN_CPI_YOY_M');
  const [indicatorB, setIndicatorB] = useState('FRED_IN_CALL_RATE_M');
  const [transformA, setTransformA] = useState('level');
  const [transformB, setTransformB] = useState('level');
  const [freqFilter, setFreqFilter] = useState('ALL');
  const [startYear, setStartYear] = useState('');
  const [endYear, setEndYear] = useState('');
  const [lagPeriods, setLagPeriods] = useState(1);

  // Committed analysis & UI status
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analysisError, setAnalysisError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  const abortControllerRef = useRef(null);
  const requestSeqRef = useRef(0);

  // Legacy channel audit registry (collapsed by default)
  const [showChannelRegistry, setShowChannelRegistry] = useState(false);
  const [channelRegistry, setChannelRegistry] = useState([]);

  // Load countries + all Indian States/UTs for geography selector
  useEffect(() => {
    let active = true;
    EconomyService.getRegionalAnalysis()
      .then((res) => {
        if (!active || !res) return;
        const states = (res.subnational_regions || []).map((s) => ({
          code: s.region_code,
          name: `${s.region_name} (State/UT)`,
        }));
        setRegionOptions([...DEFAULT_REGION_OPTIONS, ...states]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load indicator catalog + predefined templates scoped to selected geography
  useEffect(() => {
    let active = true;
    setLoadingCatalog(true);
    setCatalogError('');
    EconomyService.getTransmissionCatalog({ region_code: regionCode })
      .then((res) => {
        if (!active || !res) return;
        setIndicators(res.indicators || []);
        setTemplates(res.templates || []);
      })
      .catch((err) => {
        if (active) setCatalogError(err.message || 'Unable to load transmission indicator catalog.');
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });

    EconomyService.getTransmission({ region_code: regionCode })
      .then((res) => {
        if (active && res) setChannelRegistry(res.channels || []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [regionCode]);

  const executeAnalysis = useCallback(
    async ({
      indA,
      indB,
      region,
      tA,
      tB,
      sYr,
      eYr,
      lag,
      tmplCode,
    }) => {
      if (!indA || !indB) {
        setValidationError('Select both Indicator A and Indicator B before running transmission analysis.');
        setAnalysis(null);
        return;
      }
      if (indA === indB) {
        setValidationError('Indicator A and Indicator B must be distinct series to analyze co-movement or lag.');
        setAnalysis(null);
        return;
      }
      if (sYr && !/^\d{4}$/.test(sYr)) {
        setValidationError('Start year must be a valid 4-digit year (e.g., 2012).');
        return;
      }
      if (eYr && !/^\d{4}$/.test(eYr)) {
        setValidationError('End year must be a valid 4-digit year (e.g., 2025).');
        return;
      }
      if (sYr && eYr && Number(sYr) > Number(eYr)) {
        setValidationError('Start year cannot be greater than End year.');
        return;
      }

      setValidationError('');
      setAnalysisError('');
      setLoading(true);

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const reqId = ++requestSeqRef.current;

      try {
        const params = {
          indicator_a: indA,
          indicator_b: indB,
          region_code: region,
          transform_a: tA || 'level',
          transform_b: tB || 'level',
          lag_periods: Number.isFinite(Number(lag)) ? Number(lag) : 0,
        };
        if (sYr) params.start_date = `${sYr}-01-01`;
        if (eYr) params.end_date = `${eYr}-12-31`;
        if (tmplCode) params.template_code = tmplCode;

        const data = await EconomyService.analyzeTransmission(params, { signal: controller.signal });
        if (requestSeqRef.current !== reqId) return;
        setAnalysis(data);
        setIsDirty(false);
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        if (requestSeqRef.current !== reqId) return;
        setAnalysis(null);
        setAnalysisError(err.message || 'Unable to compute empirical transmission analysis.');
      } finally {
        if (requestSeqRef.current === reqId) {
          setLoading(false);
        }
      }
    },
    []
  );

  // Initial default empirical analysis on mount
  useEffect(() => {
    executeAnalysis({
      indA: 'FRED_IN_CPI_YOY_M',
      indB: 'FRED_IN_CALL_RATE_M',
      region: 'IND',
      tA: 'level',
      tB: 'level',
      sYr: '',
      eYr: '',
      lag: 1,
      tmplCode: 'cpi_vs_policy_rate',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Any manual parameter edit clears stale result until explicit Run Analysis
  const invalidateDraft = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setLoading(false);
    setAnalysis(null);
    setAnalysisError('');
    setValidationError('');
    setIsDirty(true);
    setActiveTemplateCode('');
  };

  const handleSelectTemplate = (tmpl) => {
    if (!tmpl) return;
    const nextRegion = tmpl.default_region || 'IND';
    const nextA = tmpl.indicator_a;
    const nextB = tmpl.indicator_b;
    const nextTA = tmpl.default_transform_a || 'level';
    const nextTB = tmpl.default_transform_b || 'level';
    const nextLag = Number.isFinite(Number(tmpl.default_lag)) ? Number(tmpl.default_lag) : 0;

    setActiveTemplateCode(tmpl.template_code);
    setRegionCode(nextRegion);
    setIndicatorA(nextA);
    setIndicatorB(nextB);
    setTransformA(nextTA);
    setTransformB(nextTB);
    setFreqFilter('ALL');
    setStartYear('');
    setEndYear('');
    setLagPeriods(nextLag);

    executeAnalysis({
      indA: nextA,
      indB: nextB,
      region: nextRegion,
      tA: nextTA,
      tB: nextTB,
      sYr: '',
      eYr: '',
      lag: nextLag,
      tmplCode: tmpl.template_code,
    });
  };

  const handleChangeRegion = (nextRegion) => {
    setRegionCode(nextRegion);
    const hasFredOrWb =
      indicatorA.startsWith('FRED_') ||
      indicatorB.startsWith('FRED_') ||
      indicatorA.startsWith('WB_') ||
      indicatorB.startsWith('WB_');
    const hasStateOrFred =
      indicatorA.startsWith('IN_STATE_') ||
      indicatorB.startsWith('IN_STATE_') ||
      indicatorA.startsWith('FRED_') ||
      indicatorB.startsWith('FRED_');
    const hasStateOnly = indicatorA.startsWith('IN_STATE_') || indicatorB.startsWith('IN_STATE_');

    if (nextRegion.startsWith('IN-') && hasFredOrWb) {
      setIndicatorA('IN_STATE_NSDP_GROWTH_PCT');
      setIndicatorB('IN_STATE_PC_NSDP_CURRENT_INR');
      setTransformA('level');
      setTransformB('yoy_growth');
      setLagPeriods(0);
    } else if (!nextRegion.startsWith('IN-') && nextRegion !== 'IND' && hasStateOrFred) {
      setIndicatorA('WB_INFLATION_CPI_PCT');
      setIndicatorB('WB_GDP_GROWTH_PCT');
      setTransformA('level');
      setTransformB('level');
      setLagPeriods(0);
    } else if (nextRegion === 'IND' && hasStateOnly) {
      setIndicatorA('FRED_IN_CPI_YOY_M');
      setIndicatorB('FRED_IN_CALL_RATE_M');
      setTransformA('level');
      setTransformB('level');
      setLagPeriods(1);
    }
    invalidateDraft();
  };

  const handleExecute = () => {
    executeAnalysis({
      indA: indicatorA,
      indB: indicatorB,
      region: regionCode,
      tA: transformA,
      tB: transformB,
      sYr: startYear,
      eYr: endYear,
      lag: lagPeriods,
      tmplCode: activeTemplateCode || undefined,
    });
  };

  const handleSwap = () => {
    if (!indicatorA || !indicatorB) return;
    const nextA = indicatorB;
    const nextB = indicatorA;
    const nextTA = transformB;
    const nextTB = transformA;
    const nextLag = -lagPeriods;

    setIndicatorA(nextA);
    setIndicatorB(nextB);
    setTransformA(nextTA);
    setTransformB(nextTB);
    setLagPeriods(nextLag);
    setActiveTemplateCode('');

    executeAnalysis({
      indA: nextA,
      indB: nextB,
      region: regionCode,
      tA: nextTA,
      tB: nextTB,
      sYr: startYear,
      eYr: endYear,
      lag: nextLag,
      tmplCode: undefined,
    });
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <Network className="w-3.5 h-3.5" />
            <span>ECONOMIC TRANSMISSION &amp; RELATIONSHIPS INTELLIGENCE</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Macroeconomic Transmission &amp; Relationship Analysis
          </h1>
          <p className="text-xs sm:text-sm text-muted-grey mt-0.5 font-sans max-w-3xl">
            Examine how official Indian and global macroeconomic indicators co-move, lead, lag, and shift across policy regimes—combining live monthly official feeds (CPI, call/policy rate, 10Y G-Sec, Brent, USD/INR) with multi-decade PostgreSQL Core series.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start lg:self-end shrink-0">
          {analysis && !isDirty && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-soft-olive bg-pale-olive text-[11px] font-mono font-bold text-deep-olive">
              <Activity className="w-3.5 h-3.5 text-olive-700" />
              <span>
                {analysis.status === 'AVAILABLE'
                  ? `Paired Sample: n = ${analysis.sample_size} (${analysis.shared_frequency || 'N/A'})`
                  : analysis.status}
              </span>
            </span>
          )}
          {evidenceMode && (
            <span className="px-2.5 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-[10px] font-mono font-bold text-amber-950">
              EVIDENCE AUDIT ON
            </span>
          )}
        </div>
      </header>

      {catalogError && (
        <div role="alert" className="p-4 rounded-2xl border border-red-200 bg-red-50 text-xs text-red-900 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
          <span>{catalogError}</span>
        </div>
      )}

      {/* Interactive Explorer Bar */}
      <RelationshipExplorerBar
        templates={templates}
        indicators={indicators}
        regionOptions={regionOptions}
        activeTemplateCode={activeTemplateCode}
        onSelectTemplate={handleSelectTemplate}
        regionCode={regionCode}
        onChangeRegion={handleChangeRegion}
        indicatorA={indicatorA}
        indicatorB={indicatorB}
        onChangeIndicatorA={(code) => {
          setIndicatorA(code);
          invalidateDraft();
        }}
        onChangeIndicatorB={(code) => {
          setIndicatorB(code);
          invalidateDraft();
        }}
        transformA={transformA}
        transformB={transformB}
        onChangeTransformA={(t) => {
          setTransformA(t);
          invalidateDraft();
        }}
        onChangeTransformB={(t) => {
          setTransformB(t);
          invalidateDraft();
        }}
        freqFilter={freqFilter}
        onChangeFreqFilter={setFreqFilter}
        startYear={startYear}
        endYear={endYear}
        onChangeStartYear={(yr) => {
          setStartYear(yr);
          invalidateDraft();
        }}
        onChangeEndYear={(yr) => {
          setEndYear(yr);
          invalidateDraft();
        }}
        lagPeriods={lagPeriods}
        onChangeLag={(lag) => {
          setLagPeriods(lag);
          invalidateDraft();
        }}
        onExecute={handleExecute}
        onSwap={handleSwap}
        loading={loading || loadingCatalog}
        isDirty={isDirty}
        validationError={validationError}
      />

      {/* API Error Banner */}
      {analysisError && (
        <div role="alert" className="p-4 rounded-2xl border border-red-200 bg-red-50 text-xs sm:text-sm text-red-900 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Transmission Analysis Request Failed</div>
              <p className="mt-0.5 text-red-800">{analysisError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleExecute}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-300 bg-white text-xs font-mono font-semibold text-red-900 hover:bg-red-100 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-4">
          <div className="h-28 rounded-3xl bg-card border border-soft-olive animate-pulse" />
          <div className="h-96 rounded-3xl bg-card border border-soft-olive animate-pulse" />
          <div className="h-44 rounded-3xl bg-card border border-soft-olive animate-pulse" />
        </div>
      )}

      {/* Frequency Mismatch / Insufficient Data Gate Notice */}
      {!loading && analysis && analysis.status !== 'AVAILABLE' && (
        <div className="p-5 rounded-3xl border border-amber-300 bg-amber-50/75 space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-amber-950">
            <AlertCircle className="w-4 h-4 text-amber-700" />
            <span>Empirical Analysis Boundary ({analysis.status})</span>
          </div>
          <p className="text-sm font-sans text-amber-950 leading-relaxed">
            {analysis.insufficiency_reason || analysis.plain_english_summary}
          </p>
        </div>
      )}

      {/* Complete Verified Analytical Workspace */}
      {!loading && analysis && (
        <div className="space-y-6">
          <StatisticalDiagnosticsPanel analysis={analysis} />
          {analysis.status === 'AVAILABLE' && <TransmissionChartsPanel analysis={analysis} />}
          <TransmissionTheoryPanel analysis={analysis} />
          <HistoricalEventsAndProvenancePanel analysis={analysis} />
        </div>
      )}

      {/* Collapsible Empirical & Policy-Channel Coverage Registry */}
      {channelRegistry.length > 0 && (
        <section className="bg-card rounded-3xl border border-soft-olive p-5 shadow-xs">
          <button
            type="button"
            onClick={() => setShowChannelRegistry((p) => !p)}
            className="flex w-full items-center justify-between text-left gap-3"
          >
            <div>
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
                POSTGRESQL CHANNEL AUDIT &amp; INSTITUTIONAL BOUNDARY LOG
              </div>
              <h3 className="text-base font-bold font-serif text-deep-olive mt-0.5">
                Core Transmission Registry Status ({channelRegistry.length} Monitored Pathways)
              </h3>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl border border-soft-olive bg-pale-olive px-3 py-1.5 text-xs font-mono font-bold text-olive-800 shrink-0">
              {showChannelRegistry ? (
                <>
                  Hide Registry <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  View Registry <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </span>
          </button>

          {showChannelRegistry && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 border-t border-soft-olive pt-4">
              {channelRegistry.map((ch) => {
                const isAvail = ch.evidence_status === 'SUFFICIENT_COMPATIBLE_DATA';
                const assocR = ch.statistical_association?.pearson_r;
                const assocP = ch.statistical_association?.p_value;
                return (
                  <div
                    key={ch.channel_code}
                    className={`rounded-2xl border p-3.5 text-xs space-y-1.5 ${
                      isAvail
                        ? 'border-soft-olive bg-warm-white'
                        : 'border-stone-200 bg-stone-50/80 text-stone-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase text-olive-800">
                        {ch.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 ${
                          isAvail
                            ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                            : 'bg-amber-50 text-amber-900 border border-amber-200'
                        }`}
                      >
                        {isAvail
                          ? `r = ${assocR != null ? Number(assocR).toFixed(2) : 'N/A'} (n=${ch.sample_size})`
                          : ch.evidence_status || 'SOURCE GATED'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[11px] text-deep-olive">
                      <span className="truncate" title={ch.source_indicator_code}>
                        {ch.source_label || ch.source_indicator_code}
                      </span>
                      <ArrowRight className="w-3 h-3 shrink-0 text-olive-700" />
                      <span className="truncate" title={ch.target_indicator_code}>
                        {ch.target_label || ch.target_indicator_code}
                      </span>
                    </div>
                    {isAvail ? (
                      <p className="text-[11px] text-charcoal pt-1 line-clamp-2">
                        {typeof ch.observed_relationship === 'string'
                          ? ch.observed_relationship
                          : `Pearson r = ${assocR != null ? Number(assocR).toFixed(3) : 'N/A'}, p = ${assocP != null ? Number(assocP).toFixed(4) : 'N/A'}`}
                      </p>
                    ) : (
                      <div className="flex items-start gap-1.5 text-[11px] text-stone-600 pt-1">
                        <Lock className="w-3 h-3 shrink-0 mt-0.5 text-amber-700" />
                        <span>
                          {ch.missing_indicators?.length
                            ? `Unregistered official feeds: ${ch.missing_indicators.join(', ')}`
                            : (typeof ch.observed_relationship === 'string' ? ch.observed_relationship : 'Official feed pending ingestion')}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
