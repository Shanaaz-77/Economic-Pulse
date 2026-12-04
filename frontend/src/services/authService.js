/**
 * Authentication, Verification, Session, and Recovery API Service.
 */

import { apiRequest, setMemoryCsrfToken } from './httpClient';

const AUTH_BASE = '/api/v1/auth';

export const AuthService = {
  async getSession() {
    return apiRequest(`${AUTH_BASE}/session`);
  },

  async getMe() {
    return apiRequest(`${AUTH_BASE}/me`);
  },

  async register({ full_name, email, password }) {
    return apiRequest(`${AUTH_BASE}/register`, {
      method: 'POST',
      body: JSON.stringify({ full_name, email, password }),
    });
  },

  async verifyEmail(token, email = '') {
    const payload = email ? { token, email } : { token };
    return apiRequest(`${AUTH_BASE}/verify-email`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async resendVerification(email) {
    return apiRequest(`${AUTH_BASE}/resend-verification`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async login({ email, password }) {
    return apiRequest(`${AUTH_BASE}/login`, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  async logout() {
    try {
      return await apiRequest(`${AUTH_BASE}/logout`, { method: 'POST' });
    } finally {
      setMemoryCsrfToken(null);
    }
  },

  async logoutAll() {
    try {
      return await apiRequest(`${AUTH_BASE}/logout-all`, { method: 'POST' });
    } finally {
      setMemoryCsrfToken(null);
    }
  },

  async listSessions() {
    return apiRequest(`${AUTH_BASE}/sessions`);
  },

  async changePassword({ current_password, new_password }) {
    return apiRequest(`${AUTH_BASE}/change-password`, {
      method: 'POST',
      body: JSON.stringify({ current_password, new_password }),
    });
  },

  async forgotPassword(email) {
    return apiRequest(`${AUTH_BASE}/forgot-password`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async resetPassword({ token, new_password }) {
    return apiRequest(`${AUTH_BASE}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ token, new_password }),
    });
  },
};

export default AuthService;
