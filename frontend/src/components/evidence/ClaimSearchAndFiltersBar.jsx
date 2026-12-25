import React from 'react';
import { Calendar, Globe2, Play, RotateCcw, Search, Sparkles } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

const QUICK_EXAMPLES = [
  "India's inflation has continuously increased over the last five years.",
  "India's inflation remained within the RBI target band (2% to 6%) from 2018 to 2025.",
  "India's real GDP growth was continuously positive over the last six years.",
  "India's GDP growth declined during 2020.",
  "India's central government debt increased as a share of GDP.",
  "State-level per-capita income differences widened across Indian states from 2016-17 to 2023-24.",
  "India's real GDP growth exceeded United States GDP growth over the last five years.",
  "Crude oil price changes caused changes in India's import share of GDP.",
  "India became the world's third-largest economy by GDP.",
];

export default function ClaimSearchAndFiltersBar({
  customClaim,
  onChangeClaim,
  regionCode,
  onChangeRegion,
  regionOptions,
  startYear,
  endYear,
  onChangeStartYear,
  onChangeEndYear,
  onEvaluate,
  onClear,
  onSelectExample,
  loading,
  isDirty,
  validationError,
}) {
  const { t } = useLanguage();
  return (
    <section className="bg-card rounded-3xl border border-soft-olive p-4 sm:p-6 shadow-xs space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onEvaluate();
        }}
        className="space-y-3"
      >
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted-grey absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={customClaim}
              onChange={(e) => onChangeClaim(e.target.value)}
              placeholder={t('panels.claimInputPlaceholder')}
              aria-label={t('panels.claimInputPlaceholder')}
              className="w-full text-xs sm:text-sm bg-warm-white border border-soft-olive rounded-xl pl-10 pr-3 py-2.5 text-charcoal outline-none focus:border-olive-700"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={loading}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-mono font-semibold transition shadow-2xs ${
                isDirty
                  ? 'bg-olive-900 hover:bg-deep-olive text-white ring-2 ring-amber-400/70'
                  : 'bg-sidebar-olive hover:bg-olive-800 text-white disabled:opacity-50'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>{loading ? t('panels.evaluating') : isDirty ? t('panels.reEvaluateClaim') : t('panels.evaluateClaim')}</span>
            </button>
            <button
              type="button"
              onClick={onClear}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-soft-olive bg-warm-white hover:bg-pale-olive text-xs font-mono font-semibold text-charcoal disabled:opacity-45"
            >
              <RotateCcw className="w-3.5 h-3.5 text-olive-700" />
              <span>{t('panels.clear')}</span>
            </button>
          </div>
        </div>

        {/* Interactive Exploration Overrides */}
        <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-soft-olive/70 text-xs font-mono">
          <div>
            <label className="flex items-center gap-1 text-[10px] font-bold uppercase text-olive-800 mb-1">
              <Globe2 className="w-3 h-3" />
              <span>{t('panels.geographyScope')}</span>
            </label>
            <select
              value={regionCode}
              onChange={(e) => onChangeRegion(e.target.value)}
              aria-label="Claim Geography Scope"
              className="text-xs bg-warm-white border border-soft-olive rounded-xl px-2.5 py-1.5 text-charcoal outline-none"
            >
              <option value="AUTO">Auto-Detect from Claim</option>
              {regionOptions.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name} ({r.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex items-center gap-1 text-[10px] font-bold uppercase text-olive-800 mb-1">
              <Calendar className="w-3 h-3" />
              <span>Historical Period Override</span>
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="Start Yr"
                value={startYear}
                onChange={(e) => onChangeStartYear(e.target.value.replace(/\D/g, ''))}
                aria-label="Claim start year"
                className="w-[78px] px-2.5 py-1.5 rounded-xl border border-soft-olive bg-warm-white text-xs outline-none"
              />
              <span className="text-muted-grey">–</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="End Yr"
                value={endYear}
                onChange={(e) => onChangeEndYear(e.target.value.replace(/\D/g, ''))}
                aria-label="Claim end year"
                className="w-[78px] px-2.5 py-1.5 rounded-xl border border-soft-olive bg-warm-white text-xs outline-none"
              />
            </div>
          </div>
        </div>
      </form>

      {validationError && (
        <div role="alert" className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-900">
          {validationError}
        </div>
      )}

      {!validationError && isDirty && (
        <div className="p-3 rounded-xl border border-amber-300 bg-amber-50/75 text-xs text-amber-950">
          Claim text or exploration parameters changed — stale evaluation cleared. Click <strong>Re-Evaluate Claim</strong> to verify against official observations.
        </div>
      )}

      {/* Selectable Example Claims */}
      <div className="space-y-1.5 pt-1">
        <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase text-olive-800">
          <Sparkles className="w-3 h-3 text-olive-700" />
          <span>Example Claims (Trend, Threshold, Comparative, Disparity, Causal &amp; Ranking Safeguards)</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => onSelectExample(ex)}
              className="text-left px-2.5 py-1 rounded-lg border border-soft-olive bg-warm-white hover:bg-pale-olive text-[11px] font-sans text-charcoal transition"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
