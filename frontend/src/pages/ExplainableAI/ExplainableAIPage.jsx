import React, { useEffect, useState } from 'react';
import { Cpu, ShieldAlert, RefreshCw, Info } from 'lucide-react';
import MlService from '../../services/mlService';
import { NoDataNotice } from '../../components/common/ProvenanceMetaBar';

export default function ExplainableAIPage() {
  const [models, setModels] = useState([]);
  const [selectedIndicator, setSelectedIndicator] = useState('');
  const [selectedForecastId, setSelectedForecastId] = useState('');
  const [forecasts, setForecasts] = useState([]);
  const [explanation, setExplanation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    MlService.listModels({ region_code: 'IND' })
      .then(async (res) => {
        if (!active) return;
        const mList = res.models || [];
        setModels(mList);
        if (mList.length > 0) {
          const uniqueInds = [...new Set(mList.map((m) => m.target_indicator_code))];
          let chosenInd = uniqueInds[0];
          let chosenForecasts = [];
          for (const indCode of uniqueInds) {
            const fRes = await MlService.listForecasts({ indicator_code: indCode, region_code: 'IND' });
            const fList = fRes.forecasts || [];
            if (fList.length > 0) {
              chosenInd = indCode;
              chosenForecasts = fList;
              break;
            }
          }
          if (!active) return;
          setSelectedIndicator(chosenInd);
          setForecasts(chosenForecasts);
          if (chosenForecasts.length > 0) {
            setSelectedForecastId(chosenForecasts[0].forecast_id);
          }
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load model list.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedForecastId) {
      setExplanation(null);
      return;
    }
    let active = true;
    MlService.getExplanation(selectedForecastId)
      .then((res) => {
        if (active) setExplanation(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load explanation.');
      });
    return () => {
      active = false;
    };
  }, [selectedForecastId]);

  const selectIndicatorForecasts = async (indCode) => {
    setSelectedIndicator(indCode);
    setError('');
    try {
      const fRes = await MlService.listForecasts({ indicator_code: indCode, region_code: 'IND' });
      const fList = fRes.forecasts || [];
      setForecasts(fList);
      setSelectedForecastId(fList[0]?.forecast_id || '');
    } catch (err) {
      setError(err.message || 'Unable to load forecasts for selected indicator.');
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-soft-olive">
        <div>
          <div className="flex items-center space-x-2 text-[10px] font-mono font-bold uppercase tracking-wider text-olive-700">
            <Cpu className="w-3.5 h-3.5" />
            <span>MODEL EXPLAINABILITY & FEATURE ATTRIBUTIONS</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-deep-olive mt-1">
            Explainable AI (SHAP & Additive Lag Attributions)
          </h1>
          <p className="text-xs text-muted-grey mt-0.5 font-sans">
            Displays exact feature contributions persisted for evaluated/deployed models, or explicitly notes when explainability is unsupported.
          </p>
        </div>
      </div>

      {/* Mandatory Causality Guardrail */}
      <div className="p-4 rounded-2xl bg-warm-white border border-soft-olive flex items-start space-x-3 text-xs">
        <ShieldAlert className="w-5 h-5 text-olive-800 shrink-0 mt-0.5" />
        <div className="text-muted-grey leading-relaxed">
          <strong className="text-deep-olive font-serif">Mandatory Epistemic Warning:</strong>{' '}
          SHAP values and permutation importances explain how a statistical or machine-learning model mathematically weighted historical features. They <strong>never</strong> establish real-world economic causation.
        </div>
      </div>

      {loading ? (
        <div className="p-8 rounded-2xl border border-soft-olive bg-card text-center text-xs font-mono text-muted-grey flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-olive-700" />
          <span>Loading persisted model explanations...</span>
        </div>
      ) : error ? (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      ) : models.length === 0 ? (
        <NoDataNotice message="No evaluated or deployed forecasting models are persisted yet." />
      ) : (
        <div className="space-y-5">
          <div className="bg-card rounded-2xl border border-soft-olive p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
                Filter Indicator Targets
              </label>
              <select
                value={selectedIndicator}
                onChange={(e) => selectIndicatorForecasts(e.target.value)}
                className="w-full text-xs font-mono bg-warm-white border border-soft-olive rounded-xl px-3 py-2"
              >
                {[...new Set(models.map((m) => m.target_indicator_code))].map((code) => (
                  <option key={code} value={code}>{code}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-olive-800 mb-1">
                Select Model Prediction
              </label>
              <select
                value={selectedForecastId}
                onChange={(e) => setSelectedForecastId(e.target.value)}
                className="w-full text-xs font-mono bg-warm-white border border-soft-olive rounded-xl px-3 py-2"
              >
                {forecasts.map((f) => (
                  <option key={f.forecast_id} value={f.forecast_id}>
                    {f.model_name} ({f.forecast_reference_start.slice(0, 4)}) — {f.point_forecast} [{f.lifecycle_state}]
                  </option>
                ))}
              </select>
            </div>
          </div>

          {explanation && (
            <div className="bg-card rounded-3xl border border-soft-olive p-5 sm:p-7 space-y-5 shadow-xs">
              <div className="pb-3 border-b border-soft-olive flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-mono font-bold uppercase text-olive-800">
                    {explanation.model_code} • {explanation.model_family}
                  </div>
                  <h2 className="text-xl font-bold font-serif text-deep-olive">
                    {explanation.supported
                      ? (explanation.attributions?.method || 'Feature Attribution Breakdown')
                      : 'Explainability Status'}
                  </h2>
                </div>
                {explanation.base_value !== null && (
                  <div className="text-xs font-mono text-charcoal">
                    Base Value: <strong>{explanation.base_value}</strong>
                  </div>
                )}
              </div>

              {!explanation.supported ? (
                <NoDataNotice
                  message={explanation.attributions?.reason || 'SHAP is unsupported for this model.'}
                  detail={explanation.attributions?.causality_disclaimer}
                />
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    {(explanation.attributions?.local_contributions || []).map((c, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-pale-olive/50 border border-soft-olive flex items-center justify-between text-xs font-mono">
                        <div>
                          <span className="font-bold text-charcoal">{c.feature}</span>{' '}
                          <span className="text-muted-grey">(input={c.feature_value})</span>
                        </div>
                        <span className={`font-bold ${c.shap_value >= 0 ? 'text-olive-800' : 'text-callout-amber-text'}`}>
                          {c.shap_value >= 0 ? `+${c.shap_value}` : c.shap_value} ({c.direction})
                        </span>
                      </div>
                    ))}
                  </div>

                  {explanation.attributions?.contributing_historical_observations?.length > 0 && (
                    <div className="text-xs font-mono space-y-1.5">
                      <div className="text-[10px] font-bold uppercase text-olive-800">
                        Contributing Historical Observations
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {explanation.attributions.contributing_historical_observations.map((h, i) => (
                          <span key={i} className="px-2.5 py-1 rounded-lg bg-warm-white border border-soft-olive text-[11px]">
                            {h.role}: {h.period} = {h.value}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {explanation.attributions?.limitations?.length > 0 && (
                    <div className="p-3 rounded-xl border border-dashed border-olive-300 bg-warm-white text-[11px] text-muted-grey space-y-1">
                      <div className="font-mono font-bold text-[10px] uppercase text-olive-800 flex items-center gap-1">
                        <Info className="w-3.5 h-3.5" /> Limitations & Attribution Scope
                      </div>
                      {explanation.attributions.limitations.map((l, i) => (
                        <div key={i}>• {l}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
