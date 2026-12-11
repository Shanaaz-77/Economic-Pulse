// API and Data Service Layer
// Seamlessly delivers benchmark datasets and provides standard hooks for production API endpoints.

import { INDICATORS_DATA } from '../data/indicatorsData';
import { REGIONAL_DATA } from '../data/regionalData';
import { RELATIONSHIPS_DATA } from '../data/relationshipsData';
import { BASELINE_SCENARIO, PRESET_SCENARIOS, calculateScenarioImpact } from '../data/scenariosData';
import { XAI_DATA } from '../data/explainableAIData';
import { LEARN_DATA } from '../data/learnData';
import { ABOUT_DATA } from '../data/aboutData';
import { MarketsService } from './marketsService';

export const ApiService = {
  getIndicators: async () => Promise.resolve(INDICATORS_DATA),
  getIndicatorById: async (id) => Promise.resolve(INDICATORS_DATA.find(i => i.id === id)),
  getFinancialMarkets: async () => MarketsService.getOverview(),
  markets: MarketsService,
  getRegionalData: async () => Promise.resolve(REGIONAL_DATA),
  getStateById: async (id) => Promise.resolve(REGIONAL_DATA.states.find(s => s.id === id)),
  getRelationships: async () => Promise.resolve(RELATIONSHIPS_DATA),
  getScenarioBaseline: async () => Promise.resolve(BASELINE_SCENARIO),
  getScenarioPresets: async () => Promise.resolve(PRESET_SCENARIOS),
  simulateScenario: async (params) => Promise.resolve(calculateScenarioImpact(params)),
  getExplainableAIData: async () => Promise.resolve(XAI_DATA),
  getLearnData: async () => Promise.resolve(LEARN_DATA),
  getAboutData: async () => Promise.resolve(ABOUT_DATA)
};

export default ApiService;
