import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  ChevronDown,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

const TRANSFORMS = [
  { id: 'level', label: 'Raw Level' },
  { id: 'pct_change', label: '% Change (Period)' },
  { id: 'yoy_growth', label: 'YoY Growth (%)' },
  { id: 'diff', label: 'First Difference (Δ)' },
  { id: 'index_100', label: 'Index (Start = 100)' },
];

const LAGS = [-4, -3, -2, -1, 0, 1, 2, 3, 4];

function SearchableSeriesDropdown({
  label,
  accentCls,
  selectedCode,
  indicators,
  onSelect,
  otherCode,
  freqFilter,
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');

  const selected = useMemo(
    () => indicators.find((i) => i.indicator_code === selectedCode) || null,
    [indicators, selectedCode]
  );

  const otherSelected = useMemo(
    () => indicators.find((i) => i.indicator_code === otherCode) || null,
    [indicators, otherCode]
  );

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return indicators
      .filter((ind) => {
        if (freqFilter && freqFilter !== 'ALL' && ind.freq_code !== freqFilter) return false;
        if (!query) return true;
        return (
          ind.title.toLowerCase().includes(query) ||
          ind.short_label.toLowerCase().includes(query) ||
          ind.indicator_code.toLowerCase().includes(query) ||
          ind.domain_category.toLowerCase().includes(query) ||
          ind.institution_name.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const ac = otherSelected ? Number(a.freq_code === otherSelected.freq_code) : 1;
        const bc = otherSelected ? Number(b.freq_code === otherSelected.freq_code) : 1;
        if (bc !== ac) return bc - ac;
        return b.observation_count - a.observation_count;
      });
  }, [indicators, q, freqFilter, otherSelected]);

  return (
    <div className="bg-card rounded-2xl border border-soft-olive p-4 space-y-2.5 relative">
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${accentCls}`}>
          {label}
        </span>
        {selected && (
          <span className="text-[10px] font-mono text-muted-grey">
            {selected.observation_count} obs · {selected.earliest_period}–{selected.latest_period}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="w-full text-left px-3 py-2 rounded-xl border border-soft-olive bg-warm-white hover:border-olive-600 transition flex items-center justify-between gap-2"
        aria-label={`Choose ${label}`}
      >
        <div className="min-w-0">
          <div className="text-sm font-bold font-serif text-deep-olive truncate">
            {selected ? selected.short_label : `Select ${label}...`}
          </div>
          <div className="text-[10px] font-mono text-muted-grey truncate">
            {selected
              ? `${selected.frequency_name} • ${selected.unit_symbol} • ${selected.dataset_code}`
              : 'Search verified indicators'}
          </div>
        </div>
        <ChevronDown className={`w-4 h-4 text-olive-700 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-3 right-3 top-[106px] z-30 bg-card border border-soft-olive rounded-2xl shadow-xl p-3 space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted-grey absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search title, code, dataset, or unit..."
              className="w-full text-xs bg-warm-white border border-soft-olive rounded-xl pl-8 pr-3 py-2 outline-none focus:border-olive-600"
              autoFocus
            />
          </div>
          <div className="max-h-60 overflow-y-auto custom-scrollbar divide-y divide-soft-olive/50">
            {filtered.length === 0 ? (
              <div className="p-3 text-xs font-mono text-muted-grey">No matching indicators found.</div>
            ) : (
              filtered.map((ind) => {
                const isOther = ind.indicator_code === otherCode;
                const mismatch = otherSelected && ind.freq_code !== otherSelected.freq_code;
                return (
                  <button
                    key={ind.indicator_code}
                    type="button"
                    disabled={isOther}
                    onClick={() => {
                      onSelect(ind.indicator_code);
                      setOpen(false);
                      setQ('');
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg transition ${
                      ind.indicator_code === selectedCode
                        ? 'bg-pale-olive text-deep-olive'
                        : isOther
                          ? 'opacity-45 cursor-not-allowed'
                          : 'hover:bg-pale-olive/60 text-charcoal'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="font-bold uppercase text-olive-700">
                        {ind.source_layer === 'OFFICIAL_MONTHLY_PROVIDER' ? 'Official Monthly' : ind.domain_category} · {ind.freq_code}
                      </span>
                      <span className={mismatch ? 'text-amber-800 font-semibold' : 'text-olive-800'}>
                        {mismatch ? `Mismatch (${ind.freq_code}≠${otherSelected.freq_code})` : `${ind.observation_count} obs`}
                      </span>
                    </div>
                    <div className="text-xs font-serif font-bold truncate mt-0.5">{ind.title}</div>
                    <div className="text-[10px] font-mono text-muted-grey truncate">
                      {ind.unit_symbol} • {ind.earliest_period} to {ind.latest_period}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function RelationshipExplorerBar({
  templates,
  indicators,
  regionOptions,
  activeTemplateCode,
  onSelectTemplate,
  regionCode,
  onChangeRegion,
  indicatorA,
  indicatorB,
  onChangeIndicatorA,
  onChangeIndicatorB,
  transformA,
  transformB,
  onChangeTransformA,
  onChangeTransformB,
  freqFilter,
  onChangeFreqFilter,
  startYear,
  endYear,
  onChangeStartYear,
  onChangeEndYear,
  lagPeriods,
  onChangeLag,
  onExecute,
  onSwap,
  loading,
  isDirty,
  validationError,
}) {
  const { t } = useLanguage();
  return (
    <section className="space-y-4">
      {/* Curated Official Relationship Templates Strip */}
      <div className="bg-card rounded-2xl border border-soft-olive p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-800">
            <Sparkles className="w-3.5 h-3.5 text-olive-700" />
            <span>PREDEFINED MACROECONOMIC TRANSMISSION TEMPLATES (VERIFIED DATASETS)</span>
          </div>
          <span className="text-[10px] font-mono text-muted-grey">Click any template to load paired analysis</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {templates.map((tpl) => {
            const active = activeTemplateCode === tpl.template_code;
            return (
              <button
                key={tpl.template_code}
                type="button"
                onClick={() => onSelectTemplate(tpl)}
                className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between gap-1 ${
                  active
                    ? 'bg-olive-800 text-white border-olive-800 shadow-2xs'
                    : 'bg-warm-white text-charcoal border-soft-olive hover:bg-pale-olive/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[9px] font-mono uppercase">
                  <span className={active ? 'text-olive-200 font-bold' : 'text-olive-700 font-bold'}>
                    {tpl.category}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded ${active ? 'bg-white/20 text-white' : 'bg-pale-olive text-olive-800'}`}>
                    {tpl.default_frequency === 'M' ? 'Monthly' : 'Annual'} · Lag {tpl.default_lag >= 0 ? `+${tpl.default_lag}` : tpl.default_lag}
                  </span>
                </div>
                <div className="text-xs font-serif font-bold leading-snug">{tpl.title}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Explorer Controls */}
      <div className="bg-card rounded-2xl border border-soft-olive p-4 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <SearchableSeriesDropdown
              label="Indicator A (First Variable)"
              accentCls="text-olive-800 bg-pale-olive border-soft-olive"
              selectedCode={indicatorA}
              indicators={indicators}
              onSelect={onChangeIndicatorA}
              otherCode={indicatorB}
              freqFilter={freqFilter}
            />
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-[10px] uppercase font-bold text-muted-grey shrink-0">Transform A:</span>
              <select
                value={transformA}
                onChange={(e) => onChangeTransformA(e.target.value)}
                aria-label="Transformation for Indicator A"
                className="flex-1 text-xs bg-warm-white border border-soft-olive rounded-xl px-2.5 py-1.5 text-charcoal outline-none"
              >
                {TRANSFORMS.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <SearchableSeriesDropdown
              label="Indicator B (Second Variable)"
              accentCls="text-amber-900 bg-amber-50 border-amber-200"
              selectedCode={indicatorB}
              indicators={indicators}
              onSelect={onChangeIndicatorB}
              otherCode={indicatorA}
              freqFilter={freqFilter}
            />
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-[10px] uppercase font-bold text-muted-grey shrink-0">Transform B:</span>
              <select
                value={transformB}
                onChange={(e) => onChangeTransformB(e.target.value)}
                aria-label="Transformation for Indicator B"
                className="flex-1 text-xs bg-warm-white border border-soft-olive rounded-xl px-2.5 py-1.5 text-charcoal outline-none"
              >
                {TRANSFORMS.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Filter & Lag Action Row */}
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3 pt-2 border-t border-soft-olive">
          <div className="flex flex-wrap items-end gap-3 text-xs font-mono">
            <div>
              <label className="block text-[10px] font-bold uppercase text-olive-800 mb-1">Geography</label>
              <select
                value={regionCode}
                onChange={(e) => onChangeRegion(e.target.value)}
                aria-label="Transmission Geography"
                className="text-xs bg-warm-white border border-soft-olive rounded-xl px-2.5 py-1.5 text-charcoal outline-none"
              >
                {regionOptions.map((r) => (
                  <option key={r.code} value={r.code}>{r.name} ({r.code})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-olive-800 mb-1">Frequency Filter</label>
              <select
                value={freqFilter}
                onChange={(e) => onChangeFreqFilter(e.target.value)}
                aria-label="Transmission Frequency Filter"
                className="text-xs bg-warm-white border border-soft-olive rounded-xl px-2.5 py-1.5 text-charcoal outline-none"
              >
                <option value="ALL">All Compatible (Auto)</option>
                <option value="M">Monthly (M)</option>
                <option value="A">Annual (A)</option>
                <option value="Q">Quarterly (Q)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-olive-800 mb-1">Lag / Lead Horizon</label>
              <select
                value={lagPeriods}
                onChange={(e) => onChangeLag(Number(e.target.value))}
                aria-label="Lag Horizon"
                className="text-xs bg-warm-white border border-soft-olive rounded-xl px-2.5 py-1.5 text-charcoal outline-none"
              >
                {LAGS.map((k) => (
                  <option key={k} value={k}>
                    {k === 0
                      ? 'Contemporaneous (Lag 0)'
                      : k > 0
                        ? `A leads B (+${k} periods)`
                        : `B leads A (${Math.abs(k)} periods)`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-olive-800 mb-1">Date Range</label>
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-olive-700 shrink-0" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="Start Yr"
                  value={startYear}
                  onChange={(e) => onChangeStartYear(e.target.value.replace(/\D/g, ''))}
                  aria-label="Transmission start year"
                  className="w-[74px] px-2 py-1.5 rounded-lg border border-soft-olive bg-warm-white text-xs outline-none"
                />
                <span className="text-muted-grey">–</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="End Yr"
                  value={endYear}
                  onChange={(e) => onChangeEndYear(e.target.value.replace(/\D/g, ''))}
                  aria-label="Transmission end year"
                  className="w-[74px] px-2 py-1.5 rounded-lg border border-soft-olive bg-warm-white text-xs outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExecute}
              disabled={loading}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-mono font-semibold transition shadow-2xs ${
                isDirty
                  ? 'bg-olive-900 hover:bg-deep-olive text-white ring-2 ring-amber-400/70'
                  : 'bg-olive-800 hover:bg-olive-900 text-white disabled:opacity-50'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>{loading ? t('common.loading') : t('relationships.runAnalysis')}</span>
            </button>
            <button
              type="button"
              onClick={onSwap}
              disabled={!indicatorA || !indicatorB || loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-soft-olive bg-warm-white hover:bg-pale-olive text-xs font-mono font-semibold text-charcoal disabled:opacity-45"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-olive-700" />
              <span>{t('panels.swapIndicators')}</span>
            </button>
          </div>
        </div>

        {validationError && (
          <div role="alert" className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}
        {!validationError && isDirty && (
          <div className="p-3 rounded-xl border border-amber-300 bg-amber-50/75 text-xs text-amber-950">
            Parameters changed — stale output cleared. Click <strong>Run Analysis</strong> to compute verified paired statistics and charts.
          </div>
        )}
      </div>
    </section>
  );
}
