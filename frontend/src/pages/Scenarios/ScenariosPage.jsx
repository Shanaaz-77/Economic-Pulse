import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Sliders, ShieldAlert, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import ScenarioService from '../../services/scenarioService';
import ScenarioConfigPanel from '../../components/scenarios/ScenarioConfigPanel';
import ScenarioResultsWorkspace from '../../components/scenarios/ScenarioResultsWorkspace';
import ScenarioComparatorPanel from '../../components/scenarios/ScenarioComparatorPanel';
import SavedScenariosWorkspace from '../../components/scenarios/SavedScenariosWorkspace';

export default function ScenariosPage() {
  const { isAuthenticated, openAuthModal } = useAuth();

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [categories, setCategories] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [indicatorOptions, setIndicatorOptions] = useState([]);
  const [savedScenarios, setSavedScenarios] = useState([]);
  const [disclaimer, setDisclaimer] = useState('');

  // Configuration state
  const [activeCategory, setActiveCategory] = useState('all');
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [selectedCode, setSelectedCode] = useState('brent_oil_cpi_shock');
  const [customDriver, setCustomDriver] = useState('WB_GFCF_PCT_GDP');
  const [customTarget, setCustomTarget] = useState('WB_GDP_GROWTH_PCT');
  const [secondaryTargets, setSecondaryTargets] = useState([]);
  const [shockValue, setShockValue] = useState(15.0);
  const [shockUnit, setShockUnit] = useState('%');
  const [shockProfile, setShockProfile] = useState('sustained');
  const [durationPeriods, setDurationPeriods] = useState(4);
  const [lagPeriods, setLagPeriods] = useState(1);
  const [horizonPeriods, setHorizonPeriods] = useState(6);
  const [extraShocks, setExtraShocks] = useState([]);
  const [selectedPolicies, setSelectedPolicies] = useState([]);
  const [scenarioName, setScenarioName] = useState('');

  // Result, brief & comparison state
  const [result, setResult] = useState(null);
  const [researchBrief, setResearchBrief] = useState(null);
  const [isStale, setIsStale] = useState(false);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [slotA, setSlotA] = useState(null);
  const [slotB, setSlotB] = useState(null);
  const [comparisonData, setComparisonData] = useState(null);
  const [comparing, setComparing] = useState(false);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.scenario_code === selectedCode) || null,
    [templates, selectedCode]
  );

  const primaryDriverCode = isCustomMode ? customDriver : activeTemplate?.driver_indicator_code || 'FRED_BRENT_CRUDE_M';

  const buildPayload = useCallback(() => {
    const shocksPackage =
      extraShocks.length > 0
        ? [
            {
              driver_indicator_code: primaryDriverCode,
              shock_value: Number(shockValue),
              shock_unit: shockUnit,
              lag_periods: Number(lagPeriods),
            },
            ...extraShocks.map((es) => ({
              driver_indicator_code: es.driver_indicator_code,
              shock_value: Number(es.shock_value),
              shock_unit: es.shock_unit,
              lag_periods: Number(es.lag_periods || 0),
            })),
          ]
        : null;

    if (isCustomMode) {
      return {
        scenario_code: 'custom_experiment',
        custom_driver_code: customDriver,
        custom_target_code: customTarget,
        secondary_target_codes: secondaryTargets,
        shocks: shocksPackage,
        selected_policy_codes: selectedPolicies.length ? selectedPolicies : null,
        region_code: 'IND',
        shock_value: Number(shockValue),
        shock_unit: shockUnit,
        shock_profile: shockProfile,
        duration_periods: Number(durationPeriods),
        lag_periods: Number(lagPeriods),
        horizon_periods: Number(horizonPeriods),
        scenario_name: scenarioName.trim() || null,
      };
    }
    return {
      scenario_code: selectedCode,
      shocks: shocksPackage,
      selected_policy_codes: selectedPolicies.length ? selectedPolicies : null,
      region_code: 'IND',
      shock_value: Number(shockValue),
      shock_unit: shockUnit,
      shock_profile: shockProfile,
      duration_periods: Number(durationPeriods),
      lag_periods: Number(lagPeriods),
      horizon_periods: Number(horizonPeriods),
      scenario_name: scenarioName.trim() || null,
    };
  }, [
    isCustomMode,
    customDriver,
    customTarget,
    secondaryTargets,
    selectedCode,
    primaryDriverCode,
    extraShocks,
    selectedPolicies,
    shockValue,
    shockUnit,
    shockProfile,
    durationPeriods,
    lagPeriods,
    horizonPeriods,
    scenarioName,
  ]);

  const loadCatalogAndInitial = useCallback(async () => {
    setCatalogLoading(true);
    setError('');
    try {
      const data = await ScenarioService.getCatalog('IND');
      setCategories(data.categories || []);
      setTemplates(data.templates || []);
      setIndicatorOptions(data.indicator_options || []);
      setSavedScenarios(data.saved_scenarios || []);
      setDisclaimer(data.data_disclaimer || '');

      const avail = (data.templates || []).find((t) => t.availability_status === 'AVAILABLE');
      if (avail) {
        setSelectedCode(avail.scenario_code);
        setShockValue(avail.default_shock_value);
        setShockUnit(avail.default_shock_unit);
        setDurationPeriods(avail.default_duration_periods);
        setLagPeriods(avail.default_lag_periods);
        try {
          const initialRes = await ScenarioService.evaluateScenario({
            scenario_code: avail.scenario_code,
            region_code: 'IND',
            shock_value: avail.default_shock_value,
            shock_unit: avail.default_shock_unit,
            shock_profile: 'sustained',
            duration_periods: avail.default_duration_periods,
            lag_periods: avail.default_lag_periods,
            horizon_periods: 6,
          });
          setResult(initialRes);
          setIsStale(false);
        } catch {
          // Non-fatal
        }
      }
    } catch (err) {
      setError(err.message || 'Unable to load Macroeconomic Scenario Laboratory.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalogAndInitial();
  }, [loadCatalogAndInitial, isAuthenticated]);

  const markEdited = () => {
    setIsStale(true);
    setResearchBrief(null);
    setNotice('');
  };

  const handleSelectCategory = (catCode) => {
    setActiveCategory(catCode);
    setIsCustomMode(catCode === 'custom_experiment');
    setExtraShocks([]);
    if (catCode === 'custom_experiment') {
      const drv = indicatorOptions.find((o) => o.indicator_code === customDriver) || indicatorOptions[0];
      if (drv) {
        setCustomDriver(drv.indicator_code);
        const compatible = indicatorOptions.find(
          (o) => o.freq_code === drv.freq_code && o.indicator_code !== drv.indicator_code
        );
        if (compatible) setCustomTarget(compatible.indicator_code);
        setShockUnit((drv.allowed_shock_units && drv.allowed_shock_units[0]) || '%');
        setShockValue(drv.unit_family === 'rate_pct' ? 1.0 : 10.0);
      }
    }
    markEdited();
  };

  const handleSelectTemplate = (tpl) => {
    setIsCustomMode(false);
    setSelectedCode(tpl.scenario_code);
    setShockValue(tpl.default_shock_value);
    setShockUnit(tpl.default_shock_unit);
    setDurationPeriods(tpl.default_duration_periods);
    setLagPeriods(tpl.default_lag_periods);
    setExtraShocks([]);
    setScenarioName('');
    setResult(null);
    setResearchBrief(null);
    setIsStale(false);
    setError('');
    setNotice('');
  };

  const handleChangeCustomDriver = (newCode) => {
    setCustomDriver(newCode);
    setExtraShocks([]);
    const drv = indicatorOptions.find((o) => o.indicator_code === newCode);
    if (drv) {
      if (!drv.allowed_shock_units?.includes(shockUnit)) {
        setShockUnit(drv.allowed_shock_units?.[0] || '%');
      }
      const compatible = indicatorOptions.filter(
        (o) => o.freq_code === drv.freq_code && o.indicator_code !== drv.indicator_code
      );
      if (!compatible.some((o) => o.indicator_code === customTarget) && compatible[0]) {
        setCustomTarget(compatible[0].indicator_code);
      }
      setSecondaryTargets([]);
    }
    markEdited();
  };

  const handleAddExtraShock = (freqCode) => {
    const used = new Set([primaryDriverCode, ...extraShocks.map((s) => s.driver_indicator_code)]);
    const cand = indicatorOptions.find((o) => o.freq_code === freqCode && !used.has(o.indicator_code));
    if (!cand) return;
    setExtraShocks((prev) => [
      ...prev,
      {
        driver_indicator_code: cand.indicator_code,
        shock_value: cand.unit_family === 'rate_pct' ? 1.0 : 5.0,
        shock_unit: cand.allowed_shock_units?.[0] || '%',
        lag_periods: 0,
      },
    ]);
    markEdited();
  };

  const handleUpdateExtraShock = (idx, patch) => {
    setExtraShocks((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
    markEdited();
  };

  const handleRemoveExtraShock = (idx) => {
    setExtraShocks((prev) => prev.filter((_, i) => i !== idx));
    markEdited();
  };

  const handleToggleSecondary = (code) => {
    setSecondaryTargets((prev) => {
      if (prev.includes(code)) return prev.filter((c) => c !== code);
      if (prev.length >= 2) return [prev[1], code];
      return [...prev, code];
    });
    markEdited();
  };

  const handleTogglePolicy = (policyCode) => {
    setSelectedPolicies((prev) =>
      prev.includes(policyCode) ? prev.filter((c) => c !== policyCode) : [...prev, policyCode]
    );
    setResearchBrief(null);
  };

  const handleEvaluate = async () => {
    setRunning(true);
    setError('');
    setNotice('');
    setResearchBrief(null);
    try {
      const out = await ScenarioService.evaluateScenario(buildPayload());
      setResult(out);
      setIsStale(false);
    } catch (err) {
      setError(err.message || 'Scenario simulation failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleSave = async () => {
    if (!isAuthenticated) {
      openAuthModal('login', {
        message: 'Sign in to save, rename, duplicate, and revisit scenarios in your personal workspace.',
      });
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const out = await ScenarioService.saveScenario(buildPayload());
      setResult(out);
      setIsStale(false);
      setNotice(`Saved scenario "${out.title}" to your PostgreSQL workspace.`);
      const refreshed = await ScenarioService.listSaved();
      setSavedScenarios(refreshed || []);
    } catch (err) {
      setError(err.message || 'Unable to save scenario.');
    } finally {
      setSaving(false);
    }
  };

  const handleReopenSaved = (item) => {
    const inputs = item.shock_inputs || {};
    const outcome = item.outcome_payload || {};
    if (inputs.custom_driver_code && inputs.custom_target_code) {
      setIsCustomMode(true);
      setActiveCategory('custom_experiment');
      setCustomDriver(inputs.custom_driver_code);
      setCustomTarget(inputs.custom_target_code);
      setSecondaryTargets(inputs.secondary_target_codes || []);
    } else if (inputs.scenario_code) {
      setIsCustomMode(false);
      setSelectedCode(inputs.scenario_code);
    }
    if (inputs.shock_value !== undefined) setShockValue(inputs.shock_value);
    if (inputs.shock_unit) setShockUnit(inputs.shock_unit);
    if (inputs.shock_profile) setShockProfile(inputs.shock_profile);
    if (inputs.duration_periods) setDurationPeriods(inputs.duration_periods);
    if (inputs.lag_periods !== undefined) setLagPeriods(inputs.lag_periods);
    if (inputs.horizon_periods) setHorizonPeriods(inputs.horizon_periods);
    if (Array.isArray(inputs.shocks) && inputs.shocks.length > 1) {
      setExtraShocks(inputs.shocks.slice(1));
    } else {
      setExtraShocks([]);
    }
    setSelectedPolicies(inputs.selected_policy_codes || []);
    setScenarioName(item.scenario_name || '');
    setResearchBrief(null);
    if (outcome.primary_impact) {
      setResult({ ...outcome, title: item.scenario_name || outcome.title });
      setIsStale(false);
    }
    setNotice(`Reopened saved scenario "${item.scenario_name}".`);
  };

  const handleRenameSaved = async (id, newName) => {
    try {
      const updated = await ScenarioService.renameSavedScenario(id, newName);
      setSavedScenarios((prev) => prev.map((s) => (s.id === id ? updated : s)));
      setNotice(`Renamed scenario to "${updated.scenario_name}".`);
    } catch (err) {
      setError(err.message || 'Failed to rename scenario.');
    }
  };

  const handleDuplicateSaved = async (id) => {
    try {
      const dup = await ScenarioService.duplicateSavedScenario(id);
      setSavedScenarios((prev) => [dup, ...prev]);
      setNotice(`Duplicated scenario as "${dup.scenario_name}".`);
    } catch (err) {
      setError(err.message || 'Failed to duplicate scenario.');
    }
  };

  const handleDeleteSaved = async (id) => {
    try {
      await ScenarioService.deleteSavedScenario(id);
      setSavedScenarios((prev) => prev.filter((s) => s.id !== id));
      setNotice('Deleted saved scenario from workspace.');
    } catch (err) {
      setError(err.message || 'Failed to delete scenario.');
    }
  };

  const handleSetCompareSlot = (slotKey, scenarioRes) => {
    setComparisonData(null);
    if (slotKey === 'A') setSlotA(scenarioRes);
    else setSlotB(scenarioRes);
  };

  const toComparePayload = (s) => ({
    scenario_code: s.scenario_code,
    custom_driver_code: s.shock_input?.custom_driver_code || null,
    custom_target_code: s.shock_input?.custom_target_code || null,
    secondary_target_codes: s.shock_input?.secondary_target_codes || null,
    shocks: s.shock_input?.shocks || null,
    selected_policy_codes: s.shock_input?.selected_policy_codes || null,
    region_code: s.region_code || 'IND',
    shock_value: Number(s.shock_input?.shock_value ?? 10),
    shock_unit: s.shock_input?.shock_unit || '%',
    shock_profile: s.shock_input?.shock_profile || 'sustained',
    duration_periods: Number(s.shock_input?.duration_periods ?? 4),
    lag_periods: Number(s.shock_input?.lag_periods ?? 0),
    horizon_periods: Number(s.shock_input?.horizon_periods ?? 6),
    scenario_name: s.title,
  });

  const handleRunCompare = async () => {
    if (!slotA || !slotB) return;
    setComparing(true);
    setError('');
    try {
      const cmp = await ScenarioService.compareScenarios(toComparePayload(slotA), toComparePayload(slotB));
      setComparisonData(cmp);
    } catch (err) {
      setError(err.message || 'Scenario comparison failed.');
    } finally {
      setComparing(false);
    }
  };

  const currentPayload = buildPayload();

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <Sliders className="w-3.5 h-3.5" />
            <span>ECONOMIC PULSE SCENARIO LAB • UNDERSTAND THE ECONOMY. EXPLORE THE TRADE-OFFS.</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Macroeconomic Scenario Laboratory
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans max-w-3xl">
            Construct single or multi-shock counterfactual experiments, inspect interactive transmission mechanisms and sectoral exposures, compare non-ranked policy trade-offs, cross-check against historical crisis episodes, and export traceable 12-section PDF briefs.
          </p>
        </div>
      </div>

      {/* Explicit Boundary Banner */}
      <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive flex items-start space-x-3 text-xs">
        <ShieldAlert className="w-5 h-5 text-olive-800 shrink-0 mt-0.5" />
        <div className="text-muted-grey leading-relaxed">
          <strong className="text-deep-olive font-serif">Distinction of Analytical Evidence:</strong>{' '}
          {disclaimer ||
            'Scenario outputs reflect conditional linear sensitivities evaluated strictly from aligned historical series. Baseline anchors are observed official figures; counterfactual trajectories are hypothetical and do not predict future outcomes or establish causality.'}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
          <span>{notice}</span>
        </div>
      )}

      {catalogLoading ? (
        <div className="p-10 rounded-3xl border border-soft-olive bg-card text-center text-xs font-mono text-muted-grey flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
          <span>Loading Macroeconomic Scenario Laboratory & verifying PostgreSQL coverage...</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-5">
              <ScenarioConfigPanel
                categories={categories}
                templates={templates}
                indicatorOptions={indicatorOptions}
                activeCategory={activeCategory}
                onSelectCategory={handleSelectCategory}
                selectedCode={selectedCode}
                onSelectTemplate={handleSelectTemplate}
                isCustomMode={isCustomMode}
                customDriver={customDriver}
                onChangeCustomDriver={handleChangeCustomDriver}
                customTarget={customTarget}
                onChangeCustomTarget={(val) => {
                  setCustomTarget(val);
                  markEdited();
                }}
                secondaryTargets={secondaryTargets}
                onToggleSecondaryTarget={handleToggleSecondary}
                shockValue={shockValue}
                onChangeShockValue={(val) => {
                  setShockValue(val);
                  markEdited();
                }}
                shockUnit={shockUnit}
                onChangeShockUnit={(val) => {
                  setShockUnit(val);
                  markEdited();
                }}
                shockProfile={shockProfile}
                onChangeShockProfile={(val) => {
                  setShockProfile(val);
                  markEdited();
                }}
                durationPeriods={durationPeriods}
                onChangeDurationPeriods={(val) => {
                  setDurationPeriods(val);
                  markEdited();
                }}
                lagPeriods={lagPeriods}
                onChangeLagPeriods={(val) => {
                  setLagPeriods(val);
                  markEdited();
                }}
                horizonPeriods={horizonPeriods}
                onChangeHorizonPeriods={(val) => {
                  setHorizonPeriods(val);
                  markEdited();
                }}
                extraShocks={extraShocks}
                onAddExtraShock={handleAddExtraShock}
                onUpdateExtraShock={handleUpdateExtraShock}
                onRemoveExtraShock={handleRemoveExtraShock}
                scenarioName={scenarioName}
                onChangeScenarioName={setScenarioName}
                onEvaluate={handleEvaluate}
                onSave={handleSave}
                running={running}
                saving={saving}
                isAuthenticated={isAuthenticated}
                onOpenLoginHint={() =>
                  openAuthModal('login', {
                    message: 'Sign in to save, rename, duplicate, and revisit scenarios in your personal workspace.',
                  })
                }
              />
            </div>

            <div className="xl:col-span-7 space-y-6">
              <ScenarioResultsWorkspace
                result={result}
                isStale={isStale}
                onSetCompareSlot={handleSetCompareSlot}
                selectedPolicies={selectedPolicies}
                onTogglePolicy={handleTogglePolicy}
                payloadForBrief={currentPayload}
                researchBrief={researchBrief}
                onBriefLoaded={setResearchBrief}
              />

              <ScenarioComparatorPanel
                slotA={slotA}
                slotB={slotB}
                comparisonData={comparisonData}
                comparing={comparing}
                onRunCompare={handleRunCompare}
                onClearSlot={(k) => {
                  setComparisonData(null);
                  if (k === 'A') setSlotA(null);
                  else setSlotB(null);
                }}
              />
            </div>
          </div>

          <SavedScenariosWorkspace
            isAuthenticated={isAuthenticated}
            savedScenarios={savedScenarios}
            onReopen={handleReopenSaved}
            onRename={handleRenameSaved}
            onDuplicate={handleDuplicateSaved}
            onDelete={handleDeleteSaved}
            onCompareAsB={(item) => {
              const outcome = item.outcome_payload || {};
              if (outcome.primary_impact) {
                setSlotB({ ...outcome, title: item.scenario_name });
                setComparisonData(null);
                setNotice(`Loaded "${item.scenario_name}" into Scenario B comparator slot.`);
              }
            }}
          />
        </>
      )}
    </div>
  );
}
