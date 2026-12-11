/**
 * Admin Console API Service (Statistics, User/Role/Status Management, Audit Logs).
 */

import { apiRequest } from './httpClient';

const ADMIN_BASE = '/api/v1/admin';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const AdminService = {
  async getStats() {
    return apiRequest(`${ADMIN_BASE}/stats`);
  },

  async listUsers(params = {}) {
    return apiRequest(`${ADMIN_BASE}/users${buildQuery(params)}`);
  },

  async getUserDetail(userId) {
    return apiRequest(`${ADMIN_BASE}/users/${encodeURIComponent(userId)}`);
  },

  async updateUserStatus(userId, { status, reason }) {
    return apiRequest(`${ADMIN_BASE}/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
  },

  async updateUserRoles(userId, { roles, reason }) {
    return apiRequest(`${ADMIN_BASE}/users/${encodeURIComponent(userId)}/roles`, {
      method: 'PATCH',
      body: JSON.stringify({ roles, reason }),
    });
  },

  async listAuditEvents(params = {}) {
    return apiRequest(`${ADMIN_BASE}/audit-events${buildQuery(params)}`);
  },

  async listEtlJobs(params = {}) {
    return apiRequest(`${ADMIN_BASE}/etl/jobs${buildQuery(params)}`);
  },

  async getEtlJobDetail(jobId) {
    return apiRequest(`${ADMIN_BASE}/etl/jobs/${encodeURIComponent(jobId)}`);
  },

  async retryEtlJob(jobId) {
    return apiRequest(`${ADMIN_BASE}/etl/jobs/${encodeURIComponent(jobId)}/retry`, {
      method: 'POST',
    });
  },

  async listEtlDatasets(params = {}) {
    return apiRequest(`${ADMIN_BASE}/etl/datasets${buildQuery(params)}`);
  },

  async listQualityResults(params = {}) {
    return apiRequest(`${ADMIN_BASE}/etl/quality-results${buildQuery(params)}`);
  },

  async listQuarantined(params = {}) {
    return apiRequest(`${ADMIN_BASE}/etl/quarantined${buildQuery(params)}`);
  },

  async getQuarantinedDetail(stagingId) {
    return apiRequest(`${ADMIN_BASE}/etl/quarantined/${encodeURIComponent(stagingId)}`);
  },

  async reviewQuarantined(stagingId, { decision, explanation }) {
    return apiRequest(`${ADMIN_BASE}/etl/quarantined/${encodeURIComponent(stagingId)}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, explanation }),
    });
  },

  async listMlModels() {
    return apiRequest(`${ADMIN_BASE}/ml/models`);
  },

  async trainMlModel(payload) {
    return apiRequest(`${ADMIN_BASE}/ml/training-jobs`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async approveMlModel(modelId, payload) {
    return apiRequest(`${ADMIN_BASE}/ml/models/${encodeURIComponent(modelId)}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deployMlModel(modelId) {
    return apiRequest(`${ADMIN_BASE}/ml/models/${encodeURIComponent(modelId)}/deploy`, {
      method: 'POST',
    });
  },

  async retireMlModel(modelId, payload) {
    return apiRequest(`${ADMIN_BASE}/ml/models/${encodeURIComponent(modelId)}/retire`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getMlValidationReport(modelId) {
    return apiRequest(`${ADMIN_BASE}/ml/models/${encodeURIComponent(modelId)}/validation-report`);
  },

  async getSystemMonitoring() {
    return apiRequest(`${ADMIN_BASE}/system/monitoring`);
  },
};

export default AdminService;
