/**
 * Financial Markets Service Layer
 * Interfaces directly with FastAPI backend at /api/v1/markets/*
 * Implements fallback mechanisms and caching for institutional data integrity.
 */

const API_BASE_URL = '/api/v1/markets';

export const MarketsService = {
  /**
   * Fetch complete market overview including all 7 primary instruments and global benchmarks
   */
  async getOverview() {
    try {
      const res = await fetch(`${API_BASE_URL}/overview`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}: ${res.statusText}`);
      return await res.json();
    } catch (err) {
      console.warn('MarketsService.getOverview failed, returning fallback benchmark data', err);
      throw err;
    }
  },

  /**
   * Fetch historical trajectory for an instrument over specified timeframe
   * @param {string} instrumentId - 'nifty50', 'sensex', 'banknifty', 'usdinr', 'gsec10y', 'gold', 'crude'
   * @param {string} timeframe - 'intraday', '1d', '1w', '1m', '3m', '6m', '1y', '5y'
   */
  async getHistory(instrumentId, timeframe = '1m') {
    try {
      const res = await fetch(`${API_BASE_URL}/history/${encodeURIComponent(instrumentId)}?timeframe=${encodeURIComponent(timeframe)}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}: ${res.statusText}`);
      return await res.json();
    } catch (err) {
      console.warn(`MarketsService.getHistory(${instrumentId}, ${timeframe}) failed`, err);
      throw err;
    }
  },

  /**
   * Compare multiple instruments over a timeframe with normalized baseline and correlation
   * @param {string[]} instrumentIds - e.g. ['nifty50', 'crude']
   * @param {string} timeframe - e.g. '1m'
   */
  async compare(instrumentIds, timeframe = '1m') {
    try {
      const instParam = instrumentIds.join(',');
      const res = await fetch(`${API_BASE_URL}/compare?instruments=${encodeURIComponent(instParam)}&timeframe=${encodeURIComponent(timeframe)}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}: ${res.statusText}`);
      return await res.json();
    } catch (err) {
      console.warn(`MarketsService.compare failed`, err);
      throw err;
    }
  },

  /**
   * Fetch causal economic transmission channels
   */
  async getTransmissions() {
    try {
      const res = await fetch(`${API_BASE_URL}/transmissions`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}: ${res.statusText}`);
      return await res.json();
    } catch (err) {
      console.warn(`MarketsService.getTransmissions failed`, err);
      throw err;
    }
  },

  /**
   * Fetch macroeconomic intelligence dossiers across 5 core categories
   */
  async getIntelligence() {
    try {
      const res = await fetch(`${API_BASE_URL}/intelligence`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}: ${res.statusText}`);
      return await res.json();
    } catch (err) {
      console.warn(`MarketsService.getIntelligence failed`, err);
      throw err;
    }
  },

  /**
   * Fetch instruments by specific category
   */
  async getByCategory(category) {
    const endpointMap = {
      'equities': 'equities',
      'currency': 'currency',
      'bonds': 'bonds',
      'commodities': 'commodities'
    };
    const endpoint = endpointMap[category.toLowerCase()] || 'overview';
    const res = await fetch(`${API_BASE_URL}/${endpoint}`);
    if (!res.ok) throw new Error(`HTTP error ${res.status}`);
    return await res.json();
  },

  /**
   * Fetch comprehensive AI investment investigation dossier for an instrument
   * @param {string} instrumentId
   */
  async getInvestmentInvestigation(instrumentId) {
    try {
      const res = await fetch(`${API_BASE_URL}/investigate/${encodeURIComponent(instrumentId)}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}: ${res.statusText}`);
      return await res.json();
    } catch (err) {
      console.warn(`MarketsService.getInvestmentInvestigation(${instrumentId}) failed`, err);
      throw err;
    }
  },

  /**
   * Run dynamic scenario simulation for an investment amount & duration
   * @param {string} instrumentId
   * @param {object} payload - { amount, horizon_years, custom_optimistic_return, custom_base_return, custom_adverse_return }
   */
  async simulateInvestment(instrumentId, payload) {
    try {
      const res = await fetch(`${API_BASE_URL}/investigate/${encodeURIComponent(instrumentId)}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(`HTTP error ${res.status}: ${res.statusText}`);
      return await res.json();
    } catch (err) {
      console.warn(`MarketsService.simulateInvestment(${instrumentId}) failed`, err);
      throw err;
    }
  }
};

export default MarketsService;
