/**
 * Public Economic Intelligence Service (/api/v1/economy/*).
 * Fetches verified official macroeconomic observations, analytics, transmission, claims, and provenance.
 */

import { apiRequest } from './httpClient';

const ECONOMY_BASE = '/api/v1/economy';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((v) => {
        if (v !== undefined && v !== null && v !== '') {
          qs.append(key, String(v));
        }
      });
    } else if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  });
  const s = qs.toString();
  return s ? `?${s}` : '';
}

export const EconomyService = {
  async listIndicators(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/indicators${buildQuery(params)}`);
  },

  async getIndicatorDetail(code, params = {}) {
    return apiRequest(`${ECONOMY_BASE}/indicators/${encodeURIComponent(code)}${buildQuery(params)}`);
  },

  async getIndicatorObservations(code, params = {}) {
    return apiRequest(
      `${ECONOMY_BASE}/indicators/${encodeURIComponent(code)}/observations${buildQuery(params)}`
    );
  },

  async getIndicatorTrend(code, params = {}) {
    return apiRequest(
      `${ECONOMY_BASE}/indicators/${encodeURIComponent(code)}/trend${buildQuery(params)}`
    );
  },

  async compareIndicators(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/indicators/compare${buildQuery(params)}`);
  },

  async getIndicatorRelationship(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/indicators/relationship${buildQuery(params)}`);
  },

  async getLevelComparison(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/indicators/levels${buildQuery(params)}`);
  },

  async getGdpAnalysis(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/gdp${buildQuery(params)}`);
  },

  async getInflationAnalysis(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/inflation${buildQuery(params)}`);
  },

  async getPopulationAnalysis(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/population${buildQuery(params)}`);
  },

  async getRegionalAnalysis(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/regional${buildQuery(params)}`);
  },

  async getRegionalHotspots(regionCode = null) {
    const qs = regionCode ? `?region_code=${encodeURIComponent(regionCode)}` : '';
    return apiRequest(`${ECONOMY_BASE}/regional/hotspots${qs}`);
  },

  async getRegionalStateProfile(regionCode) {
    return apiRequest(`${ECONOMY_BASE}/regional/state/${encodeURIComponent(regionCode)}`);
  },

  async getRegionalDistrictProfile(regionCode, districtName) {
    return apiRequest(
      `${ECONOMY_BASE}/regional/district/${encodeURIComponent(regionCode)}/${encodeURIComponent(districtName)}`
    );
  },

  async getTransmission(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/transmission${buildQuery(params)}`);
  },

  async getTransmissionCatalog(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/transmission/catalog${buildQuery(params)}`);
  },

  async analyzeTransmission(params = {}, fetchOptions = {}) {
    return apiRequest(`${ECONOMY_BASE}/transmission/analyze${buildQuery(params)}`, fetchOptions);
  },

  async listClaims() {
    return apiRequest(`${ECONOMY_BASE}/claims`);
  },

  async getClaimDetail(claimId, params = {}, fetchOptions = {}) {
    return apiRequest(`${ECONOMY_BASE}/claims/${encodeURIComponent(claimId)}${buildQuery(params)}`, fetchOptions);
  },

  async evaluateClaim(claimText, params = {}, fetchOptions = {}) {
    return apiRequest(`${ECONOMY_BASE}/claims/evaluate${buildQuery({ q: claimText, ...params })}`, fetchOptions);
  },

  async listSources() {
    return apiRequest(`${ECONOMY_BASE}/sources`);
  },

  async getProvenance(observationId) {
    return apiRequest(`${ECONOMY_BASE}/provenance/${encodeURIComponent(observationId)}`);
  },

  async getDataCoverage(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/coverage${buildQuery(params)}`);
  },

  async getIndicatorVintages(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/vintages${buildQuery(params)}`);
  },

  async getIntelligenceDomains(params = {}) {
    return apiRequest(`${ECONOMY_BASE}/intelligence-domains${buildQuery(params)}`);
  },
};

export default EconomyService;
