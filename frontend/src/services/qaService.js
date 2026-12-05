/**
 * API service for the RBAC-protected Economic Pulse RAG AI Assistant.
 */

import { apiRequest } from './httpClient';

const QA_BASE = '/api/v1/qa';

export const QaService = {
  async getSuggestions() {
    return apiRequest(`${QA_BASE}/suggestions`);
  },

  async ask(question) {
    return apiRequest(`${QA_BASE}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    });
  },
};

export default QaService;
