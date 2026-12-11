/**
 * Frontend ML, Forecasting, Backtesting, XAI & Scenario API Client (/api/v1/ml/*).
 */

import { apiRequest } from './httpClient';

const ML_BASE = '/api/v1/ml';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      qs.set(k, String(v));
    }
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export const MlService = {
  async listModels(params = {}) {
    return apiRequest(`${ML_BASE}/models${buildQuery(params)}`);
  },

  async getModelDetail(modelId) {
    return apiRequest(`${ML_BASE}/models/${encodeURIComponent(modelId)}`);
  },

  async getModelMetrics(modelId) {
    return apiRequest(`${ML_BASE}/models/${encodeURIComponent(modelId)}/metrics`);
  },

  async listForecasts(params = {}) {
    return apiRequest(`${ML_BASE}/forecasts${buildQuery(params)}`);
  },

  async compareForecasts(params = {}) {
    return apiRequest(`${ML_BASE}/forecasts/compare${buildQuery(params)}`);
  },

  async getExplanation(forecastId) {
    return apiRequest(`${ML_BASE}/explanations/${encodeURIComponent(forecastId)}`);
  },

  async listBacktests(params = {}) {
    return apiRequest(`${ML_BASE}/backtests${buildQuery(params)}`);
  },

  async listScenarios() {
    return apiRequest(`${ML_BASE}/scenarios`);
  },

  async evaluateScenarioPreview(params = {}) {
    return apiRequest(`${ML_BASE}/scenarios/evaluate${buildQuery(params)}`);
  },

  async runAndSaveScenario(payload) {
    return apiRequest(`${ML_BASE}/scenarios`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getGovernanceMonitoring() {
    return apiRequest(`${ML_BASE}/governance/monitoring`);
  },
};

export default MlService;
