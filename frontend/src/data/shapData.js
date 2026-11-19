// SHAP (SHapley Additive exPlanations) & ML Feature Attribution Data
// Prominently labelled as Model-based Association / Contribution (NOT Causal Proof).
// Explicitly covers: Real GDP Growth, CPI Inflation, USD/INR Exchange Rate, and Stock Market (NIFTY 50).

export const SHAP_EXPLANATIONS = {
  inflation: {
    id: 'inflation',
    targetName: 'CPI INFLATION RATE (3.8%)',
    baseValue: 4.5, // Historical mean
    movement: 'Decline of 0.7 percentage points relative to historical baseline',
    anomalyScore: 'Normal variance (Z-score = -0.42)',
    isAnomaly: false,
    disclaimer: 'Model-based statistical association / feature contribution. Feature importance explains model output and does NOT prove causality.',
    factors: [
      { feature: 'Food & Agricultural Mandi Prices', contribution: -0.32, percentage: '32%', direction: 'downward', details: 'Normal monsoon yields & stabilised vegetable supplies in wholesale mandis' },
      { feature: 'Global Energy Commodity Prices (Brent Crude)', contribution: -0.21, percentage: '21%', direction: 'downward', details: 'Moderation in imported crude oil and global chemical feedstock prices' },
      { feature: 'Monetary Policy Rate Pass-Through Lag', contribution: -0.18, percentage: '18%', direction: 'downward', details: 'Lagged effect of prior interest rate tightening on consumer credit demand' },
      { feature: 'Domestic Urban Consumer Demand Pressure', contribution: +0.14, percentage: '14%', direction: 'upward', details: 'Resilient urban service spending and festival retail purchases exert modest upward pressure' },
      { feature: 'Exchange Rate Dynamics (USD/INR Pass-Through)', contribution: +0.08, percentage: '8%', direction: 'upward', details: 'Slight rupee depreciation raising landed costs of imported electronic inputs and edible oils' },
      { feature: 'Supply Chain Logistics & Freight Efficiency', contribution: -0.07, percentage: '7%', direction: 'downward', details: 'Dedicated freight corridors and GST electronic waybills reducing logistics markups' }
    ]
  },
  gdp: {
    id: 'gdp',
    targetName: 'REAL GDP GROWTH (7.4%)',
    baseValue: 6.2,
    movement: 'Expansion 1.2 percentage points above long-term trend baseline',
    anomalyScore: 'Moderate positive expansion (Z-score = +1.15)',
    isAnomaly: false,
    disclaimer: 'Model-based statistical association / feature contribution. Feature importance explains model output and does NOT prove causality.',
    factors: [
      { feature: 'Public Capital Investment (Union & State CapEx)', contribution: +0.38, percentage: '38%', direction: 'upward', details: 'Sustained public budget allocations to transport corridors, highways, ports, and power grid' },
      { feature: 'High-Tech & Knowledge Services Exports', contribution: +0.24, percentage: '24%', direction: 'upward', details: 'Global capability centers (GCCs) and digital software billing resilience' },
      { feature: 'Private Final Consumption Expenditure', contribution: +0.18, percentage: '18%', direction: 'upward', details: 'Urban discretionary demand and post-disinflation real wage purchasing power recovery' },
      { feature: 'Corporate Balance Sheet De-leveraging', contribution: +0.12, percentage: '12%', direction: 'upward', details: 'Decade-low non-performing assets (NPAs) enabling robust commercial credit expansion' },
      { feature: 'Global Merchandise Trade Headwinds', contribution: -0.10, percentage: '10%', direction: 'downward', details: 'Sluggish merchandise goods demand across key European and Asian trading partners' },
      { feature: 'Fiscal Consolidation Glidepath', contribution: -0.02, percentage: '2%', direction: 'downward', details: 'Union fiscal deficit reduction modestly trimming non-essential revenue subsidies' }
    ]
  },
  usdinr: {
    id: 'usdinr',
    targetName: 'USD / INR EXCHANGE RATE (₹84.15)',
    baseValue: 82.50,
    movement: 'Controlled nominal adjustment of 1.65 rupees over the multi-quarter window',
    anomalyScore: 'Low volatility regime (Orderly Central Bank Absorption)',
    isAnomaly: false,
    disclaimer: 'Model-based statistical association / feature contribution. Feature importance explains model output and does NOT prove causality.',
    factors: [
      { feature: 'US Fed & Global Benchmark Rate Differential', contribution: +0.34, percentage: '34%', direction: 'upward', details: 'Relative spread between US 10Y Treasuries and Indian Sovereign G-Secs' },
      { feature: 'Merchandise Trade Deficit & Petroleum Invoices', contribution: +0.26, percentage: '26%', direction: 'upward', details: 'Dollar demand from national oil companies to settle crude imports' },
      { feature: 'Services Trade Surplus & Remittance Inflows', contribution: -0.22, percentage: '22%', direction: 'downward', details: 'Invisibles export receipts (+$12B/mo) and record diaspora remittances buffering supply' },
      { feature: 'Foreign Portfolio (FII) & Direct (FDI) Inflows', contribution: -0.12, percentage: '12%', direction: 'downward', details: 'Net foreign equity and debt market capital allocations' },
      { feature: 'RBI Foreign Exchange Market Interventions', contribution: -0.06, percentage: '6%', direction: 'downward', details: 'Active central bank smoothing of speculative volatility via spot & forwards' }
    ]
  },
  nifty: {
    id: 'nifty',
    targetName: 'NIFTY 50 BENCHMARK (25,420 PTS)',
    baseValue: 22000,
    movement: 'Structural equity index expansion driven by earnings compounding and retail SIPs',
    anomalyScore: 'Steady valuation regime (P/E ~22.8x within historical fair value)',
    isAnomaly: false,
    disclaimer: 'Model-based statistical association / feature contribution. Feature importance explains model output and does NOT prove causality.',
    factors: [
      { feature: 'Corporate Earnings Delivery (Aggregate PAT Growth)', contribution: +0.36, percentage: '36%', direction: 'upward', details: 'Double-digit net profit growth across banking, auto, and domestic manufacturing' },
      { feature: 'Domestic Retail SIP Inflows ($2.5B+ / month)', contribution: +0.28, percentage: '28%', direction: 'upward', details: 'Structural domestic retail mutual fund inflows providing persistent buying support' },
      { feature: 'Monetary Easing Expectations (Lower Risk-Free Rate)', contribution: +0.18, percentage: '18%', direction: 'upward', details: 'Softening bond yields lowering the discount rate for long-duration equity cash flows' },
      { feature: 'Global Equity Market Sentiment & US Volatility', contribution: -0.10, percentage: '10%', direction: 'downward', details: 'Episodes of risk-off sentiment in US tech equities and global macro uncertainty' },
      { feature: 'Valuation Multiples Resistance (P/E >22.5x)', contribution: -0.08, percentage: '8%', direction: 'downward', details: 'Premium valuation relative to historical emerging market averages requiring earnings delivery' }
    ]
  },
  wages: {
    id: 'wages',
    targetName: 'REAL WAGE GROWTH (+2.4%)',
    baseValue: 0.5,
    movement: 'Positive rebound of 1.9 percentage points from inflation-dragged periods',
    anomalyScore: 'Recent trend break from 2022 stagnation',
    isAnomaly: true,
    anomalyNote: 'Recent real wage recovery represents a structural break relative to the 2021-2023 high-inflation period.',
    disclaimer: 'Model-based statistical association / feature contribution. Feature importance explains model output and does NOT prove causality.',
    factors: [
      { feature: 'Headline Disinflation (CPI Drop to 3.8%)', contribution: +0.42, percentage: '42%', direction: 'upward', details: 'Falling inflation rate directly stops purchasing power erosion' },
      { feature: 'Formal High-Skill Services Demand', contribution: +0.28, percentage: '28%', direction: 'upward', details: 'Tech, finance, and engineering salary index growth' },
      { feature: 'Informal Sector Productivity Lag', contribution: -0.20, percentage: '20%', direction: 'downward', details: 'Agricultural wage growth lags behind formal urban wage gains' },
      { feature: 'Labour Force Participation (LFPR)', contribution: -0.10, percentage: '10%', direction: 'downward', details: 'Increasing rural female labor entry increases low-skill labor supply' }
    ]
  }
};
