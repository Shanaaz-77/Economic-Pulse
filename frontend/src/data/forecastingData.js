// Macroeconomic Forecasting Ecosystem Data
// Multi-Target Architecture: Real GDP Growth (% YoY), CPI Inflation (% YoY), USD/INR Spot, and NIFTY 50 Benchmark
// Explicitly labeled as DEMO DATA for prototype simulation.

export const MACRO_ECOSYSTEM_CATEGORIES = [
  {
    id: 'activity',
    title: 'Growth & Activity',
    color: '#687747',
    description: 'Tracks overall domestic production, manufacturing cadence, and aggregate value addition.',
    indicators: [
      { name: 'Real GDP Growth', value: '7.4%', unit: '% YoY', role: 'Primary Target 1', freq: 'Quarterly' },
      { name: 'Gross Value Added (GVA)', value: '7.1%', unit: '% YoY', role: 'Predictive Feature', freq: 'Quarterly' },
      { name: 'Index of Industrial Production (IIP)', value: '5.2%', unit: '% YoY', role: 'High-Freq Feature', freq: 'Monthly' },
      { name: 'Manufacturing PMI', value: '58.1', unit: 'Diffusion Index', role: 'Leading Indicator', freq: 'Monthly' },
      { name: 'Services PMI', value: '60.4', unit: 'Diffusion Index', role: 'Leading Indicator', freq: 'Monthly' },
      { name: 'Gross Fixed Capital Formation (GFCF)', value: '32.8%', unit: '% of GDP', role: 'Capacity Feature', freq: 'Quarterly' }
    ]
  },
  {
    id: 'prices',
    title: 'Inflation & Prices',
    color: '#A66B38',
    description: 'Captures consumer, producer, and commodity price dynamics across food, energy, and core components.',
    indicators: [
      { name: 'CPI Combined (Headline)', value: '3.8%', unit: '% YoY', role: 'Primary Target 2', freq: 'Monthly' },
      { name: 'Food & Beverage CPI (CFPI)', value: '3.7%', unit: '% YoY', role: 'Key Volatility Driver', freq: 'Monthly' },
      { name: 'Core CPI (Ex-Food & Fuel)', value: '3.3%', unit: '% YoY', role: 'Underlying Trend', freq: 'Monthly' },
      { name: 'Fuel & Light CPI', value: '2.9%', unit: '% YoY', role: 'Input Cost Feature', freq: 'Monthly' },
      { name: 'Wholesale Price Index (WPI)', value: '2.4%', unit: '% YoY', role: 'Producer Lead Indicator', freq: 'Monthly' },
      { name: 'Global Energy Commodity Index', value: '112.4', unit: 'Base 2020=100', role: 'Imported Cost Factor', freq: 'Weekly' }
    ]
  },
  {
    id: 'monetary',
    title: 'Monetary & Financial Conditions',
    color: '#3F4A30',
    description: 'Reflects central bank policy stance, systemic liquidity, and commercial borrowing transmission.',
    indicators: [
      { name: 'Policy Repo Rate', value: '5.75%', unit: '% p.a.', role: 'Policy Instrument', freq: 'Bi-monthly' },
      { name: 'Bank Credit Growth', value: '13.2%', unit: '% YoY', role: 'Demand Accelerator', freq: 'Fortnightly' },
      { name: 'Weighted Avg Lending Rate (WALR)', value: '9.20%', unit: '% p.a.', role: 'Transmission Channel', freq: 'Monthly' },
      { name: '10-Year Sovereign G-Sec Yield', value: '6.78%', unit: '% p.a.', role: 'Risk Benchmark', freq: 'Daily' },
      { name: 'Broad Money Supply (M3)', value: '11.1%', unit: '% YoY', role: 'Liquidity Variable', freq: 'Fortnightly' },
      { name: 'Financial Conditions Index (FCI)', value: '+0.42', unit: 'Z-Score (Accommodative)', role: 'Composite Feature', freq: 'Weekly' }
    ]
  },
  {
    id: 'external',
    title: 'External Sector & Trade',
    color: '#7c3aed',
    description: 'Monitors international currency valuation, terms of trade, and balance of payments sensitivity.',
    indicators: [
      { name: 'USD / INR Exchange Rate', value: '₹84.15', unit: 'Spot Rate', role: 'Import Cost Channel', freq: 'Daily' },
      { name: 'Brent Crude Oil Price', value: '$74.20', unit: 'USD / bbl', role: 'Critical Input Shock', freq: 'Daily' },
      { name: 'Merchandise & Services Exports', value: '126.2', unit: 'Volume Index', role: 'External Demand', freq: 'Monthly' },
      { name: 'Trade Deficit (Merchandise)', value: '$18.4B', unit: 'USD / Month', role: 'Current Account Driver', freq: 'Monthly' },
      { name: 'Foreign Exchange Reserves', value: '$682.4B', unit: 'USD Total', role: 'Buffer Indicator', freq: 'Weekly' },
      { name: 'Real Effective Exchange Rate (REER)', value: '103.5', unit: 'Trade-Weighted Index', role: 'Competitiveness', freq: 'Monthly' }
    ]
  },
  {
    id: 'labour',
    title: 'Labour & Household Conditions',
    color: '#059669',
    description: 'Assesses household purchasing power, workforce absorption, and consumption sustainability.',
    indicators: [
      { name: 'Unemployment Rate', value: '5.3%', unit: '% Active Labour', role: 'Slack Indicator', freq: 'Monthly' },
      { name: 'Labour Force Participation (LFPR)', value: '54.2%', unit: '% Working Age', role: 'Structural Factor', freq: 'Quarterly' },
      { name: 'Real Wage Growth', value: '+2.4%', unit: '% YoY', role: 'Purchasing Power', freq: 'Quarterly' },
      { name: 'Private Final Consumption (PFCE)', value: '125.2', unit: 'Index Base 100', role: '60% of Aggregate GDP', freq: 'Quarterly' },
      { name: 'Rural Wage Index (Agri & Non-Agri)', value: '6.2%', unit: '% Nominal YoY', role: 'Rural Demand Anchor', freq: 'Monthly' },
      { name: 'Consumer Confidence Index (CSI)', value: '98.5', unit: 'RBI Survey Index', role: 'Sentiment Proxy', freq: 'Bi-monthly' }
    ]
  },
  {
    id: 'fiscal',
    title: 'Fiscal Conditions & Public CapEx',
    color: '#be185d',
    description: 'Quantifies sovereign infrastructure outlays, fiscal consolidation discipline, and revenue buoyancy.',
    indicators: [
      { name: 'Central Fiscal Deficit', value: '4.3%', unit: '% of GDP', role: 'Fiscal Anchor', freq: 'Monthly / Annual' },
      { name: 'Public Capital Expenditure (CapEx)', value: '20.1%', unit: '% YoY Growth', role: 'Growth Multiplier', freq: 'Monthly' },
      { name: 'Gross GST Collections', value: '₹1.87L Cr', unit: 'Monthly Run-Rate', role: 'Formalization Proxy', freq: 'Monthly' },
      { name: 'Direct Tax Buoyancy', value: '1.42', unit: 'Elasticity to Nominal GDP', role: 'Revenue Strength', freq: 'Quarterly' },
      { name: 'Central Debt-to-GDP Ratio', value: '55.8%', unit: '% of GDP', role: 'Sustainability Metric', freq: 'Annual' }
    ]
  }
];

// Target 1: GDP Forecast Trajectory (Multi-Horizon 1Q to 8Q)
export const GDP_FORECAST_DATA = {
  targetId: 'gdp',
  targetName: 'Real GDP Growth (% YoY)',
  shortName: 'GDP Growth',
  unit: '% YoY',
  currentValue: 7.4,
  currentPeriod: '2026 Q2',
  baselineMean: 6.5,
  historicalTrend: 'Sustained expansion supported by robust infrastructure CapEx, digital services exports, and resilient domestic consumption.',

  horizons: [
    { id: '1Q', label: '1 Quarter Ahead (2026 Q3)', point: 7.6, range80: '7.2% – 8.0%', range95: '6.8% – 8.4%', confidence: 'High' },
    { id: '2Q', label: '2 Quarters Ahead (2026 Q4)', point: 7.8, range80: '7.3% – 8.3%', range95: '6.7% – 8.7%', confidence: 'High' },
    { id: '4Q', label: '4 Quarters Ahead (2027 Q2)', point: 7.9, range80: '7.1% – 8.7%', range95: '6.4% – 9.2%', confidence: 'Medium' },
    { id: '8Q', label: '8 Quarters Ahead (2028 Q2)', point: 7.5, range80: '6.3% – 8.6%', range95: '5.5% – 9.4%', confidence: 'Low (Widening Interval)' }
  ],

  timeSeries: [
    { period: '2023 Q1', actual: 7.1, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2023 Q2', actual: 7.8, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2023 Q3', actual: 7.6, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2023 Q4', actual: 8.2, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q1', actual: 7.8, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q2', actual: 7.4, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q3', actual: 7.2, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q4', actual: 7.5, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q1', actual: 7.3, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q2', actual: 7.4, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q3', actual: 7.5, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q4', actual: 7.3, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2026 Q1', actual: 7.4, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2026 Q2', actual: 7.4, forecast: 7.4, lower80: 7.4, upper80: 7.4, lower95: 7.4, upper95: 7.4, arima: 7.4, xgb: 7.4, lstm: 7.4 },
    // Forecast Horizon
    { period: '2026 Q3 (F)', actual: null, forecast: 7.6, lower80: 7.2, upper80: 8.0, lower95: 6.8, upper95: 8.4, arima: 7.3, xgb: 7.5, lstm: 7.7 },
    { period: '2026 Q4 (F)', actual: null, forecast: 7.8, lower80: 7.3, upper80: 8.3, lower95: 6.7, upper95: 8.7, arima: 7.2, xgb: 7.7, lstm: 7.9 },
    { period: '2027 Q1 (F)', actual: null, forecast: 8.1, lower80: 7.4, upper80: 8.7, lower95: 6.6, upper95: 9.1, arima: 7.1, xgb: 7.9, lstm: 8.2 },
    { period: '2027 Q2 (F)', actual: null, forecast: 7.9, lower80: 7.1, upper80: 8.7, lower95: 6.4, upper95: 9.2, arima: 7.0, xgb: 7.7, lstm: 8.0 },
    { period: '2027 Q3 (F)', actual: null, forecast: 7.7, lower80: 6.8, upper80: 8.6, lower95: 6.1, upper95: 9.2, arima: 6.9, xgb: 7.5, lstm: 7.8 },
    { period: '2027 Q4 (F)', actual: null, forecast: 7.6, lower80: 6.6, upper80: 8.6, lower95: 5.9, upper95: 9.3, arima: 6.8, xgb: 7.4, lstm: 7.7 },
    { period: '2028 Q1 (F)', actual: null, forecast: 7.5, lower80: 6.4, upper80: 8.6, lower95: 5.6, upper95: 9.4, arima: 6.7, xgb: 7.3, lstm: 7.6 },
    { period: '2028 Q2 (F)', actual: null, forecast: 7.5, lower80: 6.3, upper80: 8.6, lower95: 5.5, upper95: 9.4, arima: 6.6, xgb: 7.2, lstm: 7.5 }
  ],

  shapAttributions: [
    { feature: 'Central Public Capital Outlay (CapEx)', contribution: +0.38, percentage: '38%', direction: 'upward', details: 'Sustained budgetary allocations for railway electrification, high-speed road corridors, and green energy grid.' },
    { feature: 'High-Tech & Knowledge Services Exports', contribution: +0.24, percentage: '24%', direction: 'upward', details: 'Global Capability Center (GCC) billings and cloud engineering services resilience.' },
    { feature: 'Private Final Consumption Expenditure (PFCE)', contribution: +0.18, percentage: '18%', direction: 'upward', details: 'Purchasing power gains from low inflation boosting urban discretionary purchases.' },
    { feature: 'Corporate Balance Sheet De-leveraging', contribution: +0.12, percentage: '12%', direction: 'upward', details: 'Record low gross NPAs (2.8%) and clean banking balance sheets enabling credit flow.' },
    { feature: 'Global Merchandise Trade Headwinds', contribution: -0.10, percentage: '10%', direction: 'downward', details: 'Uneven industrial demand across European trading partners acting as a drag on goods shipments.' },
    { feature: 'Fiscal Consolidation Glidepath', contribution: -0.02, percentage: '2%', direction: 'downward', details: 'Narrowing union fiscal deficit (4.3% of GDP) modestly trimming discretionary revenue spending.' }
  ],

  explanation: {
    what: 'The forecasting engine projects India\'s real GDP growth to accelerate from 7.4% to 7.8% by late 2026, peaking near 8.1% in 2027 Q1 before stabilizing around 7.5%–7.9%.',
    why: 'Public infrastructure spending (+38% SHAP contribution) and high-value service exports (+24%) remain the primary positive growth drivers. Global demand deceleration (-10%) acts as the primary external drag.',
    soWhat: 'Sustained 7.5%+ growth maintains India\'s position as the fastest-growing major economy, creating formal non-agricultural employment opportunities and expanding the sovereign tax base.',
    caveat: 'Forecast uncertainty widens significantly beyond 4 quarters (80% interval: 7.1% to 8.7%). Structural shocks such as sharp crude oil surges or severe global supply chain fragmentation could shift trajectory.'
  }
};

// Target 2: CPI Inflation Forecast Trajectory (Multi-Horizon 1Q to 8Q)
export const CPI_FORECAST_DATA = {
  targetId: 'cpi',
  targetName: 'CPI Headline Inflation Rate (% YoY)',
  shortName: 'CPI Inflation',
  unit: '% YoY',
  currentValue: 3.8,
  currentPeriod: '2026 Q2',
  baselineMean: 4.5,
  historicalTrend: 'Headline inflation has successfully moderated within the RBI target band (4.0% ± 2.0%) driven by food grain stabilization and moderate crude prices.',

  horizons: [
    { id: '1Q', label: '1 Quarter Ahead (2026 Q3)', point: 4.1, range80: '3.7% – 4.5%', range95: '3.4% – 4.9%', confidence: 'High' },
    { id: '2Q', label: '2 Quarters Ahead (2026 Q4)', point: 4.4, range80: '3.9% – 4.9%', range95: '3.5% – 5.4%', confidence: 'High' },
    { id: '4Q', label: '4 Quarters Ahead (2027 Q2)', point: 4.7, range80: '3.9% – 5.6%', range95: '3.3% – 6.3%', confidence: 'Medium' },
    { id: '8Q', label: '8 Quarters Ahead (2028 Q2)', point: 4.6, range80: '3.7% – 5.8%', range95: '3.1% – 6.6%', confidence: 'Low (Supply-side Sensitivity)' }
  ],

  timeSeries: [
    { period: '2023 Q1', actual: 5.7, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2023 Q2', actual: 5.4, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2023 Q3', actual: 5.1, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2023 Q4', actual: 5.5, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q1', actual: 5.1, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q2', actual: 4.8, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q3', actual: 4.5, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q4', actual: 4.6, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q1', actual: 4.3, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q2', actual: 4.1, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q3', actual: 4.2, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q4', actual: 4.0, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2026 Q1', actual: 3.9, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2026 Q2', actual: 3.8, forecast: 3.8, lower80: 3.8, upper80: 3.8, lower95: 3.8, upper95: 3.8, arima: 3.8, xgb: 3.8, lstm: 3.8 },
    // Forecast Horizon
    { period: '2026 Q3 (F)', actual: null, forecast: 4.1, lower80: 3.7, upper80: 4.5, lower95: 3.4, upper95: 4.9, arima: 4.0, xgb: 4.1, lstm: 4.2 },
    { period: '2026 Q4 (F)', actual: null, forecast: 4.4, lower80: 3.9, upper80: 4.9, lower95: 3.5, upper95: 5.4, arima: 4.1, xgb: 4.3, lstm: 4.5 },
    { period: '2027 Q1 (F)', actual: null, forecast: 4.8, lower80: 4.0, upper80: 5.6, lower95: 3.4, upper95: 6.2, arima: 4.2, xgb: 4.7, lstm: 4.9 },
    { period: '2027 Q2 (F)', actual: null, forecast: 4.7, lower80: 3.9, upper80: 5.6, lower95: 3.3, upper95: 6.3, arima: 4.2, xgb: 4.6, lstm: 4.8 },
    { period: '2027 Q3 (F)', actual: null, forecast: 4.5, lower80: 3.7, upper80: 5.5, lower95: 3.2, upper95: 6.3, arima: 4.2, xgb: 4.4, lstm: 4.6 },
    { period: '2027 Q4 (F)', actual: null, forecast: 4.7, lower80: 3.8, upper80: 5.7, lower95: 3.2, upper95: 6.5, arima: 4.3, xgb: 4.5, lstm: 4.8 },
    { period: '2028 Q1 (F)', actual: null, forecast: 4.8, lower80: 3.8, upper80: 5.8, lower95: 3.2, upper95: 6.6, arima: 4.3, xgb: 4.6, lstm: 4.9 },
    { period: '2028 Q2 (F)', actual: null, forecast: 4.6, lower80: 3.7, upper80: 5.8, lower95: 3.1, upper95: 6.6, arima: 4.2, xgb: 4.5, lstm: 4.7 }
  ],

  shapAttributions: [
    { feature: 'Food & Agricultural Mandi Price Cycles', contribution: +0.32, percentage: '32%', direction: 'upward', details: 'Seasonal pulse and vegetable arrival variations causing episodic price spikes in headline basket.' },
    { feature: 'Global Crude Oil & Imported Energy Benchmarks', contribution: +0.22, percentage: '22%', direction: 'upward', details: 'Imported crude oil fluctuations passed through into domestic transport freight and petrochemical inputs.' },
    { feature: 'Monetary Policy Rate Pass-Through Lag', contribution: -0.20, percentage: '20%', direction: 'downward', details: 'Past policy repo rate stance cooling aggregate demand and consumer borrowing.' },
    { feature: 'Domestic Urban Consumer Demand Pressure', contribution: +0.14, percentage: '14%', direction: 'upward', details: 'Post-disinflation services and discretionary spending creating modest demand-pull pressure.' },
    { feature: 'Exchange Rate Dynamics (USD/INR Pass-Through)', contribution: +0.08, percentage: '8%', direction: 'upward', details: 'Slight rupee depreciation raising landed costs of imported machinery, edible oils, and electronics.' },
    { feature: 'Supply Chain Logistics & Digital Freight Efficiency', contribution: -0.04, percentage: '4%', direction: 'downward', details: 'Dedicated freight corridors and GST electronic waybill efficiency reducing inter-state transit markups.' }
  ],

  explanation: {
    what: 'The forecasting engine projects headline CPI inflation to rise moderately from 3.8% to 4.1% next quarter, reaching 4.8% by 2027 Q1 before stabilizing near 4.6%, remaining comfortably within the 4±2% target corridor.',
    why: 'Key upward contributions come from periodic seasonal food supply swings (+32% SHAP share), global energy price uncertainty (+22%), and resilient urban discretionary demand (+14%). The primary downward anchor is the lagged discipline of monetary policy (-20%).',
    soWhat: 'A projected 4.1% to 4.8% inflation trajectory represents manageable price increases, allowing real wage growth (+2.4%) to remain positive and protecting household purchasing power.',
    caveat: 'Inflation forecasts exhibit widening prediction intervals (4.0%–5.6% at 4 quarters). Unfavourable weather events (El Niño/monsoon deficits) represent asymmetric upside tail risk.'
  }
};

// Target 3: USD / INR Exchange Rate Forecast Trajectory (Spot Value)
export const USDINR_FORECAST_DATA = {
  targetId: 'usdinr',
  targetName: 'USD / INR Spot Exchange Rate',
  shortName: 'USD/INR Currency',
  unit: '₹ per $',
  currentValue: 84.15,
  currentPeriod: '2026 Q2',
  baselineMean: 82.50,
  historicalTrend: 'Orderly, low-volatility adjustment managed by RBI foreign exchange market operations with $680B+ reserves.',

  horizons: [
    { id: '1Q', label: '1 Quarter Ahead (2026 Q3)', point: 84.40, range80: '83.90 – 84.90', range95: '83.40 – 85.40', confidence: 'High' },
    { id: '2Q', label: '2 Quarters Ahead (2026 Q4)', point: 84.75, range80: '84.10 – 85.40', range95: '83.50 – 86.00', confidence: 'High' },
    { id: '4Q', label: '4 Quarters Ahead (2027 Q2)', point: 85.30, range80: '84.40 – 86.20', range95: '83.60 – 87.10', confidence: 'Medium' },
    { id: '8Q', label: '8 Quarters Ahead (2028 Q2)', point: 86.20, range80: '84.80 – 87.60', range95: '83.80 – 88.70', confidence: 'Medium' }
  ],

  timeSeries: [
    { period: '2023 Q1', actual: 82.20, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2023 Q2', actual: 82.00, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2023 Q3', actual: 83.10, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2023 Q4', actual: 83.20, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q1', actual: 83.00, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q2', actual: 83.50, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q3', actual: 83.70, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q4', actual: 83.90, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q1', actual: 83.80, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q2', actual: 83.90, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q3', actual: 84.00, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q4', actual: 84.10, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2026 Q1', actual: 84.10, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2026 Q2', actual: 84.15, forecast: 84.15, lower80: 84.15, upper80: 84.15, lower95: 84.15, upper95: 84.15, arima: 84.15, xgb: 84.15, lstm: 84.15 },
    // Forecast Horizon
    { period: '2026 Q3 (F)', actual: null, forecast: 84.40, lower80: 83.90, upper80: 84.90, lower95: 83.40, upper95: 85.40, arima: 84.30, xgb: 84.35, lstm: 84.45 },
    { period: '2026 Q4 (F)', actual: null, forecast: 84.75, lower80: 84.10, upper80: 85.40, lower95: 83.50, upper95: 86.00, arima: 84.50, xgb: 84.70, lstm: 84.80 },
    { period: '2027 Q1 (F)', actual: null, forecast: 85.05, lower80: 84.30, upper80: 85.80, lower95: 83.60, upper95: 86.50, arima: 84.70, xgb: 85.00, lstm: 85.15 },
    { period: '2027 Q2 (F)', actual: null, forecast: 85.30, lower80: 84.40, upper80: 86.20, lower95: 83.60, upper95: 87.10, arima: 84.90, xgb: 85.25, lstm: 85.40 },
    { period: '2027 Q3 (F)', actual: null, forecast: 85.60, lower80: 84.50, upper80: 86.70, lower95: 83.70, upper95: 87.60, arima: 85.10, xgb: 85.50, lstm: 85.70 },
    { period: '2027 Q4 (F)', actual: null, forecast: 85.90, lower80: 84.70, upper80: 87.10, lower95: 83.75, upper95: 88.10, arima: 85.30, xgb: 85.80, lstm: 86.05 },
    { period: '2028 Q1 (F)', actual: null, forecast: 86.10, lower80: 84.80, upper80: 87.40, lower95: 83.80, upper95: 88.50, arima: 85.50, xgb: 86.00, lstm: 86.25 },
    { period: '2028 Q2 (F)', actual: null, forecast: 86.20, lower80: 84.80, upper80: 87.60, lower95: 83.80, upper95: 88.70, arima: 85.60, xgb: 86.10, lstm: 86.35 }
  ],

  shapAttributions: [
    { feature: 'US Federal Reserve / Global Interest Differential', contribution: +0.34, percentage: '34%', direction: 'upward', details: 'Spread between US Treasury yields and Indian G-Sec yields driving cross-border portfolio rebalancing.' },
    { feature: 'Merchandise Trade Deficit & Crude Oil Import Invoices', contribution: +0.26, percentage: '26%', direction: 'upward', details: 'Monthly dollar demand from state oil refiners to settle overseas energy shipments.' },
    { feature: 'Services Surplus & Remittance Inflows Buffer', contribution: -0.22, percentage: '22%', direction: 'downward', details: 'Strong invisible services export receipts (+$12B/mo) and record non-resident diaspora remittances (+$115B/yr).' },
    { feature: 'Foreign Institutional Investor (FII/FDI) Net Flows', contribution: -0.12, percentage: '12%', direction: 'downward', details: 'Net equity and debt capital inflows into Indian financial markets.' },
    { feature: 'RBI Foreign Exchange Market Interventions', contribution: -0.06, percentage: '6%', direction: 'downward', details: 'Central bank active smoothing of two-way volatility using spot and forward book.' }
  ],

  explanation: {
    what: 'The model estimates a gradual, orderly rupee adjustment towards ₹85.30 by mid-2027 and ₹86.20 by 2028 Q2, reflecting natural inflation differentials (~2–3% annual nominal drift).',
    why: 'Interest rate differentials with global markets and merchandise import bills exert moderate upward pressure, buffered significantly by strong software/GCC export inflows and high RBI FX reserves ($680B+).',
    soWhat: 'A controlled 1.5–2% annual nominal adjustment supports export price competitiveness (IT, textiles, pharma) while preventing disruptive import inflation shocks.',
    caveat: 'Sudden global geopolitical escalations or oil price spikes could cause short-term pressure toward upper intervals (₹86.20+).'
  }
};

// Target 4: NIFTY 50 Benchmark Index Forecast Trajectory
export const NIFTY_FORECAST_DATA = {
  targetId: 'nifty',
  targetName: 'NIFTY 50 Benchmark Index Level',
  shortName: 'NIFTY 50 Market Index',
  unit: 'Index Points',
  currentValue: 25420,
  currentPeriod: '2026 Q2',
  baselineMean: 22000,
  historicalTrend: 'Long-term compounding reflecting corporate earnings growth, expanding domestic retail systematic investments (SIPs), and macroeconomic stability.',

  horizons: [
    { id: '1Q', label: '1 Quarter Ahead (2026 Q3)', point: 25950, range80: '24800 – 27100', range95: '23900 – 28000', confidence: 'High' },
    { id: '2Q', label: '2 Quarters Ahead (2026 Q4)', point: 26600, range80: '25100 – 28100', range95: '24000 – 29200', confidence: 'Medium' },
    { id: '4Q', label: '4 Quarters Ahead (2027 Q2)', point: 27800, range80: '25800 – 29800', range95: '24200 – 31400', confidence: 'Medium' },
    { id: '8Q', label: '8 Quarters Ahead (2028 Q2)', point: 29800, range80: '26900 – 32700', range95: '24500 – 35100', confidence: 'Low (Market Volatility)' }
  ],

  timeSeries: [
    { period: '2023 Q1', actual: 17359, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2023 Q2', actual: 19189, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2023 Q3', actual: 19638, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2023 Q4', actual: 21731, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q1', actual: 22326, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q2', actual: 24010, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q3', actual: 25810, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2024 Q4', actual: 24500, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q1', actual: 24900, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q2', actual: 25150, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q3', actual: 25300, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2025 Q4', actual: 25380, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2026 Q1', actual: 25400, forecast: null, lower80: null, upper80: null, lower95: null, upper95: null, arima: null, xgb: null, lstm: null },
    { period: '2026 Q2', actual: 25420, forecast: 25420, lower80: 25420, upper80: 25420, lower95: 25420, upper95: 25420, arima: 25420, xgb: 25420, lstm: 25420 },
    // Forecast Horizon
    { period: '2026 Q3 (F)', actual: null, forecast: 25950, lower80: 24800, upper80: 27100, lower95: 23900, upper95: 28000, arima: 25600, xgb: 25850, lstm: 26050 },
    { period: '2026 Q4 (F)', actual: null, forecast: 26600, lower80: 25100, upper80: 28100, lower95: 24000, upper95: 29200, arima: 26100, xgb: 26500, lstm: 26750 },
    { period: '2027 Q1 (F)', actual: null, forecast: 27250, lower80: 25500, upper80: 29000, lower95: 24100, upper95: 30400, arima: 26500, xgb: 27100, lstm: 27400 },
    { period: '2027 Q2 (F)', actual: null, forecast: 27800, lower80: 25800, upper80: 29800, lower95: 24200, upper95: 31400, arima: 26900, xgb: 27650, lstm: 28000 },
    { period: '2027 Q3 (F)', actual: null, forecast: 28400, lower80: 26100, upper80: 30700, lower95: 24300, upper95: 32500, arima: 27300, xgb: 28200, lstm: 28650 },
    { period: '2027 Q4 (F)', actual: null, forecast: 29100, lower80: 26500, upper80: 31700, lower95: 24400, upper95: 33800, arima: 27700, xgb: 28900, lstm: 29350 },
    { period: '2028 Q1 (F)', actual: null, forecast: 29500, lower80: 26700, upper80: 32300, lower95: 24450, upper95: 34500, arima: 28000, xgb: 29300, lstm: 29750 },
    { period: '2028 Q2 (F)', actual: null, forecast: 29800, lower80: 26900, upper80: 32700, lower95: 24500, upper95: 35100, arima: 28300, xgb: 29600, lstm: 30100 }
  ],

  shapAttributions: [
    { feature: 'Corporate Earnings Growth (PAT Expansion)', contribution: +0.36, percentage: '36%', direction: 'upward', details: 'Underlying double-digit corporate earnings growth driven by banking credit expansion and manufacturing.' },
    { feature: 'Domestic Mutual Fund SIP Inflows ($2.5B+/mo)', contribution: +0.28, percentage: '28%', direction: 'upward', details: 'Structural domestic retail financialization creating a resilient liquidity floor against foreign selling.' },
    { feature: 'Policy Interest Rate Easing Cycle (Lower Discount Rate)', contribution: +0.18, percentage: '18%', direction: 'upward', details: 'RBI policy repo rate cuts improving equity valuation multiples relative to fixed income.' },
    { feature: 'Global Risk Sentiment & US Equity Spillovers', contribution: -0.10, percentage: '10%', direction: 'downward', details: 'Volatility in global benchmark indices and geopolitical risk-off episodes.' },
    { feature: 'Valuation Multiples Friction (Trailing P/E >22.5x)', contribution: -0.08, percentage: '8%', direction: 'downward', details: 'Elevated starting multiples limiting immediate price-to-earnings multiple expansion without earnings delivery.' }
  ],

  explanation: {
    what: 'The model estimates NIFTY 50 to track towards 27,800 by mid-2027 and approach 29,800 by mid-2028, supported by 12–14% annual corporate earnings growth and robust domestic SIP liquidity.',
    why: 'Key upward attributions are corporate earnings delivery (+36% SHAP share) and resilient domestic retail SIP inflows (+28%). High starting valuations (-8%) act as a normalizing dampener.',
    soWhat: 'Market expansion reflects fundamental real-economy growth rather than purely speculative leverage.',
    caveat: 'Equity indices carry wide uncertainty intervals (95% range: 24,200 to 31,400 at 4 quarters). Model estimates do not constitute investment advice or guarantee future performance.'
  }
};

// Growth vs Price Stability (GDP vs CPI Cross-Indicator Synchronized Timeline)
export const GROWTH_VS_INFLATION_TIMELINE = [
  { period: '2023 Q1', gdp: 7.1, cpi: 5.7, regime: 'High Inflation Burden', desc: 'CPI at 5.7% eroded household purchasing power while GDP grew at 7.1%.' },
  { period: '2023 Q2', gdp: 7.8, cpi: 5.4, regime: 'Early Disinflation', desc: 'GDP surged to 7.8% as public capex kicked in while inflation began gradual cooling.' },
  { period: '2023 Q3', gdp: 7.6, cpi: 5.1, regime: 'Growth with Disinflation', desc: 'Services exports cushioned output while food prices stabilized.' },
  { period: '2023 Q4', gdp: 8.2, cpi: 5.5, regime: 'Strong Output Surge', desc: 'Peak quarterly GDP growth of 8.2% with temporary festival food price uptick.' },
  { period: '2024 Q1', gdp: 7.8, cpi: 5.1, regime: 'Sustained Expansion', desc: 'High manufacturing growth and moderating core inflation.' },
  { period: '2024 Q2', gdp: 7.4, cpi: 4.8, regime: 'Target Re-entry', desc: 'Headline CPI fell below 5% into the comfort band.' },
  { period: '2024 Q3', gdp: 7.2, cpi: 4.5, regime: 'Cooling Price Pressure', desc: 'Commodity cooling helped both industrial margins and consumer sentiment.' },
  { period: '2024 Q4', gdp: 7.5, cpi: 4.6, regime: 'Stable Equilibrium', desc: 'Strong rural demand post-monsoon supported 7.5% GDP.' },
  { period: '2025 Q1', gdp: 7.3, cpi: 4.3, regime: 'Goldilocks Phase', desc: 'Solid growth with low inflation.' },
  { period: '2025 Q2', gdp: 7.4, cpi: 4.1, regime: 'Goldilocks Phase', desc: 'Rate cuts initiated as inflation firmly anchored.' },
  { period: '2025 Q3', gdp: 7.5, cpi: 4.2, regime: 'Accommodative Stance', desc: 'Monetary easing supported banking credit growth.' },
  { period: '2025 Q4', gdp: 7.3, cpi: 4.0, regime: 'Target Alignment', desc: 'Inflation hits exact 4.0% RBI target anchor.' },
  { period: '2026 Q1', gdp: 7.4, cpi: 3.9, regime: 'Sub-4% Disinflation', desc: 'Favourable supply chain logistics and grain buffer stocks.' },
  { period: '2026 Q2', gdp: 7.4, cpi: 3.8, regime: 'Current Observation (NOW)', desc: 'Current benchmark: High growth (7.4%) alongside mild inflation (3.8%).' },
  // Forecasted Synchronized Periods
  { period: '2026 Q3 (F)', gdpForecast: 7.6, cpiForecast: 4.1, regime: 'Forecasted Expansion', desc: 'Output accelerates slightly as consumption improves, modest inflation uptick.' },
  { period: '2026 Q4 (F)', gdpForecast: 7.8, cpiForecast: 4.4, regime: 'Forecasted Expansion', desc: 'Strong seasonal capex delivery; food cycles push CPI to 4.4%.' },
  { period: '2027 Q1 (F)', gdpForecast: 8.1, cpiForecast: 4.8, regime: 'Demand Expansion Phase', desc: 'Peak projected growth (8.1%) accompanied by higher price pressure (4.8%).' },
  { period: '2027 Q2 (F)', gdpForecast: 7.9, cpiForecast: 4.7, regime: 'Balanced Moderate Phase', desc: 'Growth stabilizes near 7.9%, inflation plateauing around 4.7%.' }
];

// Interactive Transmission Channels between Real Economy and Financial Markets
export const TRANSMISSION_REGIMES = [
  {
    id: 'inflation_market',
    title: 'Inflation ↔ Market & Rates Channel',
    summary: 'How shifting inflation dynamics transmit to interest rate expectations, systemic liquidity, and equity valuation multiples.',
    nodes: [
      { step: '1. CPI Inflation Change', detail: 'Food, fuel, or core consumer prices shift relative to the central bank target (4%).' },
      { step: '2. Monetary Policy Stance', detail: 'RBI adjusts repo rate and liquidity operations; bond yields reprice immediately.' },
      { step: '3. Financial Conditions Tighten/Ease', detail: 'Commercial borrowing rates and corporate bond spreads adjust across banks.' },
      { step: '4. Sectoral Equity Dispersion', detail: 'Rate-sensitive sectors (Banking, Real Estate, Auto) respond differently than defensive sectors (FMCG, IT, Pharma).' },
      { step: '5. Real Economy Feedback', detail: 'Altered cost of capital modifies private investment and consumer EMI burdens over 6–18 months.' }
    ]
  },
  {
    id: 'currency_transmission',
    title: 'Rupee Exchange Rate ↔ Economic Sectors',
    summary: 'How USD/INR movements create divergent impacts across export-oriented versus import-dependent industries.',
    nodes: [
      { step: '1. Exchange Rate Movement', detail: 'USD/INR shifts due to global interest differentials, trade deficits, or crude oil prices.' },
      { step: '2. Landed Import Cost Shift', detail: 'Rupee costs for crude oil, electronics, and fertilizers adjust instantly.' },
      { step: '3. Export Competitiveness', detail: 'IT services, textiles, and pharma exporters experience changed rupee revenue realization.' },
      { step: '4. Corporate Margin Impact', detail: 'Import-heavy sectors face input cost squeeze while exporters see margin expansion.' },
      { step: '5. Consumer Inflation & Current Account', detail: 'Pass-through to headline consumer prices modulates trade balance deficits.' }
    ]
  },
  {
    id: 'growth_earnings',
    title: 'Real GDP Growth ↔ Corporate Earnings & CapEx',
    summary: 'How real aggregate production expansion fuels corporate top-line revenues and factory investments.',
    nodes: [
      { step: '1. Real GDP Acceleration', detail: 'Public capex and consumption expand aggregate real output beyond 7.4%.' },
      { step: '2. Industrial Capacity Utilization', detail: 'Factories reach high operating thresholds (>76%), necessitating capacity additions.' },
      { step: '3. Corporate Revenue & Earnings Growth', detail: 'Operating leverage boosts corporate profit after tax (PAT) across cyclicals.' },
      { step: '4. Financial Market Capital Formation', detail: 'Equity markets re-rate earnings trajectories; primary market IPOs and QIPs expand.' },
      { step: '5. Private CapEx Renaissance', detail: 'Firms deploy retained profits into greenfield industrial facilities, creating jobs.' }
    ]
  },
  {
    id: 'liquidity_money_market',
    title: 'Systemic Liquidity ↔ Money Market Transmission',
    summary: 'How RBI liquidity operations anchor overnight money market rates and pass through to bank lending.',
    nodes: [
      { step: '1. Net LAF Management', detail: 'RBI conducts repo, reverse repo, and SDF operations to regulate banking surplus.' },
      { step: '2. WACR Interbank Anchor', detail: 'Weighted Average Call Rate settles comfortably within the policy corridor.' },
      { step: '3. Short-Term Paper & T-Bill Pricing', detail: 'Commercial paper (CP) and Certificate of Deposit (CD) yields align with policy rates.' },
      { step: '4. Bank Lending & Deposit Pricing', detail: 'External Benchmark Rates (EBLR) update immediately; MCLR adjusts with time lag.' },
      { step: '5. Aggregate Credit Expansion', detail: 'Retail and MSME credit growth expands or contracts based on overall financial conditions.' }
    ]
  }
];
