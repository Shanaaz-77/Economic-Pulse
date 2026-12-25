/**
 * API service for the RBAC-protected Economic Pulse RAG AI Assistant.
 */

import { apiRequest } from './httpClient';

const QA_BASE = '/api/v1/qa';

export const QaService = {
  async getSuggestions(language = 'en') {
    const lang = ['en', 'hi', 'te'].includes(language) ? language : 'en';
    return apiRequest(`${QA_BASE}/suggestions?language=${lang}`);
  },

  async ask(question, language = 'en') {
    const lang = ['en', 'hi', 'te'].includes(language) ? language : 'en';
    return apiRequest(`${QA_BASE}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question, language: lang }),
    });
  },
};

export default QaService;
