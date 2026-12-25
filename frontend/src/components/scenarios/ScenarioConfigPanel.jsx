import React, { useMemo, useState } from 'react';
import {
  Sliders,
  Play,
  BookmarkPlus,
  Lock,
  CheckCircle2,
  Search,
  AlertTriangle,
  Sparkles,
  Plus,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

export default function ScenarioConfigPanel({
  categories = [],
  templates = [],
  indicatorOptions = [],
  activeCategory,
  onSelectCategory,
  selectedCode,
  onSelectTemplate,
  isCustomMode,
  customDriver,
  onChangeCustomDriver,
  customTarget,
  onChangeCustomTarget,
  secondaryTargets = [],
  onToggleSecondaryTarget,
  shockValue,
  onChangeShockValue,
  shockUnit,
  onChangeShockUnit,
  shockProfile,
  onChangeShockProfile,
  durationPeriods,
  onChangeDurationPeriods,
  lagPeriods,
  onChangeLagPeriods,
  horizonPeriods,
  onChangeHorizonPeriods,
  extraShocks = [],
  onAddExtraShock,
  onUpdateExtraShock,
  onRemoveExtraShock,
  scenarioName,
  onChangeScenarioName,
  onEvaluate,
  onSave,
  running,
  saving,
  isAuthenticated,
  onOpenLoginHint,
}) {
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return templates.filter((t) => {
      const catMatch = !activeCategory || activeCategory === 'all' || t.category_code === activeCategory;
      const textMatch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.driver_indicator_code.toLowerCase().includes(q) ||
        t.target_indicator_code.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [templates, activeCategory, searchQuery]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.scenario_code === selectedCode) || null,
    [templates, selectedCode]
  );

  const driverOption = useMemo(
    () =>
      indicatorOptions.find(
        (o) => o.indicator_code === (isCustomMode ? customDriver : activeTemplate?.driver_indicator_code)
      ) || null,
    [indicatorOptions, isCustomMode, customDriver, activeTemplate]
  );

  const sameFreqOptions = useMemo(() => {
    if (!driverOption) return indicatorOptions;
    return indicatorOptions.filter(
      (o) => o.freq_code === driverOption.freq_code && o.indicator_code !== driverOption.indicator_code
    );
  }, [indicatorOptions, driverOption]);

  const allowedUnits = useMemo(() => {
    if (isCustomMode && driverOption) return driverOption.allowed_shock_units || ['%', 'abs'];
    if (activeTemplate) return activeTemplate.allowed_shock_units || ['%'];
    return ['%', 'pp', 'bps', 'abs'];
  }, [isCustomMode, driverOption, activeTemplate]);

  const sliderMin = isCustomMode
    ? shockUnit === 'bps'
      ? -300
      : -25
    : activeTemplate?.min_shock_bound ?? -25;
  const sliderMax = isCustomMode
    ? shockUnit === 'bps'
      ? 300
      : 25
    : activeTemplate?.max_shock_bound ?? 25;
  const sliderStep = shockUnit === 'bps' ? 25 : 0.5;
  const freqLabel = driverOption?.freq_code === 'M' ? 'Months' : 'Years';

  return (
    <div className="space-y-4">
      {/* Category Pills */}
      <div className="bg-card rounded-3xl border border-soft-olive p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5" />
            <span>1. Select Scenario Category & Experiment</span>
          </div>
          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-muted-grey absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter scenarios..."
              aria-label="Filter scenario templates"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-soft-olive bg-warm-white focus:outline-none focus:border-olive-600"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-semibold border transition ${
              activeCategory === 'all'
                ? 'bg-olive-800 text-white border-olive-800'
                : 'bg-warm-white text-charcoal border-soft-olive hover:border-olive-500'
            }`}
          >
            All ({templates.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.category_code}
              type="button"
              onClick={() => onSelectCategory(cat.category_code)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-mono font-semibold border transition flex items-center gap-1.5 ${
                activeCategory === cat.category_code
                  ? 'bg-olive-800 text-white border-olive-800'
                  : 'bg-warm-white text-charcoal border-soft-olive hover:border-olive-500'
              }`}
            >
              <span>{cat.category_label}</span>
              <span className="opacity-75 text-[10px]">
                ({cat.available_count}
                {cat.unavailable_count > 0 ? `+${cat.unavailable_count} gated` : ''})
              </span>
            </button>
          ))}
        </div>

        {/* Custom Experiment Builder OR Template Library */}
        {activeCategory === 'custom_experiment' || isCustomMode ? (
          <div className="p-4 rounded-2xl bg-pale-olive/50 border border-olive-300 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold font-serif text-deep-olive flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-olive-700" />
                Custom Official Indicator Shock Builder
              </span>
              <span className="text-[10px] font-mono text-olive-800 bg-white px-2 py-0.5 rounded-lg border border-soft-olive">
                Frequency-Safe Matching
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 text-xs">
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
                  Shock Driver Indicator (X)
                </label>
                <select
                  value={customDriver}
                  onChange={(e) => onChangeCustomDriver(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-soft-olive bg-warm-white text-xs font-sans"
                >
                  {indicatorOptions.map((opt) => (
                    <option key={opt.indicator_code} value={opt.indicator_code}>
                      [{opt.freq_code}] {opt.title} ({opt.unit_symbol}) — Latest: {opt.latest_value}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
                  Primary Target Indicator (Y, {driverOption?.freq_code || 'Same'} Frequency)
                </label>
                <select
                  value={customTarget}
                  onChange={(e) => onChangeCustomTarget(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-soft-olive bg-warm-white text-xs font-sans"
                >
                  {sameFreqOptions.map((opt) => (
                    <option key={opt.indicator_code} value={opt.indicator_code}>
                      [{opt.freq_code}] {opt.title} ({opt.unit_symbol})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {filteredTemplates.map((tpl) => {
              const isSelected = !isCustomMode && selectedCode === tpl.scenario_code;
              const isAvail = tpl.availability_status === 'AVAILABLE';
              return (
                <button
                  key={tpl.scenario_code}
                  type="button"
                  onClick={() => onSelectTemplate(tpl)}
                  className={`w-full text-left p-3 rounded-2xl border transition ${
                    isSelected
                      ? 'bg-pale-olive border-olive-700 shadow-xs'
                      : 'bg-warm-white border-soft-olive hover:border-olive-400'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-bold font-serif text-charcoal leading-snug">
                      {tpl.title}
                    </div>
                    {isAvail ? (
                      <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[9px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        READY
                      </span>
                    ) : (
                      <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[9px] font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        <Lock className="w-2.5 h-2.5" />
                        GATED
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-grey mt-1 line-clamp-2">{tpl.description}</div>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[10px] font-mono text-olive-800">
                    <span className="px-1.5 py-0.5 rounded bg-white border border-soft-olive">
                      {tpl.default_frequency === 'M' ? 'Monthly' : 'Annual'}
                    </span>
                    <span>
                      {tpl.driver_indicator_code} → {tpl.target_indicator_code}
                    </span>
                  </div>
                </button>
              );
            })}
            {filteredTemplates.length === 0 && (
              <div className="p-4 text-center text-xs text-muted-grey font-mono">
                No scenario templates match "{searchQuery}".
              </div>
            )}
          </div>
        )}
      </div>

      {/* Shock Parameters & Simulation Controls */}
      <div className="bg-card rounded-3xl border border-soft-olive p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-olive-800">
            2. Configure Hypothetical Shock Parameters
          </div>
          {driverOption && (
            <span className="text-[10px] font-mono text-olive-900 bg-pale-olive px-2 py-0.5 rounded-lg border border-soft-olive">
              Official Observed Baseline: {driverOption.latest_value} {driverOption.unit_symbol} ({driverOption.latest_period})
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5 text-[9px] font-mono uppercase">
          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
            Baseline: Official Observed
          </span>
          <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200">
            Magnitude: User-Defined Assumption
          </span>
          <span className="px-2 py-0.5 rounded bg-warm-white text-muted-grey border border-soft-olive">
            Timing/Profile: Model Parameter
          </span>
        </div>

        {activeTemplate && activeTemplate.availability_status !== 'AVAILABLE' && !isCustomMode && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <div className="font-semibold">Official Domestic Dataset Not Yet Onboarded</div>
              <div className="text-[11px] mt-0.5">
                Missing series: {activeTemplate.missing_sources.join(', ')}. Evaluating this template will transparently return a blocked audit notice without fabricating synthetic values.
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
              Shock Magnitude
            </label>
            <input
              type="number"
              step={sliderStep}
              value={shockValue}
              onChange={(e) => onChangeShockValue(e.target.value)}
              aria-label="Shock magnitude"
              className="w-full px-3 py-2 rounded-xl border border-soft-olive bg-warm-white font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
              Shock Unit (Type-Safe)
            </label>
            <select
              value={shockUnit}
              onChange={(e) => onChangeShockUnit(e.target.value)}
              aria-label="Shock unit"
              className="w-full px-3 py-2 rounded-xl border border-soft-olive bg-warm-white font-mono text-xs"
            >
              {allowedUnits.map((u) => (
                <option key={u} value={u}>
                  {u === 'pp'
                    ? 'pp (Percentage Points)'
                    : u === 'bps'
                    ? 'bps (Basis Points: 100 bps = 1 pp)'
                    : u === '%'
                    ? '% (Relative % Change from Baseline)'
                    : `abs (${driverOption?.unit_symbol || 'Absolute Units'})`}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <input
            type="range"
            min={sliderMin}
            max={sliderMax}
            step={sliderStep}
            value={Number(shockValue) || 0}
            onChange={(e) => onChangeShockValue(e.target.value)}
            aria-label="Shock magnitude slider"
            className="w-full accent-olive-800 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] font-mono text-muted-grey">
            <span>
              {sliderMin} {shockUnit}
            </span>
            <span>0</span>
            <span>
              +{sliderMax} {shockUnit}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div>
            <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
              Profile
            </label>
            <select
              value={shockProfile}
              onChange={(e) => onChangeShockProfile(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border border-soft-olive bg-warm-white font-mono text-xs"
            >
              <option value="sustained">Sustained</option>
              <option value="temporary">Temporary</option>
              <option value="tapered">Tapered</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
              Duration ({freqLabel})
            </label>
            <input
              type="number"
              min={1}
              max={8}
              value={durationPeriods}
              onChange={(e) => onChangeDurationPeriods(Number(e.target.value))}
              className="w-full px-2.5 py-2 rounded-xl border border-soft-olive bg-warm-white font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
              Lag ({freqLabel})
            </label>
            <input
              type="number"
              min={0}
              max={6}
              value={lagPeriods}
              onChange={(e) => onChangeLagPeriods(Number(e.target.value))}
              className="w-full px-2.5 py-2 rounded-xl border border-soft-olive bg-warm-white font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
              Horizon
            </label>
            <input
              type="number"
              min={2}
              max={8}
              value={horizonPeriods}
              onChange={(e) => onChangeHorizonPeriods(Number(e.target.value))}
              className="w-full px-2.5 py-2 rounded-xl border border-soft-olive bg-warm-white font-mono text-xs"
            />
          </div>
        </div>

        {/* Simultaneous Multi-Shock Builder */}
        {driverOption && sameFreqOptions.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-warm-white border border-soft-olive space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
                Simultaneous Shocks ({extraShocks.length} extra added • {driverOption.freq_code}-Frequency)
              </div>
              {extraShocks.length < 3 && (
                <button
                  type="button"
                  onClick={() => onAddExtraShock && onAddExtraShock(driverOption.freq_code)}
                  className="px-2.5 py-1 rounded-xl bg-pale-olive border border-olive-600 text-olive-900 text-[10px] font-mono font-bold inline-flex items-center gap-1 hover:bg-olive-100"
                >
                  <Plus className="w-3 h-3" /> Add Simultaneous Shock
                </button>
              )}
            </div>

            {extraShocks.length > 0 ? (
              <div className="space-y-2">
                {extraShocks.map((es, idx) => {
                  const eOpt = indicatorOptions.find((o) => o.indicator_code === es.driver_indicator_code);
                  const eUnits = eOpt?.allowed_shock_units || ['%', 'abs'];
                  return (
                    <div key={idx} className="p-2.5 rounded-xl bg-card border border-soft-olive grid grid-cols-1 sm:grid-cols-12 gap-2 items-end text-xs">
                      <div className="sm:col-span-5">
                        <label className="block text-[9px] font-mono uppercase text-muted-grey mb-0.5">
                          Extra Driver #{idx + 1}
                        </label>
                        <select
                          value={es.driver_indicator_code}
                          onChange={(e) => {
                            const nextOpt = indicatorOptions.find((o) => o.indicator_code === e.target.value);
                            onUpdateExtraShock(idx, {
                              driver_indicator_code: e.target.value,
                              shock_unit: nextOpt?.allowed_shock_units?.[0] || '%',
                            });
                          }}
                          className="w-full px-2 py-1.5 rounded-lg border border-soft-olive bg-warm-white text-[11px]"
                        >
                          {sameFreqOptions.map((o) => (
                            <option key={o.indicator_code} value={o.indicator_code}>
                              {o.indicator_code} ({o.unit_symbol})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[9px] font-mono uppercase text-muted-grey mb-0.5">Shock</label>
                        <input
                          type="number"
                          step={es.shock_unit === 'bps' ? 25 : 0.5}
                          value={es.shock_value}
                          onChange={(e) => onUpdateExtraShock(idx, { shock_value: Number(e.target.value) })}
                          className="w-full px-2 py-1.5 rounded-lg border border-soft-olive bg-warm-white font-mono text-[11px]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[9px] font-mono uppercase text-muted-grey mb-0.5">Unit / Lag</label>
                        <div className="flex gap-1">
                          <select
                            value={es.shock_unit}
                            onChange={(e) => onUpdateExtraShock(idx, { shock_unit: e.target.value })}
                            className="w-1/2 px-1.5 py-1.5 rounded-lg border border-soft-olive bg-warm-white font-mono text-[10px]"
                          >
                            {eUnits.map((u) => (
                              <option key={u} value={u}>{u}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={0}
                            max={6}
                            value={es.lag_periods}
                            onChange={(e) => onUpdateExtraShock(idx, { lag_periods: Number(e.target.value) })}
                            title="Lag periods"
                            className="w-1/2 px-1.5 py-1.5 rounded-lg border border-soft-olive bg-warm-white font-mono text-[10px]"
                          />
                        </div>
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => onRemoveExtraShock(idx)}
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50"
                          title="Remove simultaneous shock"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-[10px] text-muted-grey">
                Combine up to 4 same-frequency shocks simultaneously (e.g., Crude Oil + USD/INR + Call Rate) with per-shock lag & attribution.
              </div>
            )}
          </div>
        )}

        {/* Optional Custom Secondary Targets in Custom Mode */}
        {isCustomMode && sameFreqOptions.length > 0 && (
          <div>
            <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
              Secondary Spillover Targets (Optional, up to 2)
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {sameFreqOptions
                .filter((o) => o.indicator_code !== customTarget)
                .slice(0, 8)
                .map((o) => {
                  const active = secondaryTargets.includes(o.indicator_code);
                  return (
                    <button
                      key={o.indicator_code}
                      type="button"
                      onClick={() => onToggleSecondaryTarget(o.indicator_code)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-mono border transition ${
                        active
                          ? 'bg-olive-800 text-white border-olive-800'
                          : 'bg-warm-white text-muted-grey border-soft-olive hover:border-olive-400'
                      }`}
                    >
                      {o.indicator_code}
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        <div>
          <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
            Scenario Label (Optional, for Saving / Comparing)
          </label>
          <input
            type="text"
            value={scenarioName}
            onChange={(e) => onChangeScenarioName(e.target.value)}
            placeholder={activeTemplate ? `${activeTemplate.title} (${shockValue} ${shockUnit})` : 'Custom macro stress test'}
            className="w-full px-3 py-2 rounded-xl border border-soft-olive bg-warm-white text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            disabled={running}
            onClick={onEvaluate}
            className="flex-1 py-2.5 px-4 rounded-xl bg-olive-800 text-white text-xs font-semibold hover:bg-olive-900 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{running ? t('panels.runningSimulation') : t('panels.runSimulation')}</span>
          </button>

          {isAuthenticated ? (
            <button
              type="button"
              disabled={saving || running}
              onClick={onSave}
              className="px-4 py-2.5 rounded-xl border border-olive-700 bg-pale-olive text-olive-900 text-xs font-semibold hover:bg-olive-100 disabled:opacity-50 inline-flex items-center gap-1.5 transition"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>{saving ? t('panels.savingScenario') : t('panels.saveScenario')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenLoginHint}
              className="px-3.5 py-2.5 rounded-xl border border-soft-olive bg-warm-white text-muted-grey text-xs font-mono hover:border-olive-500 inline-flex items-center gap-1.5 transition"
              title="Sign in to persist scenarios to your workspace"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Sign in to Save</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
