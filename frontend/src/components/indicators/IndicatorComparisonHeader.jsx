import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  ChevronDown,
  Filter,
  Info,
  Play,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { COMPARISON_PRESETS } from './comparisonPresets';
import { useLanguage } from '../../i18n/LanguageContext';

function SearchableIndicatorPicker({
  label,
  accentClass,
  selectedCode,
  indicators,
  onSelect,
  otherCode,
  regionCode,
  freqFilter,
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [compatibleOnly, setCompatibleOnly] = useState(false);

  const selected = useMemo(
    () => indicators.find((i) => i.indicator_code === selectedCode) || null,
    [indicators, selectedCode]
  );

  const otherSelected = useMemo(
    () => indicators.find((i) => i.indicator_code === otherCode) || null,
    [indicators, otherCode]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = indicators.filter((ind) => {
      if (freqFilter && freqFilter !== 'ALL' && ind.canonical_freq_code !== freqFilter) {
        return false;
      }
      if (compatibleOnly && otherSelected) {
        if (ind.canonical_freq_code !== otherSelected.canonical_freq_code || !ind.data_available) {
          return false;
        }
      }
      if (!q) return true;
      return (
        ind.title.toLowerCase().includes(q) ||
        ind.indicator_code.toLowerCase().includes(q) ||
        ind.domain_category.toLowerCase().includes(q) ||
        ind.institution_code.toLowerCase().includes(q) ||
        (ind.canonical_unit_symbol || '').toLowerCase().includes(q)
      );
    });
    // Float compatible & live-in-region indicators cleanly to top
    return [...list].sort((a, b) => {
      const aCompat = otherSelected ? Number(a.canonical_freq_code === otherSelected.canonical_freq_code) : 1;
      const bCompat = otherSelected ? Number(b.canonical_freq_code === otherSelected.canonical_freq_code) : 1;
      if (bCompat !== aCompat) return bCompat - aCompat;
      return Number(b.data_available) - Number(a.data_available);
    });
  }, [indicators, query, freqFilter, compatibleOnly, otherSelected]);

  return (
    <div className="bg-card rounded-2xl border border-soft-olive p-4 sm:p-5 space-y-3 relative">
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${accentClass}`}>
          {label}
        </span>
        {selected && (
          <span className="text-[10px] font-mono text-muted-grey">
            {selected.data_available
              ? t('panels.verifiedRegion', { region: regionCode })
              : selected.availability_status || t('panels.awaitingData')}
          </span>
        )}
      </div>

      {/* Interactive Dropdown Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full text-left px-3.5 py-2.5 rounded-xl border border-soft-olive bg-warm-white hover:border-olive-600 transition flex items-center justify-between gap-2"
        aria-expanded={open}
        aria-label={`Select ${label}`}
      >
        <div className="min-w-0">
          <div className="text-sm sm:text-base font-bold font-serif text-deep-olive truncate">
            {selected ? selected.title : `Choose ${label}...`}
          </div>
          <div className="text-[11px] font-mono text-muted-grey truncate">
            {selected
              ? `${selected.canonical_unit_symbol} • ${selected.frequency_name} • ${selected.institution_code}`
              : 'Search verified indicators by title, unit, source, or code'}
          </div>
        </div>
        <ChevronDown className={`w-4 h-4 text-olive-700 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {/* Searchable Picker Popover */}
      {open && (
        <div className="absolute left-4 right-4 top-[118px] z-30 bg-card border border-soft-olive rounded-2xl shadow-xl p-3 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-muted-grey absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, unit, domain, or source..."
                className="w-full text-xs bg-warm-white border border-soft-olive rounded-xl pl-8 pr-3 py-2 outline-none focus:border-olive-600"
                autoFocus
              />
            </div>
            {otherSelected && (
              <button
                type="button"
                onClick={() => setCompatibleOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[10px] font-mono border shrink-0 transition ${
                  compatibleOnly
                    ? 'bg-olive-800 text-white border-olive-800'
                    : 'bg-warm-white text-muted-grey border-soft-olive hover:text-charcoal'
                }`}
                title={`Filter to ${otherSelected.frequency_name} indicators live in ${regionCode}`}
              >
                <Filter className="w-3 h-3" />
                <span>Compatible Only</span>
              </button>
            )}
          </div>

          <div className="max-h-64 overflow-y-auto custom-scrollbar divide-y divide-soft-olive/50">
            {filtered.length === 0 ? (
              <div className="p-3 text-xs font-mono text-muted-grey">
                No matching indicators found. Clear search or frequency filter.
              </div>
            ) : (
              filtered.map((ind) => {
                const isActive = ind.indicator_code === selectedCode;
                const isOther = ind.indicator_code === otherCode;
                const freqMismatch =
                  otherSelected && ind.canonical_freq_code !== otherSelected.canonical_freq_code;
                return (
                  <button
                    key={ind.indicator_code}
                    type="button"
                    disabled={isOther}
                    onClick={() => {
                      onSelect(ind.indicator_code);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`w-full text-left px-2.5 py-2 transition rounded-lg ${
                      isActive
                        ? 'bg-pale-olive text-deep-olive'
                        : isOther
                          ? 'opacity-45 cursor-not-allowed'
                          : 'hover:bg-pale-olive/60 text-charcoal'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="font-bold uppercase text-olive-700">
                        {ind.domain_category} • {ind.geographic_scope}
                      </span>
                      <span
                        className={
                          freqMismatch
                            ? 'text-amber-800 font-semibold'
                            : ind.data_available
                              ? 'text-olive-800 font-semibold'
                              : 'text-muted-grey'
                        }
                      >
                        {freqMismatch
                          ? `Freq Mismatch (${ind.canonical_freq_code} ≠ ${otherSelected.canonical_freq_code})`
                          : ind.data_available
                            ? `${ind.latest_period_label} • Compatible`
                            : 'No series in region'}
                      </span>
                    </div>
                    <div className="text-xs font-serif font-bold truncate mt-0.5">{ind.title}</div>
                    <div className="text-[10px] font-mono text-muted-grey truncate">
                      {ind.institution_code} • {ind.canonical_unit_symbol} • {ind.frequency_name}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Selected Metadata Strip */}
      {selected ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5 pt-2 border-t border-soft-olive text-[11px] font-mono">
          <div>
            <span className="text-muted-grey">Unit: </span>
            <strong className="text-charcoal">{selected.canonical_unit_symbol}</strong>
          </div>
          <div>
            <span className="text-muted-grey">Frequency: </span>
            <strong className="text-charcoal">{selected.frequency_name}</strong>
          </div>
          <div>
            <span className="text-muted-grey">Coverage: </span>
            <strong className="text-charcoal capitalize">{selected.geographic_scope}</strong>
          </div>
          <div className="truncate" title={selected.institution_name}>
            <span className="text-muted-grey">Source: </span>
            <strong className="text-charcoal">{selected.institution_code}</strong>
          </div>
        </div>
      ) : (
        <div className="pt-2 border-t border-soft-olive text-[11px] font-sans text-muted-grey italic">
          Select an official indicator to inspect historical alignment.
        </div>
      )}
    </div>
  );
}

export default function IndicatorComparisonHeader({
  indicators,
  regionOptions,
  regionCode,
  onChangeRegion,
  indicatorACode,
  indicatorBCode,
  onChangeIndicatorA,
  onChangeIndicatorB,
  freqFilter,
  onChangeFreqFilter,
  comparisonMethod,
  onChangeComparisonMethod,
  startYear,
  endYear,
  onChangeStartYear,
  onChangeEndYear,
  onApplyPresetYears,
  onCompare,
  onSwap,
  onClear,
  onSelectPreset,
  activePresetId,
  loading,
  isDirty,
  validationError,
}) {
  const { t } = useLanguage();
  const activePreset = useMemo(
    () => COMPARISON_PRESETS.find((p) => p.id === activePresetId) || null,
    [activePresetId]
  );

  return (
    <section className="space-y-4">
      {/* Global Control Strip */}
      <div className="bg-card rounded-2xl border border-soft-olive p-4 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
                Geography
              </label>
              <select
                value={regionCode}
                onChange={(e) => onChangeRegion(e.target.value)}
                className="text-xs font-mono bg-warm-white border border-soft-olive rounded-xl px-3 py-1.5 text-charcoal outline-none focus:border-olive-600"
                aria-label="Select Geography"
              >
                {regionOptions.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({r.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
                Frequency
              </label>
              <select
                value={freqFilter}
                onChange={(e) => onChangeFreqFilter(e.target.value)}
                className="text-xs font-mono bg-warm-white border border-soft-olive rounded-xl px-3 py-1.5 text-charcoal outline-none focus:border-olive-600"
                aria-label="Filter Frequency"
              >
                <option value="ALL">All Frequencies (Auto)</option>
                <option value="A">Annual (A)</option>
                <option value="Q">Quarterly (Q)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
                Comparison Method
              </label>
              <select
                value={comparisonMethod}
                onChange={(e) => onChangeComparisonMethod(e.target.value)}
                className="text-xs font-mono bg-warm-white border border-soft-olive rounded-xl px-3 py-1.5 text-charcoal outline-none focus:border-olive-600"
                aria-label="Comparison Method"
              >
                <option value="actual">Actual Values (Dual / Shared Y)</option>
                <option value="indexed">Indexed Trajectory (Base = 100)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
                Common Historical Window
              </label>
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                <Calendar className="w-3.5 h-3.5 text-olive-700 shrink-0" />
                {[
                  { label: 'All Common', s: '', e: '' },
                  { label: 'Post-2014', s: '2014', e: '' },
                  { label: '15Y', s: '2010', e: '2025' },
                  { label: '10Y', s: '2015', e: '2025' },
                  { label: '5Y', s: '2020', e: '2025' },
                ].map((win) => {
                  const active = startYear === win.s && endYear === win.e;
                  return (
                    <button
                      key={win.label}
                      type="button"
                      onClick={() => onApplyPresetYears(win.s, win.e)}
                      className={`px-2 py-1 rounded-lg text-[10px] border transition ${
                        active
                          ? 'bg-olive-800 text-white border-olive-800'
                          : 'bg-warm-white text-muted-grey border-soft-olive hover:bg-pale-olive hover:text-charcoal'
                      }`}
                    >
                      {win.label}
                    </button>
                  );
                })}
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="Start Yr"
                  value={startYear}
                  onChange={(e) => onChangeStartYear(e.target.value.replace(/\D/g, ''))}
                  className="w-[74px] px-2 py-1 rounded-lg border border-soft-olive bg-warm-white text-charcoal text-[11px] outline-none"
                  aria-label="Start year filter"
                />
                <span className="text-muted-grey">–</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="End Yr"
                  value={endYear}
                  onChange={(e) => onChangeEndYear(e.target.value.replace(/\D/g, ''))}
                  className="w-[74px] px-2 py-1 rounded-lg border border-soft-olive bg-warm-white text-charcoal text-[11px] outline-none"
                  aria-label="End year filter"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onCompare}
              disabled={loading}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-mono font-semibold transition shadow-2xs ${
                isDirty
                  ? 'bg-olive-900 hover:bg-deep-olive text-white ring-2 ring-amber-400/70'
                  : 'bg-olive-800 hover:bg-olive-900 text-white disabled:opacity-50'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>{loading ? t('common.loading') : t('panels.compareNow')}</span>
            </button>
            <button
              type="button"
              onClick={onSwap}
              disabled={!indicatorACode || !indicatorBCode || loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-soft-olive bg-warm-white hover:bg-pale-olive disabled:opacity-45 text-xs font-mono font-semibold text-charcoal transition"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-olive-700" />
              <span>{t('panels.swapIndicators')}</span>
            </button>
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-soft-olive bg-warm-white hover:bg-pale-olive text-xs font-mono font-semibold text-muted-grey hover:text-charcoal transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('panels.clear')}</span>
            </button>
          </div>
        </div>

        {/* Explicit Validation / Stale-Draft Banner */}
        {validationError && (
          <div
            role="alert"
            className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs font-sans text-red-900 flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}
        {!validationError && isDirty && (
          <div className="p-3 rounded-xl border border-amber-300 bg-amber-50/75 text-xs font-sans text-amber-950 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Draft parameters changed — previous stale output has been invalidated. Click{' '}
                <strong>Run Compare</strong> to execute a verified comparison from PostgreSQL.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Indicator A & Indicator B Dual Picker Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SearchableIndicatorPicker
          label="Indicator A"
          accentClass="text-olive-800 bg-pale-olive border-soft-olive"
          selectedCode={indicatorACode}
          indicators={indicators}
          onSelect={onChangeIndicatorA}
          otherCode={indicatorBCode}
          regionCode={regionCode}
          freqFilter={freqFilter}
        />
        <SearchableIndicatorPicker
          label="Indicator B"
          accentClass="text-amber-900 bg-amber-50 border-amber-200"
          selectedCode={indicatorBCode}
          indicators={indicators}
          onSelect={onChangeIndicatorB}
          otherCode={indicatorACode}
          regionCode={regionCode}
          freqFilter={freqFilter}
        />
      </div>

      {/* Suggested Verified Macroeconomic Comparisons */}
      <div className="bg-card rounded-2xl border border-soft-olive p-4 space-y-2.5">
        <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
          <Sparkles className="w-3.5 h-3.5 text-olive-700" />
          <span>SUGGESTED MACROECONOMIC COMPARISONS (VERIFIED DATASETS ONLY)</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {COMPARISON_PRESETS.map((preset) => {
            const isSelected = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono border transition flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-olive-800 text-white border-olive-800 shadow-2xs'
                    : 'bg-warm-white text-charcoal border-soft-olive hover:bg-pale-olive'
                }`}
              >
                <span>{preset.label}</span>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : preset.statusTone === 'live'
                        ? 'bg-pale-olive text-olive-800'
                        : 'bg-amber-50 text-amber-900'
                  }`}
                >
                  {preset.statusTag}
                </span>
              </button>
            );
          })}
        </div>
        {activePreset?.note && (
          <div className="text-[11px] font-sans text-muted-grey flex items-start gap-1.5 pt-1">
            <Info className="w-3.5 h-3.5 text-olive-700 shrink-0 mt-0.5" />
            <span>{activePreset.note}</span>
          </div>
        )}
      </div>
    </section>
  );
}
