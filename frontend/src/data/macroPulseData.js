// Macroeconomic Pulse Data Module (Real Economy Indicators & Deep Historical Trends)
// Covers: Real GDP, Inflation (Headline, Food, Core), Labour/Unemployment, Industrial Production (IIP),
// Trade (Exports, Imports, Trade Balance), Fiscal indicators, and Regional Economic Divergence.
// Explicitly labeled as DEMO DATA for economic intelligence simulation.

export const MACRO_PULSE_INDICATORS = [
  {
    id: 'gdp',
    name: 'Real GDP Growth',
    category: 'Output & Real Growth',
    current: '7.4%',
    previous: '7.3%',
    change: '+0.10 pp',
    direction: 'up',
    trend: 'Expansionary',
    dataPeriod: 'Q1 2026 (Quarter ended March 2026)',
    lastUpdated: 'May 31, 2026',
    source: 'Ministry of Statistics & Programme Implementation (MoSPI / NSO)',
    frequency: 'Quarterly',
    confidenceLevel: 'High (Official Revised Est.)',
    sparkline: [6.8, 7.2, 7.8, 7.5, 7.9, 7.3, 7.1, 7.8, 8.2, 7.4, 7.2, 7.5, 7.3, 7.4, 7.4],
    shortDesc: 'Inflation-adjusted annual growth in total economic value created across agriculture, industry, and services.',
    story: 'Growth is supported by robust public infrastructure capital expenditure and steady high-tech services exports, compensating for uneven private corporate investment.',
    breakdown: [
      { label: 'Services Sector', value: '+8.1% YoY', share: '54.6% of GVA' },
      { label: 'Manufacturing & Industry', value: '+6.9% YoY', share: '28.2% of GVA' },
      { label: 'Agriculture & Allied', value: '+3.8% YoY', share: '17.2% of GVA' }
    ]
  },
  {
    id: 'cpi',
    name: 'CPI Headline Inflation',
    category: 'Prices & Purchasing Power',
    current: '3.8%',
    previous: '3.9%',
    change: '-0.10 pp',
    direction: 'down',
    trend: 'Within Target (4.0% ± 2%)',
    dataPeriod: 'August 2026',
    lastUpdated: 'Sept 12, 2026',
    source: 'National Statistical Office (NSO) / MoSPI',
    frequency: 'Monthly',
    confidenceLevel: 'High',
    sparkline: [6.4, 7.1, 6.8, 6.2, 5.7, 5.4, 5.1, 4.8, 4.5, 4.6, 4.3, 4.1, 4.2, 4.0, 3.9, 3.8],
    shortDesc: 'Year-on-year percentage change in the Consumer Price Index (Combined Urban + Rural basket).',
    story: 'Disinflation is led by cooling vegetable prices following normal kharif harvesting and moderate international crude import prices.',
    breakdown: [
      { label: 'Food & Beverage CPI (CFPI)', value: '3.7% YoY', share: '45.86% Weight' },
      { label: 'Core CPI (Ex-Food & Fuel)', value: '3.3% YoY', share: '47.30% Weight' },
      { label: 'Fuel & Light Index', value: '2.9% YoY', share: '6.84% Weight' }
    ]
  },
  {
    id: 'employment',
    name: 'Unemployment Rate',
    category: 'Labour Market',
    current: '5.3%',
    previous: '5.4%',
    change: '-0.10 pp',
    direction: 'down',
    trend: 'Gradual Easing',
    dataPeriod: 'August 2026',
    lastUpdated: 'Sept 15, 2026',
    source: 'Periodic Labour Force Survey (PLFS / MoSPI) & Simulation',
    frequency: 'Monthly / Quarterly',
    confidenceLevel: 'Medium (Survey Sampling)',
    sparkline: [7.9, 7.6, 7.2, 6.9, 6.6, 6.4, 6.2, 6.0, 5.8, 5.7, 5.6, 5.5, 5.4, 5.3],
    shortDesc: 'Proportion of active labour force actively seeking employment but unable to find work.',
    story: 'Headline rate improvement is bolstered by urban construction hiring and digital gig absorption; however, informal underemployment and female labour participation gaps require careful nuance.',
    breakdown: [
      { label: 'Urban Unemployment', value: '6.4%', share: 'Formal & Gig Services' },
      { label: 'Rural Unemployment', value: '4.8%', share: 'Agri & Construction' },
      { label: 'Labour Force Participation (LFPR)', value: '54.2%', share: 'Working-age cohort' }
    ]
  },
  {
    id: 'iip',
    name: 'Industrial Production (IIP)',
    category: 'Manufacturing & Industrial Output',
    current: '+5.2%',
    previous: '+4.8%',
    change: '+0.40 pp',
    direction: 'up',
    trend: 'Steady Momentum',
    dataPeriod: 'July 2026',
    lastUpdated: 'Sept 12, 2026',
    source: 'Central Statistics Office (CSO) / MoSPI',
    frequency: 'Monthly',
    confidenceLevel: 'High',
    sparkline: [2.8, 4.1, 5.6, 3.9, 4.4, 5.1, 4.2, 5.8, 4.6, 5.0, 4.8, 5.2],
    shortDesc: 'Composite volume index tracking output changes across manufacturing factories, mines, and electricity utilities.',
    story: 'Capital goods and infrastructure production continue to outperform consumer non-durables, highlighting the investment-led nature of domestic expansion.',
    breakdown: [
      { label: 'Capital Goods Output', value: '+8.4% YoY', share: 'Machinery & Equipment' },
      { label: 'Electricity Generation', value: '+7.1% YoY', share: 'Grid Power Demand' },
      { label: 'Consumer Non-Durables', value: '+3.1% YoY', share: 'Packaged Goods & Fasteners' }
    ]
  },
  {
    id: 'exports',
    name: 'Merchandise & Services Exports',
    category: 'External Sector & Trade',
    current: '$68.4 Billion',
    previous: '$67.1 Billion',
    change: '+$1.30B (+1.94%)',
    direction: 'up',
    trend: 'Resilient High-Tech & Services',
    dataPeriod: 'August 2026',
    lastUpdated: 'Sept 15, 2026',
    source: 'Ministry of Commerce & Industry (DGCI&S)',
    frequency: 'Monthly',
    confidenceLevel: 'High',
    sparkline: [58.2, 60.5, 63.1, 64.8, 65.2, 66.0, 67.1, 68.4],
    shortDesc: 'Total monthly dollar value of goods shipments and international services billings from India.',
    story: 'Software engineering, Global Capability Centers (GCCs), and electronics assembly continue to drive structural export resilience despite sluggish traditional European merchandise demand.',
    breakdown: [
      { label: 'Services Exports', value: '$34.2 Billion', share: 'Software, GCCs, Consulting' },
      { label: 'Merchandise Exports', value: '$34.2 Billion', share: 'Electronics, Pharma, Engineering' }
    ]
  },
  {
    id: 'imports',
    name: 'Merchandise & Services Imports',
    category: 'External Sector & Trade',
    current: '$74.8 Billion',
    previous: '$73.5 Billion',
    change: '+$1.30B (+1.77%)',
    direction: 'up',
    trend: 'Driven by Capital Goods & Crude',
    dataPeriod: 'August 2026',
    lastUpdated: 'Sept 15, 2026',
    source: 'Ministry of Commerce & Industry (DGCI&S)',
    frequency: 'Monthly',
    confidenceLevel: 'High',
    sparkline: [66.5, 68.2, 71.0, 72.4, 73.1, 73.8, 73.5, 74.8],
    shortDesc: 'Total monthly dollar bill for foreign energy, commodities, machinery, and commercial services.',
    story: 'Crude petroleum, electronics components, and specialized industrial equipment constitute over 60% of the aggregate import basket.',
    breakdown: [
      { label: 'Crude Oil & Petroleum', value: '$16.8 Billion', share: 'Energy Imports' },
      { label: 'Electronic Components', value: '$8.4 Billion', share: 'Production Inputs' },
      { label: 'Gold & Precious Metals', value: '$4.1 Billion', share: 'Consumer Discretionary' }
    ]
  },
  {
    id: 'trade_balance',
    name: 'Net Trade Balance',
    category: 'External Sector & Trade',
    current: '-$6.4 Billion',
    previous: '-$6.4 Billion',
    change: '$0.00B (Stable)',
    direction: 'flat',
    trend: 'Manageable CAD (<1.2% GDP)',
    dataPeriod: 'August 2026',
    lastUpdated: 'Sept 15, 2026',
    source: 'Ministry of Commerce & Industry / RBI',
    frequency: 'Monthly',
    confidenceLevel: 'High',
    sparkline: [-8.3, -7.7, -7.9, -7.6, -7.9, -7.8, -6.4, -6.4],
    shortDesc: 'Combined merchandise deficit minus robust invisible services surplus.',
    story: 'India\'s merchandise trade deficit (-$18.4B) is significantly offset by a persistent monthly services trade surplus (+$12.0B), maintaining external stability.',
    breakdown: [
      { label: 'Merchandise Deficit', value: '-$18.4 Billion', share: 'Goods Trade Gap' },
      { label: 'Services Surplus', value: '+$12.0 Billion', share: 'Software & Knowledge Trade' },
      { label: 'Current Account Deficit', value: '1.1% of GDP', share: 'Sustainable Level' }
    ]
  },
  {
    id: 'fiscal_deficit',
    name: 'Fiscal Deficit (% of GDP)',
    category: 'Public Finance',
    current: '4.3%',
    previous: '4.4%',
    change: '-0.10 pp',
    direction: 'down',
    trend: 'Fiscal Consolidation Glidepath',
    dataPeriod: 'FY 2025-26 Budget Estimate',
    lastUpdated: 'July 2026',
    source: 'Controller General of Accounts (CGA) / Ministry of Finance',
    frequency: 'Monthly / Annual',
    confidenceLevel: 'High',
    sparkline: [6.8, 6.4, 5.9, 5.4, 5.1, 4.8, 4.5, 4.3],
    shortDesc: 'Gross borrowing required by the Union Government expressed as a proportion of nominal GDP.',
    story: 'Consolidation is supported by strong direct tax compliance and GST collections (~₹1.85 Lakh Cr/mo), protecting budgetary allocations for capital expenditure.',
    breakdown: [
      { label: 'Monthly GST Revenue', value: '₹1.87 Lakh Cr', share: '+10.4% YoY' },
      { label: 'Union Capital Outlay', value: '3.4% of GDP', share: 'Railways, Highways, Energy' },
      { label: 'Debt-to-GDP Ratio', value: '55.8% (Center)', share: 'Consolidating downwards' }
    ]
  },
  {
    id: 'regional_dispersion',
    name: 'State Economic Divergence',
    category: 'Regional Economy',
    current: '2.8 pp Spread',
    previous: '3.1 pp Spread',
    change: '-0.30 pp',
    direction: 'down',
    trend: 'Gradual Regional Convergence',
    dataPeriod: 'FY 2025-26 State Estimates',
    lastUpdated: 'August 2026',
    source: 'State Directorate of Economics & Statistics / NITI Aayog',
    frequency: 'Annual / State Budgets',
    confidenceLevel: 'Medium',
    sparkline: [4.2, 3.8, 3.6, 3.4, 3.2, 3.1, 2.8],
    shortDesc: 'Spread between the fastest-growing major state GSDP and the national average growth rate.',
    story: 'Southern and Western manufacturing/tech hubs lead headline GSDP, while Eastern freight corridor connectivity is narrowing industrialization disparities.',
    breakdown: [
      { label: 'Top Growth States', value: '8.2% – 8.8%', share: 'Karnataka, Gujarat, Tamil Nadu, AP' },
      { label: 'National Average', value: '7.4%', share: 'All-India Real GDP' },
      { label: 'Inflation Dispersion', value: '2.9% – 5.1%', share: 'State CPI Variation' }
    ]
  }
];

// Interactive Multi-Horizon Datasets for Macro Trend Analysis (1M, 3M, 6M, 1Y, 5Y, MAX)
export const MACRO_TREND_DATA = {
  gdp: {
    '1M': [
      { date: 'Aug W1', gdp: 7.35, gva: 7.10, industry: 6.8, services: 8.0 },
      { date: 'Aug W2', gdp: 7.38, gva: 7.12, industry: 6.85, services: 8.05 },
      { date: 'Aug W3', gdp: 7.40, gva: 7.15, industry: 6.90, services: 8.10 },
      { date: 'Aug W4', gdp: 7.40, gva: 7.15, industry: 6.90, services: 8.10 }
    ],
    '3M': [
      { date: 'June 2026', gdp: 7.30, gva: 7.05, industry: 6.70, services: 7.95 },
      { date: 'July 2026', gdp: 7.35, gva: 7.10, industry: 6.80, services: 8.00 },
      { date: 'August 2026', gdp: 7.40, gva: 7.15, industry: 6.90, services: 8.10 }
    ],
    '6M': [
      { date: 'Mar 2026', gdp: 7.25, gva: 7.00, industry: 6.60, services: 7.90 },
      { date: 'Apr 2026', gdp: 7.30, gva: 7.05, industry: 6.65, services: 7.95 },
      { date: 'May 2026', gdp: 7.32, gva: 7.08, industry: 6.70, services: 7.98 },
      { date: 'Jun 2026', gdp: 7.35, gva: 7.10, industry: 6.75, services: 8.02 },
      { date: 'Jul 2026', gdp: 7.38, gva: 7.12, industry: 6.85, services: 8.06 },
      { date: 'Aug 2026', gdp: 7.40, gva: 7.15, industry: 6.90, services: 8.10 }
    ],
    '1Y': [
      { date: '2025 Q3', gdp: 7.5, gva: 7.2, industry: 7.0, services: 8.2 },
      { date: '2025 Q4', gdp: 7.3, gva: 7.0, industry: 6.8, services: 8.0 },
      { date: '2026 Q1', gdp: 7.4, gva: 7.1, industry: 6.9, services: 8.1 },
      { date: '2026 Q2', gdp: 7.4, gva: 7.15, industry: 6.9, services: 8.1 }
    ],
    '5Y': [
      { date: '2021', gdp: 8.7, gva: 8.1, industry: 8.5, services: 9.0 },
      { date: '2022', gdp: 7.2, gva: 6.8, industry: 6.5, services: 7.8 },
      { date: '2023', gdp: 7.8, gva: 7.4, industry: 7.2, services: 8.4 },
      { date: '2024', gdp: 7.5, gva: 7.2, industry: 6.8, services: 8.2 },
      { date: '2025', gdp: 7.4, gva: 7.1, industry: 6.9, services: 8.1 },
      { date: '2026', gdp: 7.4, gva: 7.15, industry: 6.9, services: 8.1 }
    ],
    'MAX': [
      { date: '2018', gdp: 6.5, gva: 6.2, industry: 5.8, services: 7.2 },
      { date: '2019', gdp: 4.0, gva: 3.8, industry: 2.9, services: 5.5 },
      { date: '2020', gdp: -5.8, gva: -4.8, industry: -6.2, services: -6.0 },
      { date: '2021', gdp: 8.7, gva: 8.1, industry: 8.5, services: 9.0 },
      { date: '2022', gdp: 7.2, gva: 6.8, industry: 6.5, services: 7.8 },
      { date: '2023', gdp: 7.8, gva: 7.4, industry: 7.2, services: 8.4 },
      { date: '2024', gdp: 7.5, gva: 7.2, industry: 6.8, services: 8.2 },
      { date: '2025', gdp: 7.4, gva: 7.1, industry: 6.9, services: 8.1 },
      { date: '2026', gdp: 7.4, gva: 7.15, industry: 6.9, services: 8.1 }
    ]
  },
  inflation: {
    '1M': [
      { date: 'Day 1', cpi: 3.90, food: 3.80, core: 3.35 },
      { date: 'Day 10', cpi: 3.88, food: 3.75, core: 3.32 },
      { date: 'Day 20', cpi: 3.84, food: 3.72, core: 3.30 },
      { date: 'Day 30', cpi: 3.80, food: 3.70, core: 3.30 }
    ],
    '3M': [
      { date: 'June', cpi: 4.00, food: 4.10, core: 3.40 },
      { date: 'July', cpi: 3.90, food: 3.90, core: 3.35 },
      { date: 'August', cpi: 3.80, food: 3.70, core: 3.30 }
    ],
    '6M': [
      { date: 'Mar', cpi: 4.30, food: 4.50, core: 3.50 },
      { date: 'Apr', cpi: 4.15, food: 4.30, core: 3.45 },
      { date: 'May', cpi: 4.10, food: 4.20, core: 3.42 },
      { date: 'Jun', cpi: 4.00, food: 4.10, core: 3.40 },
      { date: 'Jul', cpi: 3.90, food: 3.90, core: 3.35 },
      { date: 'Aug', cpi: 3.80, food: 3.70, core: 3.30 }
    ],
    '1Y': [
      { date: '2025 Q3', cpi: 4.2, food: 4.4, core: 3.4 },
      { date: '2025 Q4', cpi: 4.0, food: 4.1, core: 3.4 },
      { date: '2026 Q1', cpi: 3.9, food: 3.9, core: 3.3 },
      { date: '2026 Q2', cpi: 3.8, food: 3.7, core: 3.3 }
    ],
    '5Y': [
      { date: '2021', cpi: 5.5, food: 6.2, core: 5.0 },
      { date: '2022', cpi: 6.7, food: 7.8, core: 5.6 },
      { date: '2023', cpi: 5.4, food: 6.1, core: 4.8 },
      { date: '2024', cpi: 4.8, food: 5.2, core: 3.9 },
      { date: '2025', cpi: 4.1, food: 4.3, core: 3.5 },
      { date: '2026', cpi: 3.8, food: 3.7, core: 3.3 }
    ],
    'MAX': [
      { date: '2017', cpi: 3.6, food: 2.2, core: 4.8 },
      { date: '2018', cpi: 3.9, food: 2.1, core: 5.5 },
      { date: '2019', cpi: 4.8, food: 5.8, core: 4.1 },
      { date: '2020', cpi: 6.2, food: 7.7, core: 5.2 },
      { date: '2021', cpi: 5.5, food: 6.2, core: 5.0 },
      { date: '2022', cpi: 6.7, food: 7.8, core: 5.6 },
      { date: '2023', cpi: 5.4, food: 6.1, core: 4.8 },
      { date: '2024', cpi: 4.8, food: 5.2, core: 3.9 },
      { date: '2025', cpi: 4.1, food: 4.3, core: 3.5 },
      { date: '2026', cpi: 3.8, food: 3.7, core: 3.3 }
    ]
  },
  employment: {
    '1M': [
      { date: 'Week 1', unemployment: 5.34, lfpr: 54.1, wages: 2.35 },
      { date: 'Week 2', unemployment: 5.32, lfpr: 54.15, wages: 2.38 },
      { date: 'Week 3', unemployment: 5.30, lfpr: 54.20, wages: 2.40 },
      { date: 'Week 4', unemployment: 5.30, lfpr: 54.20, wages: 2.40 }
    ],
    '3M': [
      { date: 'June', unemployment: 5.40, lfpr: 54.0, wages: 2.25 },
      { date: 'July', unemployment: 5.35, lfpr: 54.1, wages: 2.32 },
      { date: 'August', unemployment: 5.30, lfpr: 54.2, wages: 2.40 }
    ],
    '6M': [
      { date: 'Mar', unemployment: 5.50, lfpr: 53.8, wages: 2.10 },
      { date: 'Apr', unemployment: 5.45, lfpr: 53.9, wages: 2.18 },
      { date: 'May', unemployment: 5.42, lfpr: 54.0, wages: 2.22 },
      { date: 'Jun', unemployment: 5.40, lfpr: 54.0, wages: 2.25 },
      { date: 'Jul', unemployment: 5.35, lfpr: 54.1, wages: 2.32 },
      { date: 'Aug', unemployment: 5.30, lfpr: 54.2, wages: 2.40 }
    ],
    '1Y': [
      { date: '2025 Q3', unemployment: 5.4, lfpr: 53.8, wages: 2.0 },
      { date: '2025 Q4', unemployment: 5.4, lfpr: 53.9, wages: 2.2 },
      { date: '2026 Q1', unemployment: 5.3, lfpr: 54.1, wages: 2.3 },
      { date: '2026 Q2', unemployment: 5.3, lfpr: 54.2, wages: 2.4 }
    ],
    '5Y': [
      { date: '2021', unemployment: 7.7, lfpr: 48.5, wages: 0.5 },
      { date: '2022', unemployment: 6.6, lfpr: 50.2, wages: -0.3 },
      { date: '2023', unemployment: 6.1, lfpr: 51.8, wages: 0.9 },
      { date: '2024', unemployment: 5.7, lfpr: 53.1, wages: 1.6 },
      { date: '2025', unemployment: 5.4, lfpr: 53.9, wages: 2.1 },
      { date: '2026', unemployment: 5.3, lfpr: 54.2, wages: 2.4 }
    ],
    'MAX': [
      { date: '2019', unemployment: 6.1, lfpr: 47.5, wages: 1.1 },
      { date: '2020', unemployment: 10.4, lfpr: 46.2, wages: -1.8 },
      { date: '2021', unemployment: 7.7, lfpr: 48.5, wages: 0.5 },
      { date: '2022', unemployment: 6.6, lfpr: 50.2, wages: -0.3 },
      { date: '2023', unemployment: 6.1, lfpr: 51.8, wages: 0.9 },
      { date: '2024', unemployment: 5.7, lfpr: 53.1, wages: 1.6 },
      { date: '2025', unemployment: 5.4, lfpr: 53.9, wages: 2.1 },
      { date: '2026', unemployment: 5.3, lfpr: 54.2, wages: 2.4 }
    ]
  },
  trade: {
    '1M': [
      { date: 'W1', exports: 67.5, imports: 73.9, balance: -6.4 },
      { date: 'W2', exports: 67.8, imports: 74.2, balance: -6.4 },
      { date: 'W3', exports: 68.1, imports: 74.5, balance: -6.4 },
      { date: 'W4', exports: 68.4, imports: 74.8, balance: -6.4 }
    ],
    '3M': [
      { date: 'June', exports: 66.8, imports: 73.2, balance: -6.4 },
      { date: 'July', exports: 67.4, imports: 73.8, balance: -6.4 },
      { date: 'August', exports: 68.4, imports: 74.8, balance: -6.4 }
    ],
    '6M': [
      { date: 'Mar', exports: 65.5, imports: 72.8, balance: -7.3 },
      { date: 'Apr', exports: 65.8, imports: 73.0, balance: -7.2 },
      { date: 'May', exports: 66.2, imports: 73.1, balance: -6.9 },
      { date: 'Jun', exports: 66.8, imports: 73.2, balance: -6.4 },
      { date: 'Jul', exports: 67.4, imports: 73.8, balance: -6.4 },
      { date: 'Aug', exports: 68.4, imports: 74.8, balance: -6.4 }
    ],
    '1Y': [
      { date: '2025 Q3', exports: 63.8, imports: 71.5, balance: -7.7 },
      { date: '2025 Q4', exports: 65.0, imports: 72.6, balance: -7.6 },
      { date: '2026 Q1', exports: 66.8, imports: 73.2, balance: -6.4 },
      { date: '2026 Q2', exports: 68.4, imports: 74.8, balance: -6.4 }
    ],
    '5Y': [
      { date: '2021', exports: 45.2, imports: 52.8, balance: -7.6 },
      { date: '2022', exports: 54.1, imports: 65.2, balance: -11.1 },
      { date: '2023', exports: 59.8, imports: 68.4, balance: -8.6 },
      { date: '2024', exports: 62.5, imports: 70.2, balance: -7.7 },
      { date: '2025', exports: 65.0, imports: 72.6, balance: -7.6 },
      { date: '2026', exports: 68.4, imports: 74.8, balance: -6.4 }
    ],
    'MAX': [
      { date: '2018', exports: 42.0, imports: 49.5, balance: -7.5 },
      { date: '2019', exports: 43.5, imports: 50.8, balance: -7.3 },
      { date: '2020', exports: 38.2, imports: 41.5, balance: -3.3 },
      { date: '2021', exports: 45.2, imports: 52.8, balance: -7.6 },
      { date: '2022', exports: 54.1, imports: 65.2, balance: -11.1 },
      { date: '2023', exports: 59.8, imports: 68.4, balance: -8.6 },
      { date: '2024', exports: 62.5, imports: 70.2, balance: -7.7 },
      { date: '2025', exports: 65.0, imports: 72.6, balance: -7.6 },
      { date: '2026', exports: 68.4, imports: 74.8, balance: -6.4 }
    ]
  }
};
