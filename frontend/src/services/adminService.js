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
};

export default AdminService;
