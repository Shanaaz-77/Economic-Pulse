import React, { useCallback, useEffect, useState } from 'react';
import { Scale, Globe2, RefreshCw, AlertCircle } from 'lucide-react';
import EconomyService from '../../services/economyService';
import ProvenanceModal from '../../components/common/ProvenanceModal';
import { NoDataNotice } from '../../components/common/ProvenanceMetaBar';
import IndicatorComparisonHeader from '../../components/indicators/IndicatorComparisonHeader';
import ComparisonDualChart from '../../components/indicators/ComparisonDualChart';
import RelationshipAnalysisPanel from '../../components/indicators/RelationshipAnalysisPanel';
import EconomicInterpretationPanel from '../../components/indicators/EconomicInterpretationPanel';
import ComparisonProvenanceAccordion from '../../components/indicators/ComparisonProvenanceAccordion';
import LevelComparisonWorkspace from '../../components/indicators/LevelComparisonWorkspace';

const COUNTRY_OPTIONS = [
  { code: 'IND', name: 'India' },
  { code: 'WLD', name: 'World' },
  { code: 'USA', name: 'United States' },
  { code: 'CHN', name: 'China' },
  { code: 'GBR', name: 'United Kingdom' },
];

export default function IndicatorsPage({
  evidenceMode = false,
  selectedIndicator = null,
  setSelectedIndicator,
}) {
  const [workspaceMode, setWorkspaceMode] = useState('relationship'); // 'relationship' | 'levels'

  // Draft selector state (requires clicking Compare when user edits draft inputs)
  const [regionCode, setRegionCode] = useState(() => selectedIndicator?.regionCode || 'IND');
  const [regionOptions, setRegionOptions] = useState(COUNTRY_OPTIONS);
  const [indicators, setIndicators] = useState([]);
  const [indicatorACode, setIndicatorACode] = useState(
    () => selectedIndicator?.code || 'WB_INFLATION_CPI_PCT'
  );
  const [indicatorBCode, setIndicatorBCode] = useState(() => {
    if (selectedIndicator?.regionCode?.startsWith('IN-')) {
      return selectedIndicator.code === 'IN_STATE_NSDP_GROWTH_PCT'
        ? 'IN_STATE_PC_NSDP_CURRENT_INR'
        : 'IN_STATE_NSDP_GROWTH_PCT';
    }
    return selectedIndicator?.code === 'WB_GDP_GROWTH_PCT'
      ? 'WB_INFLATION_CPI_PCT'
      : 'WB_GDP_GROWTH_PCT';
  });
  const [freqFilter, setFreqFilter] = useState('ALL');
  const [comparisonMethod, setComparisonMethod] = useState('actual'); // 'actual' | 'indexed'
  const [startYear, setStartYear] = useState('');
  const [endYear, setEndYear] = useState('');
  const [activePresetId, setActivePresetId] = useState(
    () => (selectedIndicator ? '' : 'cpi-vs-gdp-growth')
  );

  // Explicit workflow lifecycle states
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [relationship, setRelationship] = useState(null);
  const [relLoading, setRelLoading] = useState(true);
  const [relError, setRelError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [inspectObsId, setInspectObsId] = useState(null);

  // Load geographic options (countries + all 38 Indian States/UTs)
  useEffect(() => {
    let active = true;
    EconomyService.getRegionalAnalysis()
      .then((res) => {
        if (!active || !res) return;
        const states = (res.subnational_regions || []).map((s) => ({
          code: s.region_code,
          name: `${s.region_name} (State/UT)`,
        }));
        setRegionOptions([...COUNTRY_OPTIONS, ...states]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load indicator metadata list scoped to active region
  useEffect(() => {
    let active = true;
    setLoadingCatalog(true);
    setCatalogError('');
    EconomyService.listIndicators({ region_code: regionCode, page_size: 50 })
      .then((res) => {
        if (active) setIndicators(res.items || []);
      })
      .catch((err) => {
        if (active) setCatalogError(err.message || 'Unable to load indicator catalog.');
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, [regionCode]);

  const executeComparison = useCallback(async (codeA, codeB, region, fFilter, sYr, eYr) => {
    if (!codeA || !codeB) {
      setValidationError('Select both Indicator A and Indicator B before clicking Compare.');
      setRelationship(null);
      return;
    }
    if (codeA === codeB) {
      setValidationError(
        'Indicator A and Indicator B must be different. Use Geographic Level Comparison above to compare one indicator across states and India.'
      );
      setRelationship(null);
      return;
    }
    if (sYr && !/^\d{4}$/.test(sYr)) {
      setValidationError('Start year must be a valid 4-digit year (e.g. 2014).');
      return;
    }
    if (eYr && !/^\d{4}$/.test(eYr)) {
      setValidationError('End year must be a valid 4-digit year (e.g. 2025).');
      return;
    }
    if (sYr && eYr && Number(sYr) > Number(eYr)) {
      setValidationError('Start year cannot be greater than End year.');
      return;
    }

    setValidationError('');
    setRelLoading(true);
    setRelError('');
    try {
      const params = {
        indicator_a: codeA,
        indicator_b: codeB,
        region_code: region,
      };
      if (fFilter && fFilter !== 'ALL') params.freq_code = fFilter;
      if (sYr) params.start_date = `${sYr}-01-01`;
      if (eYr) params.end_date = `${eYr}-12-31`;
      const data = await EconomyService.getIndicatorRelationship(params);
      setRelationship(data);
      setIsDirty(false);
    } catch (err) {
      setRelationship(null);
      setRelError(err.message || 'Unable to compute relationship comparison.');
    } finally {
      setRelLoading(false);
    }
  }, []);

  // Run comparison on initial mount or explicit deep-link change from HomePage
  useEffect(() => {
    if (selectedIndicator?.code) {
      const nextRegion = selectedIndicator.regionCode || 'IND';
      const nextA = selectedIndicator.code;
      const nextB = nextRegion.startsWith('IN-')
        ? nextA === 'IN_STATE_NSDP_GROWTH_PCT'
          ? 'IN_STATE_PC_NSDP_CURRENT_INR'
          : 'IN_STATE_NSDP_GROWTH_PCT'
        : nextA === 'WB_GDP_GROWTH_PCT'
          ? 'WB_INFLATION_CPI_PCT'
          : 'WB_GDP_GROWTH_PCT';
      setWorkspaceMode('relationship');
      setRegionCode(nextRegion);
      setIndicatorACode(nextA);
      setIndicatorBCode(nextB);
      setFreqFilter('ALL');
      setStartYear('');
      setEndYear('');
      setActivePresetId('');
      executeComparison(nextA, nextB, nextRegion, 'ALL', '', '');
    } else {
      executeComparison(indicatorACode, indicatorBCode, regionCode, freqFilter, startYear, endYear);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIndicator]);

  // Changing draft controls immediately invalidates stale results
  const invalidateDraft = () => {
    setRelationship(null);
    setRelError('');
    setValidationError('');
    setIsDirty(true);
    setActivePresetId('');
  };

  const handleSwap = () => {
    if (!indicatorACode || !indicatorBCode) return;
    const prevA = indicatorACode;
    const prevB = indicatorBCode;
    setIndicatorACode(prevB);
    setIndicatorBCode(prevA);
    setActivePresetId('');
    executeComparison(prevB, prevA, regionCode, freqFilter, startYear, endYear);
  };

  const handleClear = () => {
    setIndicatorACode('');
    setIndicatorBCode('');
    setFreqFilter('ALL');
    setStartYear('');
    setEndYear('');
    setActivePresetId('');
    setRelationship(null);
    setRelError('');
    setValidationError('');
    setIsDirty(false);
  };

  const handleSelectPreset = (preset) => {
    setActivePresetId(preset.id);
    setRegionCode(preset.regionCode);
    setIndicatorACode(preset.indicatorA);
    setIndicatorBCode(preset.indicatorB);
    setFreqFilter('ALL');
    setStartYear(preset.startYear);
    setEndYear(preset.endYear);
    if (setSelectedIndicator) {
      setSelectedIndicator({ code: preset.indicatorA, regionCode: preset.regionCode });
    }
    executeComparison(
      preset.indicatorA,
      preset.indicatorB,
      preset.regionCode,
      'ALL',
      preset.startYear,
      preset.endYear
    );
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Clean Editorial Header + Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <Scale className="w-3.5 h-3.5" />
            <span>ECONOMIC INDICATOR RELATIONSHIP &amp; LEVEL COMPARISON WORKSPACE</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Compare Economic Indicators &amp; Geographic Levels
          </h1>
          <p className="text-xs sm:text-sm text-muted-grey mt-0.5 font-sans max-w-3xl">
            Investigate how verified macroeconomic series co-move, diverge, or lead/lag over time—or compare an indicator directly across India, Indian States, and global benchmarks without mixing incompatible methodologies or substituting missing records.
          </p>
        </div>

        {/* Workspace Mode Switcher */}
        <div
          className="inline-flex rounded-xl border border-soft-olive bg-warm-white p-1 text-xs font-mono self-start shrink-0"
          role="tablist"
          aria-label="Comparison workspace mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === 'relationship'}
            onClick={() => setWorkspaceMode('relationship')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold transition ${
              workspaceMode === 'relationship'
                ? 'bg-olive-800 text-white shadow-2xs'
                : 'text-muted-grey hover:text-charcoal'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Two-Indicator Relationship</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === 'levels'}
            onClick={() => setWorkspaceMode('levels')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold transition ${
              workspaceMode === 'levels'
                ? 'bg-olive-800 text-white shadow-2xs'
                : 'text-muted-grey hover:text-charcoal'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            <span>Geographic Level Comparison</span>
          </button>
        </div>
      </div>

      {catalogError && (
        <div className="p-4 rounded-2xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{catalogError}</span>
        </div>
      )}

      {workspaceMode === 'levels' ? (
        <LevelComparisonWorkspace
          indicators={indicators}
          regionOptions={regionOptions}
          onInspectProvenance={setInspectObsId}
        />
      ) : (
        <>
          {/* Mode 1: Two-Indicator Relationship & Comparison */}
          <IndicatorComparisonHeader
            indicators={indicators}
            regionOptions={regionOptions}
            regionCode={regionCode}
            onChangeRegion={(nextRegion) => {
              invalidateDraft();
              setRegionCode(nextRegion);
            }}
            indicatorACode={indicatorACode}
            indicatorBCode={indicatorBCode}
            onChangeIndicatorA={(code) => {
              invalidateDraft();
              setIndicatorACode(code);
            }}
            onChangeIndicatorB={(code) => {
              invalidateDraft();
              setIndicatorBCode(code);
            }}
            freqFilter={freqFilter}
            onChangeFreqFilter={(f) => {
              invalidateDraft();
              setFreqFilter(f);
            }}
            comparisonMethod={comparisonMethod}
            onChangeComparisonMethod={setComparisonMethod}
            startYear={startYear}
            endYear={endYear}
            onChangeStartYear={(yr) => {
              invalidateDraft();
              setStartYear(yr);
            }}
            onChangeEndYear={(yr) => {
              invalidateDraft();
              setEndYear(yr);
            }}
            onApplyPresetYears={(s, e) => {
              invalidateDraft();
              setStartYear(s);
              setEndYear(e);
            }}
            onCompare={() =>
              executeComparison(indicatorACode, indicatorBCode, regionCode, freqFilter, startYear, endYear)
            }
            onSwap={handleSwap}
            onClear={handleClear}
            onSelectPreset={handleSelectPreset}
            activePresetId={activePresetId}
            loading={relLoading || loadingCatalog}
            isDirty={isDirty}
            validationError={validationError}
          />

          {/* Main Analytical Body */}
          {relLoading ? (
            <div className="p-10 rounded-3xl border border-soft-olive bg-card flex items-center justify-center gap-3 text-xs font-mono text-muted-grey">
              <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
              <span>Aligning verified series, correlations, lags, and historical episodes...</span>
            </div>
          ) : relError ? (
            <div className="p-5 rounded-2xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{relError}</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  executeComparison(indicatorACode, indicatorBCode, regionCode, freqFilter, startYear, endYear)
                }
                className="px-3 py-1 rounded-lg bg-red-800 text-white font-mono"
              >
                Retry
              </button>
            </div>
          ) : !indicatorACode || !indicatorBCode ? (
            <div className="p-8 rounded-3xl border border-soft-olive bg-card text-center space-y-2">
              <div className="text-base font-bold font-serif text-deep-olive">
                Select Two Economic Indicators to Begin Comparison
              </div>
              <p className="text-xs font-sans text-muted-grey max-w-xl mx-auto">
                Use the searchable Indicator A and Indicator B pickers above or select any Suggested Macroeconomic Comparison, then click Compare.
              </p>
            </div>
          ) : isDirty && !relationship ? (
            <div className="p-8 rounded-3xl border border-dashed border-olive-400 bg-warm-white text-center space-y-3">
              <div className="text-base font-bold font-serif text-deep-olive">
                Ready to Execute Verified Comparison
              </div>
              <p className="text-xs font-sans text-muted-grey max-w-xl mx-auto">
                Click <strong>Run Compare</strong> above to query PostgreSQL and compute aligned trends, indexed trajectories, correlation statistics, lags, and grounded interpretation for the updated selection.
              </p>
            </div>
          ) : !relationship ? (
            <NoDataNotice reason="No verified observations returned for the selected indicator pair." />
          ) : (
            <div className="space-y-6">
              <ComparisonDualChart
                relationship={relationship}
                viewMode={comparisonMethod}
                onChangeViewMode={setComparisonMethod}
              />

              <RelationshipAnalysisPanel relationship={relationship} />

              <EconomicInterpretationPanel relationship={relationship} />

              <ComparisonProvenanceAccordion
                relationship={relationship}
                onInspectProvenance={setInspectObsId}
                defaultOpen={evidenceMode}
              />
            </div>
          )}
        </>
      )}

      {inspectObsId && (
        <ProvenanceModal
          observationId={inspectObsId}
          onClose={() => setInspectObsId(null)}
        />
      )}
    </div>
  );
}
