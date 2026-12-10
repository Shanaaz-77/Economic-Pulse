/**
 * Frontend API Service for the Macroeconomic Scenario Laboratory (/api/v1/scenarios/*).
 */

import { apiRequest } from './httpClient';

const SCENARIOS_BASE = '/api/v1/scenarios';

export const ScenarioService = {
  async getCatalog(regionCode = 'IND') {
    const qs = regionCode ? `?region_code=${encodeURIComponent(regionCode)}` : '';
    return apiRequest(`${SCENARIOS_BASE}/catalog${qs}`);
  },

  async evaluateScenario(payload) {
    return apiRequest(`${SCENARIOS_BASE}/evaluate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async compareScenarios(scenarioA, scenarioB) {
    return apiRequest(`${SCENARIOS_BASE}/compare`, {
      method: 'POST',
      body: JSON.stringify({ scenario_a: scenarioA, scenario_b: scenarioB }),
    });
  },

  async generateResearchBrief(payload) {
    return apiRequest(`${SCENARIOS_BASE}/brief`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async downloadResearchBriefPdf(payload) {
    const res = await fetch(`${SCENARIOS_BASE}/brief/pdf`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/pdf',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`PDF export failed with status ${res.status}`);
    }
    const blob = await res.blob();
    const safeCode = String(payload?.scenario_code || 'scenario').replace(/[^a-zA-Z0-9_-]/g, '_');
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `economic_pulse_${safeCode}_brief.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
    return { downloaded: true, size: blob.size };
  },

  async listSaved() {
    return apiRequest(`${SCENARIOS_BASE}/saved`);
  },

  async saveScenario(payload) {
    return apiRequest(`${SCENARIOS_BASE}/saved`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async renameSavedScenario(id, scenarioName) {
    return apiRequest(`${SCENARIOS_BASE}/saved/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ scenario_name: scenarioName }),
    });
  },

  async duplicateSavedScenario(id) {
    return apiRequest(`${SCENARIOS_BASE}/saved/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
    });
  },

  async deleteSavedScenario(id) {
    return apiRequest(`${SCENARIOS_BASE}/saved/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};

export default ScenarioService;
