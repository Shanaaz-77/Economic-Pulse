import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Brush,
  ReferenceLine,
} from 'recharts';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Globe2,
  Info,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import EconomyService from '../../services/economyService';
import useThemeColors from '../../hooks/useThemeColors';
import { useLanguage } from '../../i18n/LanguageContext';
import { LEVEL_COMPARISON_PRESETS, formatSeriesValue } from './comparisonPresets';

const PALETTE = [
  '#3F4A30', // Deep forest olive
  '#B67E26', // Warm ochre gold
  '#4E7368', // Muted sage teal
  '#9C4B3B', // Muted terracotta
  '#6E5F47', // Warm umber
  '#2E5B7D', // Slate steel blue
];

export default function LevelComparisonWorkspace({ indicators, regionOptions, onInspectProvenance }) {
  const themeColors = useThemeColors();
  const { t, td } = useLanguage();

  // Draft parameters
  const [draftIndicatorCode, setDraftIndicatorCode] = useState('IN_STATE_PC_NSDP_CURRENT_INR');
  const [draftRegionCodes, setDraftRegionCodes] = useState(['IN-TG', 'IN-AP', 'IN-MH', 'IN-KA']);
  const [draftFreqCode, setDraftFreqCode] = useState('');
  const [draftStartYear, setDraftStartYear] = useState('');
  const [draftEndYear, setDraftEndYear] = useState('');
  const [activePresetId, setActivePresetId] = useState('ap-vs-telangana-pc-nsdp');

  // Searchable popovers & view state
  const [indSearchOpen, setIndSearchOpen] = useState(false);
  const [indQuery, setIndQuery] = useState('');
  const [geoSearchQuery, setGeoSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('actual');

  // Committed comparison lifecycle
  const [levelData, setLevelData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  const selectedIndicatorMeta = useMemo(
    () => indicators.find((i) => i.indicator_code === draftIndicatorCode) || null,
    [indicators, draftIndicatorCode]
  );

  const filteredIndicators = useMemo(() => {
    const q = indQuery.trim().toLowerCase();
    const list = indicators.filter((ind) => {
      if (!q) return true;
      return (
        ind.title.toLowerCase().includes(q) ||
        ind.indicator_code.toLowerCase().includes(q) ||
        ind.domain_category.toLowerCase().includes(q) ||
        ind.institution_code.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const aSub = a.geographic_scope === 'subnational' || a.geographic_scope === 'mixed' ? 1 : 0;
      const bSub = b.geographic_scope === 'subnational' || b.geographic_scope === 'mixed' ? 1 : 0;
      if (bSub !== aSub) return bSub - aSub;
      return Number(b.data_available) - Number(a.data_available);
    });
  }, [indicators, indQuery]);

  const filteredRegions = useMemo(() => {
    const q = geoSearchQuery.trim().toLowerCase();
    return regionOptions.filter(
      (r) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q)
    );
  }, [regionOptions, geoSearchQuery]);

  const executeCompare = useCallback(async (indCode, regCodes, fCode, sYr, eYr) => {
    if (!indCode) {
      setValidationError('Select an official indicator to compare across geographies.');
      return;
    }
    if (!regCodes || regCodes.length < 2) {
      setValidationError('Select at least 2 geographies (for example, India vs Telangana or AP vs Telangana).');
      return;
    }
    if (sYr && !/^\d{4}$/.test(sYr)) {
      setValidationError('Start year must be a valid 4-digit year (e.g. 2016).');
      return;
    }
    if (eYr && !/^\d{4}$/.test(eYr)) {
      setValidationError('End year must be a valid 4-digit year (e.g. 2025).');
      return;
    }
    if (sYr && eYr && Number(sYr) > Number(eYr)) {
      setValidationError('Start year cannot exceed End year.');
      return;
    }

    setValidationError('');
    setApiError('');
    setLoading(true);
    try {
      const params = {
        indicator_code: indCode,
        region_codes: regCodes,
      };
      if (fCode) params.freq_code = fCode;
      if (sYr) params.start_date = `${sYr}-01-01`;
      if (eYr) params.end_date = `${eYr}-12-31`;
      const res = await EconomyService.getLevelComparison(params);
      setLevelData(res);
      setIsDirty(false);
    } catch (err) {
      setLevelData(null);
      setApiError(err.message || 'Unable to execute geographic level comparison.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Load initial verified AP vs Telangana vs Peers comparison cleanly once
  useEffect(() => {
    executeCompare('IN_STATE_PC_NSDP_CURRENT_INR', ['IN-TG', 'IN-AP', 'IN-MH', 'IN-KA'], '', '', '');
  }, [executeCompare]);

  const invalidateDraft = () => {
    setLevelData(null);
    setApiError('');
    setValidationError('');
    setIsDirty(true);
    setActivePresetId('');
  };

  const handleToggleRegion = (code) => {
    invalidateDraft();
    setDraftRegionCodes((prev) => {
      if (prev.includes(code)) {
        return prev.filter((c) => c !== code);
      }
      if (prev.length >= 6) {
        setValidationError('You can compare up to 6 geographies simultaneously.');
        return prev;
      }
      return [...prev, code];
    });
  };

  const handleSelectPreset = (preset) => {
    setActivePresetId(preset.id);
    setDraftIndicatorCode(preset.indicatorCode);
    setDraftRegionCodes(preset.regionCodes);
    setDraftFreqCode(preset.freqCode || '');
    setDraftStartYear('');
    setDraftEndYear('');
    executeCompare(preset.indicatorCode, preset.regionCodes, preset.freqCode || '', '', '');
  };

  const handleClear = () => {
    setDraftIndicatorCode('');
    setDraftRegionCodes([]);
    setDraftFreqCode('');
    setDraftStartYear('');
    setDraftEndYear('');
    setActivePresetId('');
    setLevelData(null);
    setApiError('');
    setValidationError('');
    setIsDirty(false);
  };

  const activePreset = useMemo(
    () => LEVEL_COMPARISON_PRESETS.find((p) => p.id === activePresetId) || null,
    [activePresetId]
  );

  const chartRows = useMemo(() => {
    if (!levelData?.timeline) return [];
    return levelData.timeline.map((row) => {
      const flat = { period: row.period_label };
      const mapObj = viewMode === 'indexed' ? row.indexed_values : row.values;
      Object.entries(mapObj || {}).forEach(([rc, v]) => {
        flat[rc] = v;
      });
      return flat;
    });
  }, [levelData, viewMode]);

  const availableRegions = useMemo(
    () => (levelData?.regions || []).filter((r) => r.status === 'AVAILABLE'),
    [levelData]
  );

  const LevelTooltip = ({ active, payload, label }) => {
    if (!active || !payload || !payload.length || !levelData) return null;
    const row = payload[0]?.payload;
    if (!row) return null;
    return (
      <div className="bg-card/95 backdrop-blur-md border border-soft-olive p-3 rounded-xl shadow-lg text-xs font-mono space-y-1.5 min-w-[220px]">
        <div className="font-bold text-deep-olive border-b border-soft-olive pb-1">
          Period: {label}
        </div>
        {levelData.regions.map((reg, idx) => {
          const val = row[reg.region_code];
          const color = PALETTE[idx % PALETTE.length];
          return (
            <div key={reg.region_code} className="flex items-center justify-between gap-3">
              <span className="truncate text-charcoal">
                <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: color }} />
                {td(reg.region_name)}
              </span>
              <span className="font-bold text-deep-olive shrink-0">
                {val === null || val === undefined
                  ? reg.status === 'AVAILABLE'
                    ? t('indicators.missingNull', 'Missing (NULL)')
                    : t('common.noData', 'No Data')
                  : viewMode === 'indexed'
                    ? `${Number(val).toFixed(2)} (${t('indicators.idxAbbr', 'idx')})`
                    : formatSeriesValue(val, levelData.unit_code, levelData.unit_symbol)}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Control Card */}
      <section className="bg-card rounded-2xl border border-soft-olive p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Searchable Indicator Picker */}
          <div className="lg:col-span-5 relative space-y-1.5">
            <label className="block text-[10px] font-mono font-bold uppercase text-olive-800">
              {t('indicators.levelCompareStep1', '1. Indicator to Compare Across Levels')}
            </label>
            <button
              type="button"
              onClick={() => setIndSearchOpen((p) => !p)}
              className="w-full text-left px-3.5 py-2.5 rounded-xl border border-soft-olive bg-warm-white hover:border-olive-600 transition flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-sm font-bold font-serif text-deep-olive truncate">
                  {selectedIndicatorMeta ? td(selectedIndicatorMeta.title) : t('indicators.chooseIndicatorPlaceholder', 'Choose indicator...')}
                </div>
                <div className="text-[11px] font-mono text-muted-grey truncate">
                  {selectedIndicatorMeta
                    ? `${selectedIndicatorMeta.canonical_unit_symbol} • ${td(selectedIndicatorMeta.frequency_name)} • ${t('indicators.scopeLabel', 'Scope')}: ${td(selectedIndicatorMeta.geographic_scope)}`
                    : t('indicators.searchNationalStateHint', 'Search national & state indicators')}
                </div>
              </div>
              <Search className="w-4 h-4 text-olive-700 shrink-0" />
            </button>

            {indSearchOpen && (
              <div className="absolute left-0 right-0 top-[76px] z-30 bg-card border border-soft-olive rounded-2xl shadow-xl p-3 space-y-2">
                <input
                  type="text"
                  value={indQuery}
                  onChange={(e) => setIndQuery(e.target.value)}
                  placeholder={t('indicators.levelSearchPlaceholder', 'Search e.g. Per Capita NSDP, LFPR, GDP Growth...')}
                  className="w-full text-xs bg-warm-white border border-soft-olive rounded-xl px-3 py-2 outline-none focus:border-olive-600"
                  autoFocus
                />
                <div className="max-h-60 overflow-y-auto custom-scrollbar divide-y divide-soft-olive/50">
                  {filteredIndicators.map((ind) => (
                    <button
                      key={ind.indicator_code}
                      type="button"
                      onClick={() => {
                        invalidateDraft();
                        setDraftIndicatorCode(ind.indicator_code);
                        setIndSearchOpen(false);
                        setIndQuery('');
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg transition ${
                        ind.indicator_code === draftIndicatorCode
                          ? 'bg-pale-olive text-deep-olive'
                          : 'hover:bg-pale-olive/60 text-charcoal'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="font-bold uppercase text-olive-700">
                          {td(ind.domain_category)} • {td(ind.geographic_scope)}
                        </span>
                        <span className="text-muted-grey">{td(ind.frequency_name)}</span>
                      </div>
                      <div className="text-xs font-serif font-bold truncate">{td(ind.title)}</div>
                      <div className="text-[10px] font-mono text-muted-grey truncate">
                        {ind.institution_code} • {ind.canonical_unit_symbol}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Searchable Multi-Geography Selector */}
          <div className="lg:col-span-7 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-mono font-bold uppercase text-olive-800">
                {t('indicators.levelCompareStep2', '2. Select Geographies (2 to 6 Regions: India, States/UTs, Benchmarks)')}
              </label>
              <span className="text-[10px] font-mono text-muted-grey">
                {t('indicators.selectedCountLabel', 'Selected')}: {draftRegionCodes.length}/6
              </span>
            </div>

            {/* Active Chips */}
            <div className="flex flex-wrap gap-1.5 min-h-[30px]">
              {draftRegionCodes.map((rc) => {
                const reg = regionOptions.find((r) => r.code === rc);
                return (
                  <span
                    key={rc}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-olive-800 text-white text-[11px] font-mono"
                  >
                    <span>{reg ? `${td(reg.name)} (${rc})` : rc}</span>
                    <button
                      type="button"
                      onClick={() => handleToggleRegion(rc)}
                      aria-label={`Remove ${rc}`}
                      className="hover:text-amber-200"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                );
              })}
            </div>

            {/* Search & Toggle Grid */}
            <div className="space-y-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted-grey absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={geoSearchQuery}
                  onChange={(e) => setGeoSearchQuery(e.target.value)}
                  placeholder={t('indicators.geoSearchPlaceholder', 'Search India, Telangana, Andhra Pradesh, Maharashtra, USA...')}
                  className="w-full text-xs bg-warm-white border border-soft-olive rounded-xl pl-8 pr-3 py-1.5 outline-none focus:border-olive-600"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto custom-scrollbar p-1 bg-warm-white rounded-xl border border-soft-olive/70">
                {filteredRegions.map((reg) => {
                  const selected = draftRegionCodes.includes(reg.code);
                  return (
                    <button
                      key={reg.code}
                      type="button"
                      onClick={() => handleToggleRegion(reg.code)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono border transition ${
                        selected
                          ? 'bg-pale-olive border-olive-700 text-deep-olive font-bold'
                          : 'bg-card border-soft-olive text-charcoal hover:bg-pale-olive/50'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 text-olive-800" />}
                      <span>{td(reg.name.replace(' (State/UT)', ''))}</span>
                      <span className="text-muted-grey">({reg.code})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Date Filter & Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-2 border-t border-soft-olive">
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <div>
              <span className="text-[10px] uppercase font-bold text-olive-800 mr-2">{t('indicators.yearWindow', 'Year Window')}:</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder={t('indicators.startYr', 'Start Yr')}
                value={draftStartYear}
                onChange={(e) => {
                  invalidateDraft();
                  setDraftStartYear(e.target.value.replace(/\D/g, ''));
                }}
                className="w-[74px] px-2 py-1 rounded-lg border border-soft-olive bg-warm-white text-charcoal text-[11px] outline-none"
              />
              <span className="text-muted-grey mx-1.5">–</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder={t('indicators.endYr', 'End Yr')}
                value={draftEndYear}
                onChange={(e) => {
                  invalidateDraft();
                  setDraftEndYear(e.target.value.replace(/\D/g, ''));
                }}
                className="w-[74px] px-2 py-1 rounded-lg border border-soft-olive bg-warm-white text-charcoal text-[11px] outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                executeCompare(draftIndicatorCode, draftRegionCodes, draftFreqCode, draftStartYear, draftEndYear)
              }
              disabled={loading}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-mono font-semibold transition ${
                isDirty
                  ? 'bg-olive-900 hover:bg-deep-olive text-white ring-2 ring-amber-400/70'
                  : 'bg-olive-800 hover:bg-olive-900 text-white'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>{loading ? t('indicators.comparingLevels', 'Comparing Levels...') : t('indicators.compareLevels', 'Compare Levels')}</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-soft-olive bg-warm-white hover:bg-pale-olive text-xs font-mono font-semibold text-muted-grey hover:text-charcoal"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('common.clear', 'Clear')}</span>
            </button>
          </div>
        </div>

        {/* Presets */}
        <div className="pt-2 border-t border-soft-olive space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-olive-800">
            <Sparkles className="w-3.5 h-3.5 text-olive-700" />
            <span>{t('indicators.suggestedGeoComparisons', 'SUGGESTED GEOGRAPHIC LEVEL COMPARISONS')}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {LEVEL_COMPARISON_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono border transition ${
                  activePresetId === p.id
                    ? 'bg-olive-800 text-white border-olive-800'
                    : 'bg-warm-white text-charcoal border-soft-olive hover:bg-pale-olive'
                }`}
              >
                {td(p.label)}
              </button>
            ))}
          </div>
          {activePreset?.note && (
            <div className="text-[11px] font-sans text-muted-grey flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-olive-700 shrink-0 mt-0.5" />
              <span>{td(activePreset.note)}</span>
            </div>
          )}
        </div>

        {/* Draft / Validation States */}
        {validationError && (
          <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
            <span>{td(validationError)}</span>
          </div>
        )}
        {!validationError && isDirty && (
          <div className="p-3 rounded-xl border border-amber-300 bg-amber-50/75 text-xs text-amber-950 flex items-center gap-2">
            <Info className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              {t('indicators.geoSelectionChangedNotice', 'Geographic selection changed — stale results cleared. Click Compare Levels to fetch verified data.')}
            </span>
          </div>
        )}
      </section>

      {/* Loading / Error / Results */}
      {loading && (
        <div className="p-10 rounded-3xl border border-soft-olive bg-card flex items-center justify-center gap-3 text-xs font-mono text-muted-grey">
          <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
          <span>{t('indicators.queryingLevels', 'Querying Core PostgreSQL across selected geographic levels...')}</span>
        </div>
      )}

      {!loading && apiError && (
        <div className="p-5 rounded-2xl border border-red-200 bg-red-50 text-xs text-red-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{td(apiError)}</span>
          </div>
          <button
            type="button"
            onClick={() =>
              executeCompare(draftIndicatorCode, draftRegionCodes, draftFreqCode, draftStartYear, draftEndYear)
            }
            className="px-3 py-1 rounded-lg bg-red-800 text-white font-mono"
          >
            {t('common.retry', 'Retry')}
          </button>
        </div>
      )}

      {!loading && !apiError && levelData && (
        <div className="space-y-6">
          {/* Chart Panel */}
          <section className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-soft-olive">
              <div>
                <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-olive-700">
                  <Globe2 className="w-3.5 h-3.5" />
                  <span>
                    {t('indicators.levelComparisonLabel', 'LEVEL COMPARISON')} ({levelData.status}) • {levelData.dataset_code}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold font-serif text-deep-olive mt-0.5">
                  {td(levelData.indicator_title)}
                </h2>
                <p className="text-xs font-mono text-muted-grey mt-0.5">
                  {td(levelData.shared_frequency_name)} • {t('common.unit', 'Unit')}: {levelData.unit_symbol} • {t('common.source', 'Source')}: {td(levelData.institution_name)}
                </p>
              </div>

              <div className="inline-flex rounded-xl border border-soft-olive bg-warm-white p-1 text-xs font-mono self-start">
                <button
                  type="button"
                  onClick={() => setViewMode('actual')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    viewMode === 'actual' ? 'bg-olive-800 text-white' : 'text-muted-grey hover:text-charcoal'
                  }`}
                >
                  {t('indicators.actualValuesTab', 'A. Actual Values')}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('indexed')}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition ${
                    viewMode === 'indexed' ? 'bg-olive-800 text-white' : 'text-muted-grey hover:text-charcoal'
                  }`}
                >
                  {t('indicators.indexedTab', 'B. Indexed (100)')}
                </button>
              </div>
            </div>

            {viewMode === 'indexed' && (
              <div className="p-3 rounded-xl bg-pale-olive/60 border border-soft-olive text-xs font-sans text-charcoal">
                <strong className="font-mono text-[11px] uppercase text-olive-800 mr-1.5">
                  {t('indicators.indexedLevelTrajectory', 'Indexed Level Trajectory:')}
                </strong>
                <span>{td(levelData.index_methodology_note)}</span>
              </div>
            )}

            {chartRows.length === 0 ? (
              <div className="p-8 rounded-2xl border border-soft-olive bg-warm-white text-center text-xs font-mono text-muted-grey">
                {t('indicators.noCompatibleMultiGeo', 'No compatible multi-geography observations exist for the selected indicator and region combination.')}
              </div>
            ) : (
              <div className="w-full h-[380px] bg-warm-white rounded-2xl border border-soft-olive p-3 sm:p-4">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <LineChart data={chartRows} margin={{ top: 14, right: 20, left: 14, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={themeColors.gridStroke} vertical={false} />
                    <XAxis
                      dataKey="period"
                      tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      minTickGap={16}
                    />
                    <YAxis
                      width={82}
                      tick={{ fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      tickFormatter={(v) =>
                        viewMode === 'indexed'
                          ? Number(v).toFixed(0)
                          : Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 })
                      }
                      label={{
                        value: viewMode === 'indexed' ? 'Index = 100' : levelData.unit_symbol,
                        angle: -90,
                        position: 'insideLeft',
                        style: { fill: themeColors.axisText, fontSize: 10, fontFamily: 'JetBrains Mono' },
                      }}
                    />
                    {viewMode === 'indexed' && (
                      <ReferenceLine y={100} stroke={themeColors.axisStroke} strokeDasharray="4 4" />
                    )}
                    <Tooltip content={<LevelTooltip />} />
                    <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', paddingTop: '6px' }} />
                    {availableRegions.map((reg) => {
                      const colorIdx = levelData.regions.findIndex((r) => r.region_code === reg.region_code);
                      const stroke = PALETTE[Math.max(0, colorIdx) % PALETTE.length];
                      return (
                        <Line
                          key={reg.region_code}
                          type="monotone"
                          dataKey={reg.region_code}
                          name={`${td(reg.region_name)} (${reg.region_code})`}
                          stroke={stroke}
                          strokeWidth={2.4}
                          dot={{ r: 3, fill: stroke }}
                          activeDot={{ r: 5 }}
                          connectNulls={false}
                        />
                      );
                    })}
                    {chartRows.length > 8 && (
                      <Brush dataKey="period" height={22} stroke="#687747" fill="#F4F6EE" travellerWidth={8} />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Observed Cross-Geography Facts */}
            {levelData.summary_facts?.length > 0 && (
              <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive space-y-1.5 text-xs font-sans text-charcoal">
                <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
                  {t('indicators.crossGeoEvidenceSummary', 'Cross-Geography Evidence Summary')}
                </div>
                {levelData.summary_facts.map((f, i) => (
                  <div key={i}>• {td(f)}</div>
                ))}
              </div>
            )}
          </section>

          {/* Per-Geography Verification & Explicit Missing-Data Disclosure Grid */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {levelData.regions.map((reg, idx) => {
              const color = PALETTE[idx % PALETTE.length];
              const isAvail = reg.status === 'AVAILABLE';
              return (
                <div
                  key={reg.region_code}
                  className={`p-4 rounded-2xl border space-y-2 ${
                    isAvail
                      ? 'bg-card border-soft-olive'
                      : 'bg-warm-white border-amber-300/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-serif font-bold text-deep-olive">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                      <span>{td(reg.region_name)}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        isAvail ? 'bg-pale-olive text-olive-800' : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {td(reg.status)}
                    </span>
                  </div>

                  {isAvail ? (
                    <>
                      <div className="text-2xl font-bold font-display text-charcoal">
                        {formatSeriesValue(reg.latest_value, levelData.unit_code, levelData.unit_symbol)}
                      </div>
                      <div className="text-[11px] font-mono text-muted-grey space-y-0.5">
                        <div>
                          {t('indicators.windowLabel', 'Window')}: <strong>{reg.earliest_period} – {reg.latest_period}</strong> ({reg.observation_count} {t('indicators.obsAbbr', 'obs')})
                        </div>
                        {reg.period_change !== null && (
                          <div>
                            {t('indicators.netChangeLabel', 'Net Change')}: <strong>{reg.period_change >= 0 ? '+' : ''}{reg.period_change.toFixed(2)}</strong>
                          </div>
                        )}
                        {reg.quarantined_count > 0 && (
                          <div className="text-amber-800">
                            {reg.quarantined_count} {t('indicators.quarantinedRowsGap', 'quarantined row(s) held as NULL gap')}
                          </div>
                        )}
                      </div>
                      {reg.latest_observation_id && (
                        <button
                          type="button"
                          onClick={() => onInspectProvenance?.(reg.latest_observation_id)}
                          className="text-[10px] font-mono font-bold text-olive-800 hover:underline pt-1"
                        >
                          {t('indicators.inspectLatestProvenance', 'Inspect Latest Provenance & SHA-256 →')}
                        </button>
                      )}
                    </>
                  ) : (
                    <p className="text-xs font-sans text-amber-950 leading-relaxed">
                      {td(reg.unavailable_reason)}
                    </p>
                  )}
                </div>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
}
