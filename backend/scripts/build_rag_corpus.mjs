/**
 * Deterministic Knowledge Base Compiler for Economic Pulse RAG Assistant.
 * Reads the repository's structured data modules and generates
 * backend/app/data/rag_knowledge_base.json with full source provenance.
 *
 * Usage (from repo root): node backend/scripts/build_rag_corpus.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DATA_DIR = path.join(REPO_ROOT, 'frontend', 'src', 'data');
const OUT_FILE = path.join(REPO_ROOT, 'backend', 'app', 'data', 'rag_knowledge_base.json');

async function loadModule(fileName) {
  const fullPath = path.join(DATA_DIR, fileName);
  return import(pathToFileURL(fullPath).href);
}

const chunks = [];

function addChunk(chunk) {
  chunks.push({
    id: chunk.id,
    title: chunk.title,
    category: chunk.category,
    section: chunk.section || chunk.category,
    topic_tags: chunk.topic_tags || [],
    source: chunk.source || 'Economic Pulse Research Desk',
    period: chunk.period || 'Benchmark 2026',
    page_tab: chunk.page_tab || 'home',
    is_demo: Boolean(chunk.is_demo),
    plain_summary: chunk.plain_summary || '',
    key_facts: chunk.key_facts || [],
    caveats: chunk.caveats || '',
    content: chunk.content || '',
  });
}

async function main() {
  const [
    indicatorsMod,
    regionalMod,
    forecastingMod,
    scenariosMod,
    relationshipsMod,
    claimsMod,
    xaiMod,
    learnMod,
    aboutMod,
    metricsMod,
  ] = await Promise.all([
    loadModule('indicatorsData.js'),
    loadModule('regionalData.js'),
    loadModule('forecastingData.js'),
    loadModule('scenariosData.js'),
    loadModule('relationshipsData.js'),
    loadModule('claimsData.js'),
    loadModule('explainableAIData.js'),
    loadModule('learnData.js'),
    loadModule('aboutData.js'),
    loadModule('modelMetrics.js'),
  ]);

  // 1. All 16 Macroeconomic Indicators (overview + detailed research publication)
  for (const ind of indicatorsMod.INDICATORS_DATA) {
    const pub = ind.researchPublication || {};
    const breakdownText = Array.isArray(ind.breakdown)
      ? ind.breakdown.map((b) => `${b.name}: ${b.share || ''} ${b.growth || b.detail || ''}`.trim()).join('; ')
      : '';
    const factorsText = Array.isArray(pub.contributingFactors)
      ? pub.contributingFactors.map((f) => `${f.title}: ${f.detail}`).join(' | ')
      : '';
    const transmissionText = Array.isArray(pub.transmissionChannels)
      ? pub.transmissionChannels.map((t) => `${t.stage} - ${t.effect}`).join(' | ')
      : '';
    const limitationsText = Array.isArray(pub.limitations)
      ? pub.limitations.map((l) => `${l.caveat}: ${l.explanation}`).join(' | ')
      : '';

    const keyFacts = [
      `Current value (${ind.benchmarkPeriod}): ${ind.displayValue}.`,
      ind.shortExplanation,
      breakdownText ? `Breakdown: ${breakdownText}.` : '',
    ].filter(Boolean);

    addChunk({
      id: `ind-${ind.id}-overview`,
      title: `${ind.name} (${ind.code}) — Overview & Benchmark`,
      category: 'Macroeconomic Indicators',
      section: ind.category,
      topic_tags: [ind.id, ind.code.toLowerCase(), ind.name.toLowerCase(), ind.category.toLowerCase(), 'india economy', 'indicator'],
      source: ind.source,
      period: ind.benchmarkPeriod,
      page_tab: 'indicators',
      is_demo: true,
      plain_summary: `${ind.name} is currently at ${ind.displayValue} (${ind.benchmarkPeriod}). ${ind.shortExplanation}`,
      key_facts: keyFacts,
      caveats: `Illustrative benchmark dataset (DEMO DATA — Replace with validated official data in production). Confidence: ${ind.confidenceScore || 'Published benchmark'}.`,
      content: [
        `${ind.name} (${ind.code}), Category: ${ind.category}.`,
        `Current Value: ${ind.displayValue} (${ind.unit}), Previous: ${ind.previousValue}, Change: ${ind.change}, Status: ${ind.status}, Period: ${ind.benchmarkPeriod}.`,
        `What it means: ${ind.shortExplanation}`,
        `What it measures: ${pub.whatItMeasures || ind.detailedContext || ''}`,
        `What is happening: ${pub.whatIsHappening || ind.detailedContext || ''}`,
        `Why it matters: ${pub.whyItMatters || ''}`,
        breakdownText ? `Breakdown: ${breakdownText}.` : '',
        `Source: ${ind.source}. Methodology: ${ind.methodologyNote || ''}`,
      ].join(' '),
    });

    if (factorsText || transmissionText || limitationsText) {
      addChunk({
        id: `ind-${ind.id}-drivers`,
        title: `${ind.name} — Drivers, Transmission & Limitations`,
        category: 'Macroeconomic Indicators',
        section: `${ind.category} — Deep Analysis`,
        topic_tags: [ind.id, ind.name.toLowerCase(), 'drivers', 'transmission', 'limitations', 'factors'],
        source: ind.source,
        period: ind.benchmarkPeriod,
        page_tab: 'indicators',
        is_demo: true,
        plain_summary: `${ind.name} (currently ${ind.displayValue}) is shaped by several real-world factors in India's economy.`,
        key_facts: [
          factorsText ? `Contributing drivers: ${factorsText}` : '',
          transmissionText ? `Transmission channels: ${transmissionText}` : '',
          limitationsText ? `Measurement caveats: ${limitationsText}` : '',
        ].filter(Boolean),
        caveats: limitationsText || 'Subject to official statistical revision cycles.',
        content: [
          `${ind.name} (${ind.code}) analysis.`,
          factorsText ? `Contributing Factors: ${factorsText}.` : '',
          transmissionText ? `Transmission Channels: ${transmissionText}.` : '',
          limitationsText ? `Limitations: ${limitationsText}.` : '',
        ].join(' '),
      });
    }
  }

  // Combined India Economic Conditions & External Trade summaries for holistic questions
  const byId = Object.fromEntries(indicatorsMod.INDICATORS_DATA.map((i) => [i.id, i]));
  addChunk({
    id: 'summary-india-macro-conditions',
    title: "India's Current Macroeconomic Conditions — Executive Summary",
    category: 'Macroeconomic Overview',
    section: 'India Economy Snapshot',
    topic_tags: ['india economy', 'current economic conditions', 'macroeconomic overview', 'growth', 'inflation', 'jobs', 'fiscal'],
    source: 'MoSPI / RBI / Ministry of Finance (Economic Pulse Benchmark)',
    period: '2026 Q1–Q2 Benchmark',
    page_tab: 'home',
    is_demo: true,
    plain_summary: `In the current Economic Pulse benchmark, India shows strong Real GDP growth of ${byId.gdp?.displayValue}, headline CPI inflation of ${byId.cpi?.displayValue}, an unemployment rate of ${byId.unemployment?.displayValue}, and an RBI policy repo rate of ${byId.repo_rate?.displayValue}.`,
    key_facts: [
      `Output: Real GDP growth is ${byId.gdp?.displayValue} (${byId.gdp?.benchmarkPeriod}), supported by public infrastructure capex and services exports.`,
      `Prices: CPI headline inflation is ${byId.cpi?.displayValue} (within RBI's 4.0% ±2% band) and WPI is ${byId.wpi?.displayValue}.`,
      `Jobs & Labour: Unemployment rate (PLFS) is ${byId.unemployment?.displayValue} and LFPR is ${byId.lfpr?.displayValue}.`,
      `Monetary & Fiscal: Policy Repo Rate is ${byId.repo_rate?.displayValue}; Central Fiscal Deficit is ${byId.fiscal_deficit?.displayValue} of GDP.`,
      `External Buffer: Foreign exchange reserves stand at ${byId.forex?.displayValue} with USD/INR near ${byId.usd_inr?.displayValue}.`,
    ],
    caveats: 'DEMO DATA — Replace with validated official data in production.',
    content: `India economic overview and current conditions: Real GDP growth ${byId.gdp?.displayValue}, CPI inflation ${byId.cpi?.displayValue}, WPI ${byId.wpi?.displayValue}, unemployment ${byId.unemployment?.displayValue}, LFPR ${byId.lfpr?.displayValue}, fiscal deficit ${byId.fiscal_deficit?.displayValue}, government debt ${byId.govt_debt?.displayValue}, IIP ${byId.iip?.displayValue}, RBI repo rate ${byId.repo_rate?.displayValue}, USD/INR ${byId.usd_inr?.displayValue}, exports ${byId.exports?.displayValue}, imports ${byId.imports?.displayValue}, current account ${byId.cad?.displayValue}, forex reserves ${byId.forex?.displayValue}, FDI ${byId.fdi?.displayValue}, GFCF investment ${byId.gfcf?.displayValue}.`,
  });

  if (byId.exports && byId.imports && byId.cad) {
    addChunk({
      id: 'summary-india-trade-external',
      title: 'India Trade Balance: Exports, Imports & Current Account',
      category: 'External Sector & Trade',
      section: 'Trade Summary',
      topic_tags: ['trade', 'exports', 'imports', 'trade deficit', 'current account', 'cad', 'forex', 'fdi', 'merchandise', 'services exports'],
      source: 'Ministry of Commerce & Industry / RBI Balance of Payments',
      period: byId.exports.benchmarkPeriod,
      page_tab: 'indicators',
      is_demo: true,
      plain_summary: `Total exports (goods and services) are ${byId.exports.displayValue} compared with total imports of ${byId.imports.displayValue}, yielding a contained Current Account Deficit of ${byId.cad.displayValue} of GDP backed by ${byId.forex?.displayValue} in forex reserves.`,
      key_facts: [
        `Total Exports (Goods & Services): ${byId.exports.displayValue} (${byId.exports.change}). ${byId.exports.shortExplanation}`,
        `Total Imports (Goods & Services): ${byId.imports.displayValue} (${byId.imports.change}). ${byId.imports.shortExplanation}`,
        `Current Account Balance: ${byId.cad.displayValue} of GDP — merchandise trade deficits are largely cushioned by strong software/GCC services exports and diaspora remittances.`,
        `FDI Inflows: ${byId.fdi?.displayValue || 'N/A'}; Foreign Exchange Reserves: ${byId.forex?.displayValue || 'N/A'}.`,
      ],
      caveats: 'DEMO DATA — Replace with validated official data in production. Sensitive to global crude oil prices and merchandise export demand.',
      content: `India international trade, imports, exports, current account deficit, balance of payments: Total Exports ${byId.exports.displayValue}, Total Imports ${byId.imports.displayValue}, Current Account Balance ${byId.cad.displayValue} of GDP, Forex Reserves ${byId.forex?.displayValue}, FDI ${byId.fdi?.displayValue}. ${byId.exports.detailedContext || ''} ${byId.imports.detailedContext || ''}`,
    });
  }

  // 2. Regional Comparisons (National + Top/Summary + Every State)
  const nat = regionalMod.REGIONAL_DATA.national;
  const states = regionalMod.REGIONAL_DATA.states || [];
  const sortedByGrowth = [...states].sort((a, b) => b.gsdpGrowth - a.gsdpGrowth);
  const sortedByIncome = [...states].sort((a, b) => b.perCapitaIncome - a.perCapitaIncome);
  addChunk({
    id: 'reg-overview-comparison',
    title: 'Regional Economic Atlas — National & State-Level Comparison Overview',
    category: 'Regional Comparisons',
    section: 'Cross-State Convergence',
    topic_tags: ['regional comparison', 'states', 'gsdp', 'per capita income', 'india states', 'unemployment by state', 'regional economic atlas'],
    source: nat.source,
    period: nat.vintage,
    page_tab: 'regional',
    is_demo: true,
    plain_summary: `India's national benchmark GSDP growth is ${nat.gsdpGrowth}% with per-capita income of ₹${nat.perCapitaIncome} Lakh/year and unemployment of ${nat.unemployment}%, across ${states.length} tracked states showing wide structural differences.`,
    key_facts: [
      `National Benchmark: GSDP growth ${nat.gsdpGrowth}%, Per-capita income ₹${nat.perCapitaIncome} Lakh/yr, Unemployment ${nat.unemployment}%, Infrastructure Index ${nat.infraIndex}/100, Services share ${nat.servicesShare}%, Industry ${nat.industryShare}%, Agriculture ${nat.agriShare}%.`,
      `Fastest growing states in benchmark: ${sortedByGrowth.slice(0, 5).map((s) => `${s.name} (${s.gsdpGrowth}%)`).join(', ')}.`,
      `Highest per-capita income states in benchmark: ${sortedByIncome.slice(0, 5).map((s) => `${s.name} (₹${s.perCapitaIncome}L)`).join(', ')}.`,
    ],
    caveats: 'DEMO DATA — Replace with validated official data in production. State GSDP definitions and survey denominators must align when ranking regions.',
    content: `Regional comparison across Indian states in Regional Economic Atlas: National GSDP growth ${nat.gsdpGrowth}%, Per-capita income ₹${nat.perCapitaIncome} Lakhs, Unemployment ${nat.unemployment}%, Infra Index ${nat.infraIndex}. Highest GSDP growth states: ${sortedByGrowth.slice(0, 8).map((s) => `${s.name} ${s.gsdpGrowth}%`).join(', ')}.`,
  });

  for (const st of states) {
    const districtsText = Array.isArray(st.districts)
      ? st.districts.map((d) => `${d.name} (${d.gsdp || ''}: ${d.focus})`).join('; ')
      : '';
    addChunk({
      id: `reg-state-${st.id}`,
      title: `${st.name} (${st.code}) — Regional Economic Profile`,
      category: 'Regional Comparisons',
      section: `${st.zone || 'State'} Zone`,
      topic_tags: [st.name.toLowerCase(), st.code.toLowerCase(), (st.capital || '').toLowerCase(), 'state economy', 'gsdp', 'regional'],
      source: nat.source,
      period: nat.vintage,
      page_tab: 'regional',
      is_demo: true,
      plain_summary: `${st.name} records GSDP growth of ${st.gsdpGrowth}% (${st.gsdp}), per-capita income of ₹${st.perCapitaIncome} Lakh/year, and an unemployment rate of ${st.unemployment}%.`,
      key_facts: [
        `GSDP: ${st.gsdp} (${st.gsdpGrowth}% growth); Per-Capita Income: ₹${st.perCapitaIncome} Lakh/yr.`,
        `Unemployment: ${st.unemployment}%; Literacy: ${st.literacyRate}%; Infrastructure Index: ${st.infraIndex}/100.`,
        `Sector Mix: Services ${st.servicesShare}%, Industry ${st.industryShare}%, Agriculture ${st.agriShare}%.`,
        Array.isArray(st.focusSectors) ? `Key Sectors: ${st.focusSectors.join(', ')}.` : '',
        districtsText ? `Economic Hubs: ${districtsText}.` : '',
      ].filter(Boolean),
      caveats: 'DEMO DATA — Replace with validated official data in production.',
      content: `State economic profile for ${st.name} (${st.code}), Capital ${st.capital}, Zone ${st.zone}: GSDP ${st.gsdp}, GSDP growth ${st.gsdpGrowth}%, Per-capita income ₹${st.perCapitaIncome} Lakh, Unemployment ${st.unemployment}%, Population ${st.population} Cr, Literacy ${st.literacyRate}%, Infra Index ${st.infraIndex}, Agriculture ${st.agriShare}%, Industry ${st.industryShare}%, Services ${st.servicesShare}%. Focus sectors: ${(st.focusSectors || []).join(', ')}. Districts: ${districtsText}.`,
    });
  }

  // 3. Forecasting Observatory
  for (const fc of [
    forecastingMod.GDP_FORECAST_DATA,
    forecastingMod.CPI_FORECAST_DATA,
    forecastingMod.USDINR_FORECAST_DATA,
    forecastingMod.NIFTY_FORECAST_DATA,
  ]) {
    const exp = fc.explanation || {};
    const horizonsText = (fc.horizons || [])
      .map((h) => `${h.label}: point ${h.point} (80% interval: ${h.range80}, 95% interval: ${h.range95}, confidence: ${h.confidence})`)
      .join(' | ');
    addChunk({
      id: `fcst-${fc.targetId}`,
      title: `${fc.targetName} — Multi-Model Forecast & Uncertainty`,
      category: 'Forecasting Observatory',
      section: fc.shortName,
      topic_tags: ['forecast', 'forecasting', 'prediction', 'uncertainty', 'fan chart', fc.targetId, fc.shortName.toLowerCase()],
      source: 'Economic Pulse Forecasting Observatory (ARIMA + XGBoost + LSTM Ensemble)',
      period: fc.currentPeriod,
      page_tab: 'forecasts',
      is_demo: true,
      plain_summary: exp.what || `${fc.targetName} currently stands at ${fc.currentValue} (${fc.unit}).`,
      key_facts: [
        `Current reading (${fc.currentPeriod}): ${fc.currentValue} (${fc.unit}).`,
        ...(fc.horizons || []).map((h) => `${h.label}: ${h.point} (${h.confidence} confidence; 80% range: ${h.range80}; 95% range: ${h.range95}).`),
        exp.why ? `Key drivers: ${exp.why}` : '',
        exp.soWhat ? `Takeaway: ${exp.soWhat}` : '',
      ].filter(Boolean),
      caveats: `DEMO DATA / CONDITIONAL FORECAST — Forecasts are conditional estimates with uncertainty bands, not guarantees. ${exp.caveat || ''}`,
      content: `${fc.targetName} forecast (${fc.shortName}): current ${fc.currentValue} ${fc.unit} (${fc.currentPeriod}). Trend: ${fc.historicalTrend}. Horizons: ${horizonsText}. What: ${exp.what || ''} Why: ${exp.why || ''} So what: ${exp.soWhat || ''} Caveat: ${exp.caveat || ''}`,
    });
  }

  // Model metrics / evaluation
  if (Array.isArray(metricsMod.MODEL_BENCHMARK_MATRIX)) {
    const matrixSummary = metricsMod.MODEL_BENCHMARK_MATRIX.map(
      (m) => `${m.model}: ${m.target || ''} MAE=${m.mae}, RMSE=${m.rmse}, Notes=${m.strengths || m.notes || ''}`
    ).join(' | ');
    addChunk({
      id: 'fcst-model-benchmarks',
      title: 'Forecasting Models & Backtesting Methodology',
      category: 'Forecasting Observatory',
      section: 'Model Evaluation',
      topic_tags: ['xgboost', 'lstm', 'arima', 'bvar', 'backtesting', 'mae', 'rmse', 'forecast accuracy'],
      source: 'Economic Pulse Model Evaluation Registry',
      period: 'Validation 2026',
      page_tab: 'forecasts',
      is_demo: true,
      plain_summary: 'Economic Pulse evaluates multiple statistical and ML forecasting models (such as ARIMA, Bayesian VAR, XGBoost, and LSTM) using time-aware rolling backtests and displays 80% and 95% prediction intervals.',
      key_facts: metricsMod.MODEL_BENCHMARK_MATRIX.slice(0, 6).map(
        (m) => `${m.model}${m.horizon ? ` (${m.horizon})` : ''}: MAE ${m.mae ?? 'N/A'}, RMSE ${m.rmse ?? 'N/A'} — ${m.notes || m.role || ''}`
      ),
      caveats: 'DEMO DATA — Historical backtest accuracy does not guarantee future performance during structural breaks.',
      content: `Forecasting model evaluation and benchmarks: ${matrixSummary}`,
    });
  }

  // 4. Scenario Laboratory
  const baseScen = scenariosMod.BASELINE_SCENARIO;
  addChunk({
    id: 'scen-baseline',
    title: 'Scenario Laboratory — Baseline & How Counterfactual Simulations Work',
    category: 'Scenario Laboratory',
    section: 'Baseline Assumptions',
    topic_tags: ['scenario', 'scenarios', 'what if', 'simulator', 'policy stress test', 'baseline'],
    source: 'Economic Pulse Scenario Laboratory',
    period: 'Benchmark 2026',
    page_tab: 'scenarios',
    is_demo: true,
    plain_summary: `The Scenario Laboratory lets you test conditional "what-if" policy and external shocks against the baseline (Oil $${baseScen.oilPrice}/bbl, Repo Rate ${baseScen.repoRate}%, USD/INR ₹${baseScen.usdInr}, Capex Growth ${baseScen.capexGrowth}%).`,
    key_facts: [
      `Baseline inputs: Brent Crude $${baseScen.oilPrice}/bbl, Policy Repo Rate ${baseScen.repoRate}%, USD/INR ₹${baseScen.usdInr}, Govt Capex Growth ${baseScen.capexGrowth}%.`,
      `Baseline projected outcomes: Real GDP Growth ${baseScen.gdpGrowth}%, CPI Inflation ${baseScen.cpiInflation}%, Fiscal Deficit ${baseScen.fiscalDeficit}%, Current Account Deficit ${baseScen.cadPercent}%.`,
    ],
    caveats: 'DEMO DATA / SIMULATION — Conditional model estimates under empirical semi-elasticities; not guaranteed policy outcomes.',
    content: `Scenario Laboratory baseline: ${baseScen.name}. Oil $${baseScen.oilPrice}/bbl, repo rate ${baseScen.repoRate}%, USD/INR ₹${baseScen.usdInr}, capex growth ${baseScen.capexGrowth}%. Baseline outcomes: GDP growth ${baseScen.gdpGrowth}%, CPI ${baseScen.cpiInflation}%, fiscal deficit ${baseScen.fiscalDeficit}%, CAD ${baseScen.cadPercent}%.`,
  });

  for (const sc of scenariosMod.PRESET_SCENARIOS) {
    addChunk({
      id: `scen-${sc.id}`,
      title: `Policy Scenario: ${sc.title}`,
      category: 'Scenario Laboratory',
      section: 'Preset Shocks',
      topic_tags: ['scenario', 'what if', sc.id, sc.title.toLowerCase(), 'shock', 'policy'],
      source: 'Economic Pulse Scenario Laboratory',
      period: 'Conditional Simulation',
      page_tab: 'scenarios',
      is_demo: true,
      plain_summary: sc.narrative,
      key_facts: [
        `Scenario premise: ${sc.description}`,
        `Assumed inputs: Oil $${sc.parameters.oilPrice}/bbl, Repo Rate ${sc.parameters.repoRate}%, USD/INR ₹${sc.parameters.usdInr}, Capex Growth ${sc.parameters.capexGrowth}%.`,
        `Estimated impact: ${sc.narrative}`,
        `Transmission path: ${sc.transmission}`,
      ],
      caveats: 'DEMO DATA / SIMULATION — Conditional model estimates; not guaranteed outcomes.',
      content: `Scenario ${sc.title}: ${sc.description} Narrative: ${sc.narrative} Transmission: ${sc.transmission} Parameters: Oil ${sc.parameters.oilPrice}, Repo ${sc.parameters.repoRate}%, USD/INR ${sc.parameters.usdInr}, Capex ${sc.parameters.capexGrowth}%.`,
    });
  }

  // 5. Economic Concepts, Literacy & Case Studies (Great for "What is GDP?", "What is Inflation?", etc.)
  addChunk({
    id: 'concept-what-is-gdp',
    title: 'What is GDP (Gross Domestic Product) & How Is It Measured?',
    category: 'Economic Concepts & Literacy',
    section: 'Core Definitions',
    topic_tags: ['what is gdp', 'gdp definition', 'gross domestic product', 'real gdp', 'nominal gdp', 'gva'],
    source: 'MoSPI / NSO & Economic Pulse Literacy',
    period: 'Foundational Concept',
    page_tab: 'learn',
    is_demo: false,
    plain_summary: 'GDP (Gross Domestic Product) is the total value of all final goods and services made inside a country during a year or quarter—like a scorecard of how much the economy produces.',
    key_facts: [
      'Everyday example: If a small town only bakes 1,000 loaves of bread at ₹20 each in a year, its GDP is ₹20,000.',
      'Real vs. Nominal GDP: Nominal GDP uses today’s prices (which rise with inflation), while Real GDP adjusts for inflation to show whether more goods and services were actually produced.',
      `In Economic Pulse, India's Real GDP growth benchmark is ${byId.gdp?.displayValue || '7.4%'} (${byId.gdp?.benchmarkPeriod || 'Q1 2026-27'}).`,
      'Good to know: GDP measures total production, not whether every household earns the same share.',
    ],
    caveats: 'GDP growth alone does not guarantee equal income gains for every household.',
    content: `What is GDP, Real GDP vs Nominal GDP: Gross Domestic Product measures total value of final goods and services produced within India. Real GDP removes inflation effects using constant 2011-12 base prices. Nominal GDP includes price inflation. Current India Real GDP growth benchmark: ${byId.gdp?.displayValue}.`,
  });

  addChunk({
    id: 'concept-what-is-inflation',
    title: 'What is Inflation (CPI vs WPI) & Why Does It Matter?',
    category: 'Economic Concepts & Literacy',
    section: 'Core Definitions',
    topic_tags: ['what is inflation', 'inflation definition', 'cpi', 'wpi', 'cost of living', 'disinflation', 'deflation'],
    source: 'MoSPI / Office of Economic Adviser & Economic Pulse Literacy',
    period: 'Foundational Concept',
    page_tab: 'learn',
    is_demo: false,
    plain_summary: 'Inflation means general prices are rising over time, so the same amount of money buys a little less than it used to.',
    key_facts: [
      'How it affects everyday life: Your monthly spending on groceries, vegetables, rent, school fees, and fuel goes up, stretching household budgets if salaries do not rise at the same pace.',
      'Simple example: If your weekly grocery basket cost ₹1,000 last year and costs ₹1,040 this year, prices rose by 4%—that is 4% inflation.',
      'CPI vs. WPI: CPI (Consumer Price Index) tracks what ordinary families pay at shops, while WPI (Wholesale Price Index) tracks bulk prices paid by businesses.',
      `In Economic Pulse, India's headline CPI inflation is ${byId.cpi?.displayValue || '3.8%'} (comfortably inside the RBI's 4% ±2% target range).`,
    ],
    caveats: 'Individual household inflation experiences can differ from headline CPI depending on personal spending on food, housing, health, and education.',
    content: `What is inflation, ordinary people cost of living, CPI vs WPI, disinflation: Inflation is the pace of general price increases over time, reducing purchasing power. Consumer Price Index (CPI) measures retail household basket including food (45.86% weight) and services. Wholesale Price Index (WPI) measures bulk producer prices without services. Current India CPI: ${byId.cpi?.displayValue}, WPI: ${byId.wpi?.displayValue}.`,
  });

  addChunk({
    id: 'concept-what-is-unemployment',
    title: 'What is Unemployment & How Is It Measured in India?',
    category: 'Economic Concepts & Literacy',
    section: 'Core Definitions',
    topic_tags: ['what is unemployment', 'unemployment', 'jobs', 'jobless', 'labour', 'plfs'],
    source: 'MoSPI / Periodic Labour Force Survey (PLFS)',
    period: byId.unemployment?.benchmarkPeriod || 'Q1 2026',
    page_tab: 'indicators',
    is_demo: true,
    plain_summary: 'Unemployment means people who are willing, able, and actively looking for a job cannot find paid work.',
    key_facts: [
      `In Economic Pulse, India's unemployment rate benchmark is ${byId.unemployment?.displayValue || '5.3%'} (${byId.unemployment?.benchmarkPeriod || 'Q1 2026'}).`,
      'Why it matters: Steady jobs give families regular income to spend on food, education, housing, and savings.',
      'Simple example: If 100 people are actively looking for work and 5 of them cannot find a job, the unemployment rate is 5%.',
    ],
    caveats: 'DEMO DATA — Replace with validated official data in production.',
    content: `What is unemployment, jobs, labour force: Unemployment is the share of people actively looking for work who do not have a job. Current India unemployment rate in Economic Pulse: ${byId.unemployment?.displayValue || '5.3%'}.`,
  });

  for (const c of learnMod.LEARN_DATA.concepts) {
    addChunk({
      id: `learn-${c.id}`,
      title: c.title,
      category: 'Economic Concepts & Literacy',
      section: `${c.tag} (${c.difficulty})`,
      topic_tags: [c.id, c.tag.toLowerCase(), c.title.toLowerCase(), 'what is', 'explain', 'concept'],
      source: 'Economic Pulse Learning Hub',
      period: 'Educational Explainer',
      page_tab: 'learn',
      is_demo: false,
      plain_summary: c.summary,
      key_facts: [
        c.fullExplanation,
        `Key Takeaway: ${c.keyTakeaway}`,
        c.realWorldExample ? `Example: ${c.realWorldExample}` : '',
      ].filter(Boolean),
      caveats: 'Educational economic literacy module.',
      content: `${c.title} (${c.tag}): ${c.summary} ${c.fullExplanation} Key takeaway: ${c.keyTakeaway}. Example: ${c.realWorldExample || ''}`,
    });
  }

  for (const cs of learnMod.LEARN_DATA.caseStudies) {
    addChunk({
      id: `case-${cs.year}`,
      title: `Historical Case Study (${cs.year}): ${cs.title}`,
      category: 'Economic Storylines & History',
      section: cs.category,
      topic_tags: [cs.year, cs.title.toLowerCase(), 'case study', 'history', 'crisis', 'reform'],
      source: 'Economic Pulse Historical Case Studies',
      period: cs.year,
      page_tab: 'learn',
      is_demo: false,
      plain_summary: `${cs.context} Policy response: ${cs.policyResponse}`,
      key_facts: [
        `Context (${cs.year}): ${cs.context}`,
        `Policy Response: ${cs.policyResponse}`,
        `Outcome: ${cs.outcome}`,
        `Key Lesson: ${cs.lesson}`,
      ],
      caveats: 'Historical policy responses reflect specific macroeconomic conditions of that period.',
      content: `${cs.year} ${cs.title} (${cs.category}): ${cs.context} Response: ${cs.policyResponse} Outcome: ${cs.outcome} Lesson: ${cs.lesson}`,
    });
  }

  // 6. Economic X-Ray (Relationships) & Evidence Room (Claim Checks) & Explainable AI
  for (const rel of relationshipsMod.RELATIONSHIPS_DATA) {
    const stepsText = (rel.steps || []).map((s) => `${s.step}. ${s.title}: ${s.detail}`).join(' ');
    addChunk({
      id: `rel-${rel.id}`,
      title: `Economic X-Ray: ${rel.title}`,
      category: 'Economic Relationships & Transmission',
      section: rel.category,
      topic_tags: [rel.id, rel.title.toLowerCase(), 'relationship', 'transmission', 'correlation', 'causality'],
      source: 'Economic Pulse X-Ray & Empirical Studies',
      period: 'Structural Relationship',
      page_tab: 'relationships',
      is_demo: true,
      plain_summary: rel.summary,
      key_facts: [
        `Variables: ${rel.sourceVariable} → ${rel.targetVariable} (Direction: ${rel.direction}, Correlation: ${rel.correlationCoeff}, Typical Lag: ${rel.timeLag}).`,
        `Empirical evidence: ${rel.empiricalEvidence}`,
        `Epistemic status: ${rel.epistemicStatus}.`,
      ],
      caveats: `Correlation ≠ Causation guardrail: ${rel.caveats}`,
      content: `${rel.title} (${rel.category}): ${rel.summary} Steps: ${stepsText} Empirical Evidence: ${rel.empiricalEvidence} Caveats: ${rel.caveats}`,
    });
  }

  for (const cl of claimsMod.CLAIMS_DATABASE) {
    addChunk({
      id: `claim-${cl.id}`,
      title: `Evidence Check: "${cl.claim}"`,
      category: 'Evidence Room & Fact Checks',
      section: cl.category,
      topic_tags: ['claim', 'fact check', 'evidence room', cl.category.toLowerCase(), cl.claim.toLowerCase()],
      source: 'Economic Pulse Evidence Room',
      period: 'Evidence Assessment',
      page_tab: 'evidence',
      is_demo: true,
      plain_summary: `${cl.rating}: ${cl.summary}`,
      key_facts: [
        `Rating: ${cl.rating}`,
        `What data says: ${cl.whatDataSays}`,
        `What it does NOT imply: ${cl.whatDataDoesNotImply}`,
        cl.explanation,
      ],
      caveats: cl.limitations,
      content: `Claim: ${cl.claim}. Rating: ${cl.rating}. ${cl.summary} Data says: ${cl.whatDataSays} Does not imply: ${cl.whatDataDoesNotImply} ${cl.explanation}`,
    });
  }

  const xaiMeta = xaiMod.XAI_DATA.modelMetadata;
  addChunk({
    id: 'xai-shap-lime',
    title: 'Explainable AI (SHAP & LIME) in Economic Pulse',
    category: 'Explainable AI',
    section: 'Model Interpretability',
    topic_tags: ['shap', 'lime', 'explainable ai', 'xai', 'feature importance', 'waterfall'],
    source: 'Economic Pulse Explainable AI Module',
    period: xaiMeta.validationDate,
    page_tab: 'explainable-ai',
    is_demo: true,
    plain_summary: `Explainable AI shows which economic inputs pushed a prediction up or down using SHAP (Shapley values) and LIME local rules—while reminding users that model attribution is not real-world causality.`,
    key_facts: [
      `Model: ${xaiMeta.modelName} for ${xaiMeta.targetVariable} (Baseline ${xaiMeta.baseValue}%, Predicted ${xaiMeta.predictedValue}%, R² ${xaiMeta.r2Score}, MAE ${xaiMeta.mae}).`,
      `Top global features: ${xaiMod.XAI_DATA.globalFeatureImportance.slice(0, 4).map((f) => `${f.feature} (${f.importance}, ${f.direction})`).join('; ')}.`,
      `Important guardrail: ${xaiMeta.disclaimer}`,
    ],
    caveats: `DEMO DATA — SHAP/LIME explains mathematical model attribution, NOT economic causality.`,
    content: `Explainable AI SHAP and LIME: ${xaiMeta.modelName}, target ${xaiMeta.targetVariable}, base ${xaiMeta.baseValue}%, predicted ${xaiMeta.predictedValue}%. ${xaiMeta.disclaimer} Top features: ${xaiMod.XAI_DATA.globalFeatureImportance.map((f) => `${f.feature}: ${f.description}`).join('; ')}.`,
  });

  // 7. About & Official Data Sources
  const about = aboutMod.ABOUT_DATA;
  addChunk({
    id: 'about-sources-charter',
    title: 'About Economic Pulse — Charter, Data Sources & Limitations',
    category: 'About & Governance',
    section: 'Data Provenance',
    topic_tags: ['about economic pulse', 'sources', 'mospi', 'rbi', 'sebi', 'demo data', 'neutrality', 'charter'],
    source: 'Economic Pulse Research Desk',
    period: about.identity.established,
    page_tab: 'about',
    is_demo: false,
    plain_summary: `${about.identity.charter} ${about.mission.visionStatement}`,
    key_facts: [
      ...about.dataSources.map((ds) => `${ds.name}: ${ds.coverage}`),
      ...about.principles.map((p) => `${p.title}: ${p.description}`),
    ],
    caveats: about.limitations.map((l) => `${l.title}: ${l.detail}`).join(' '),
    content: `About Economic Pulse: ${about.identity.tagline}. ${about.mission.visionStatement} ${about.mission.problemStatement} Official sources referenced: ${about.dataSources.map((s) => `${s.name} (${s.coverage})`).join('; ')}. Limitations: ${about.limitations.map((l) => `${l.title}: ${l.detail}`).join('; ')}.`,
  });

  // 8. Platform Guide — How to Use Economic Pulse Features & Dashboards
  addChunk({
    id: 'guide-platform-navigation',
    title: 'How to Use Economic Pulse — Dashboards & Navigation Guide',
    category: 'Platform Guide',
    section: 'User Guide',
    topic_tags: ['how to use', 'features', 'dashboard', 'navigation', 'evidence mode', 'ctrl+k', 'command palette', 'tour', 'economic pulse features'],
    source: 'Economic Pulse User Guide',
    period: 'Current Release',
    page_tab: 'home',
    is_demo: false,
    plain_summary: 'Economic Pulse organizes India’s economy into interactive dashboards accessible from the left navigation rail, Command Palette (Ctrl+K), top Standard/Evidence toggle, and Guided Tour.',
    key_facts: [
      'Executive Pulse (Home): Overview of headline GDP, inflation, unemployment, policy rates, and quick links into deeper analysis.',
      'Economic Indicators: Explore 16 core Indian macro indicators with 3-layer progressive dossiers (plain summary, research briefing, and statistical sources/limitations).',
      'Financial Markets: Track NIFTY 50, SENSEX, Bank NIFTY, USD/INR, 10Y G-Sec yield, Gold, and Brent Crude, plus AI investment investigation & simulations.',
      'Economic X-Ray & Evidence Room: Inspect transmission pathways (Oil → Inflation, Repo Rate → Investment), fact-check claims, and verify data provenance.',
      'Forecasting Observatory & Scenario Laboratory: View multi-horizon fan charts with uncertainty intervals and test "What-if" oil, rate, FX, and capex shocks.',
      'Regional Economic Atlas, Explainable AI & Economic Storylines: Compare 28 Indian states on an interactive map, inspect SHAP/LIME attributions, and learn concepts/quizzes.',
      'Top Header Controls: Switch between Standard and Evidence Mode (reveals confidence scores, vintages, and caveats), press Ctrl+K to search, toggle Bright/Dark theme, or launch the Guided Tour.',
    ],
    caveats: 'Admin Console is restricted to administrator accounts.',
    content: `How to understand and use Economic Pulse dashboards and features: Left sidebar modules include Executive Pulse, Economic Indicators (16 core indicators), Financial Markets (NIFTY 50, SENSEX, Bank NIFTY, USD/INR, 10Y G-Sec, Gold, Brent Crude, AI Dossier), Economic X-Ray (causal transmission), Evidence Room (claim verification), Forecasting Observatory (fan charts, ARIMA, XGBoost, LSTM), Scenario Laboratory (what-if stress tests), Regional Economic Atlas (28 Indian states), Explainable AI (SHAP and LIME), Economic Storylines (concepts, case studies, quiz), and Research Desk (About). Top controls include Search (Ctrl+K), Standard vs Evidence mode toggle, Guided Tour, Bright/Dark theme toggle, and Account Menu.`,
  });

  const payload = {
    version: '1.0.0',
    generated_at: new Date().toISOString(),
    chunk_count: chunks.length,
    chunks,
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2), 'utf-8');
  console.log(`Generated ${chunks.length} RAG knowledge chunks at ${OUT_FILE}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
