// Macroeconomic Relationship Explorer Dataset
// Rigorously distinguishes between statistical correlation, economic association, empirical causality, and model simulations.
// Explicitly displays "Correlation ≠ Causation" methodological guardrails.

export const RELATIONSHIPS_DATA = [
  {
    id: 'oil-inflation',
    title: 'Crude Oil Prices → Domestic Inflation',
    sourceVariable: 'Brent Crude Oil ($/bbl)',
    targetVariable: 'Headline CPI & Wholesale Fuel Inflation (%)',
    category: 'Supply-Side Shock',
    epistemicStatus: 'Strong Causal Transmission (Structural)',
    correlationCoeff: 0.68,
    timeLag: '1 to 2 Months',
    direction: 'Positive (+)',
    summary: 'Higher international crude prices raise refinery input costs, directly impacting domestic retail fuel and freight logistics expenses, which cascades into core goods and food prices.',
    steps: [
      { step: 1, title: 'Global Crude Price Increase', detail: 'International benchmark (Brent) surges due to geopolitical risks or OPEC+ production curbs.' },
      { step: 2, title: 'Refinery Gate Pricing Adjusts', detail: 'Indian public & private oil marketing companies (OMCs) face higher crude landing costs in USD.' },
      { step: 3, title: 'Transport Logistics Freight Pass-Through', detail: 'Diesel prices impact highway trucking freight rates across agricultural and industrial supply chains.' },
      { step: 4, title: 'WPI & CPI Inflation Realization', detail: 'Wholesale Fuel index rises immediately; CPI headline inflation responds with a 30 to 60-day lag.' }
    ],
    empiricalEvidence: 'Empirical econometric studies by RBI and IMF indicate that a permanent $10/barrel rise in crude oil adds approximately 30–40 basis points to Indian headline CPI inflation and widens the Current Account Deficit by 0.35% of GDP.',
    caveats: 'Government excise tax cuts or OMC margin buffers can temporarily absorb or delay domestic retail price pass-through, dampening observed statistical correlation over short windows.',
    scatterData: [
      { oil: 65, cpi: 3.2 },
      { oil: 72, cpi: 3.7 },
      { oil: 78, cpi: 4.1 },
      { oil: 85, cpi: 4.8 },
      { oil: 92, cpi: 5.4 },
      { oil: 105, cpi: 6.8 },
      { oil: 115, cpi: 7.4 }
    ]
  },
  {
    id: 'interest-investment',
    title: 'Policy Repo Rate → Private Corporate Investment',
    sourceVariable: 'RBI Policy Repo Rate (%)',
    targetVariable: 'Gross Fixed Capital Formation (GFCF) / Corporate Capex (%)',
    category: 'Monetary Transmission',
    epistemicStatus: 'Indirect Causal Association (Lagged Multi-Channel)',
    correlationCoeff: -0.52,
    timeLag: '3 to 5 Quarters',
    direction: 'Inverse (-)',
    summary: 'Higher policy interest rates raise commercial borrowing yields and mortgage costs, raising the hurdle rate for capital investment and moderating corporate debt expansion.',
    steps: [
      { step: 1, title: 'Repo Rate Hike Announced', detail: 'Central bank increases policy rate to curb aggregate demand and stabilize inflation expectations.' },
      { step: 2, title: 'Bank Lending Rates (MCLR/EBLR) Rise', detail: 'Commercial banks reset benchmark floating lending rates upward within 1 to 3 months.' },
      { step: 3, title: 'Corporate Cost of Capital Increases', detail: 'Financial hurdle rates for new plant construction, machinery procurement, and debt-funded M&A rise.' },
      { step: 4, title: 'Delayed Capex Realization', detail: 'Firms postpone non-essential capital projects until financial conditions ease and consumer demand solidifies.' }
    ],
    empiricalEvidence: 'Historical quarterly data illustrates that sustained monetary tightening cycles precede private corporate investment slowdowns with an average gestation lag of 9 to 15 months.',
    caveats: 'Public infrastructure capex can counteract this transmission by "crowding in" private contractors, keeping overall investment buoyant even during rate-hike cycles.',
    scatterData: [
      { repo: 4.0, investmentGrowth: 12.4 },
      { repo: 4.9, investmentGrowth: 10.8 },
      { repo: 5.5, investmentGrowth: 9.2 },
      { repo: 6.0, investmentGrowth: 8.4 },
      { repo: 6.5, investmentGrowth: 7.1 },
      { repo: 7.0, investmentGrowth: 5.6 }
    ]
  },
  {
    id: 'fx-importcosts',
    title: 'Exchange Rate Depreciation → Imported Input Costs',
    sourceVariable: 'USD/INR Depreciation (%)',
    targetVariable: 'Import Invoiced Prices & Core WPI (%)',
    category: 'Exchange Rate Pass-Through',
    epistemicStatus: 'Strong Causal Linkage (Exchange Rate Pass-Through)',
    correlationCoeff: 0.61,
    timeLag: '1 to 3 Months',
    direction: 'Positive (+)',
    summary: 'When the rupee depreciates against the US Dollar, domestic importers must pay more local currency per unit of invoiced raw materials, fertilizers, electronic chips, and oil.',
    steps: [
      { step: 1, title: 'Rupee Weakens Against Dollar', detail: 'External capital outflows or dollar strengthening drives USD/INR spot price higher.' },
      { step: 2, title: 'Customs Landed Value Rises', detail: 'Import invoices in USD require higher rupee outlays, increasing customs valuation and tariffs.' },
      { step: 3, title: 'Intermediate Manufacturing Squeeze', detail: 'Domestic assemblers of smartphones, automobiles, and pharmaceuticals face elevated bill-of-materials costs.' },
      { step: 4, title: 'Retail Consumer Price Index Pass-Through', detail: 'Producers pass on higher input costs to end-consumers or accept compressed operating profit margins.' }
    ],
    empiricalEvidence: 'Exchange rate pass-through (ERPT) to Indian consumer inflation is estimated at roughly 10–15 bps for every 5% permanent nominal depreciation.',
    caveats: 'Active hedging via currency derivatives and long-term bilateral supply contracts can delay immediate spot pass-through by several quarters.',
    scatterData: [
      { depreciation: -1.0, importInflation: 0.8 },
      { depreciation: 1.5, importInflation: 2.4 },
      { depreciation: 3.2, importInflation: 4.1 },
      { depreciation: 5.0, importInflation: 5.9 },
      { depreciation: 8.0, importInflation: 8.2 }
    ]
  },
  {
    id: 'capex-demand',
    title: 'Government Capex → Aggregate Demand & Multiplier',
    sourceVariable: 'Central Government Capital Outlay (₹ Lakh Cr)',
    targetVariable: 'Real GDP Growth & Private Industrial Demand (%)',
    category: 'Fiscal Transmission',
    epistemicStatus: 'Empirical Multiplier Effect (Crowding-In)',
    correlationCoeff: 0.74,
    timeLag: '2 to 4 Quarters',
    direction: 'Positive (+)',
    summary: 'Public investment in roads, freight railways, power grids, and ports directly generates construction employment and stimulates orders for steel, cement, and engineering equipment.',
    steps: [
      { step: 1, title: 'Budget Capex Allocation Disbursed', detail: 'Ministry of Finance releases funds for National Infrastructure Pipeline (NIP) projects.' },
      { step: 2, title: 'Tender Execution & Civil Orders', detail: 'Infrastructure construction firms hire labour and issue purchase orders for structural steel and cement.' },
      { step: 3, title: 'Direct Value-Added to Heavy Industry', detail: 'IIP capital goods and infrastructure goods sub-indices expand rapidly.' },
      { step: 4, title: 'Logistics Efficiency & Long-Term Crowding-In', detail: 'Lower transport costs and reduced turnaround times boost long-term private corporate profitability.' }
    ],
    empiricalEvidence: 'National Institute of Public Finance and Policy (NIPFP) estimates the capital expenditure multiplier in India between 2.45x and 3.25x over a 3-year horizon, vastly superior to revenue expenditure multipliers (<0.95x).',
    caveats: 'Execution bottlenecks, land acquisition hurdles, or fiscal funding via excessive distortionary borrowing can dilute net multiplier gains.',
    scatterData: [
      { capex: 4.5, gdpImpact: 6.1 },
      { capex: 6.0, gdpImpact: 6.8 },
      { capex: 7.5, gdpImpact: 7.2 },
      { capex: 9.5, gdpImpact: 7.6 },
      { capex: 11.1, gdpImpact: 8.0 }
    ]
  },
  {
    id: 'inflation-purchasingpower',
    title: 'Headline Inflation → Real Household Purchasing Power',
    sourceVariable: 'CPI Inflation (Combined) (%)',
    targetVariable: 'Real Wage Growth & Discretionary Household Consumption (%)',
    category: 'Household Welfare',
    epistemicStatus: 'Direct Economic Accounting Identity',
    correlationCoeff: -0.63,
    timeLag: 'Immediate to 1 Quarter',
    direction: 'Inverse (-)',
    summary: 'When retail price inflation exceeds nominal salary growth, real disposable purchasing power declines, forcing households to spend larger shares of income on essential food and fuel.',
    steps: [
      { step: 1, title: 'Price Index Accelerates', detail: 'Food, energy, and retail basket prices increase faster than scheduled wage revisions.' },
      { step: 2, title: 'Essential Budget Allocation Rises', detail: 'Households must reallocate a higher percentage of monthly income to grocery staples and utilities.' },
      { step: 3, title: 'Discretionary Demand Compresses', detail: 'Purchases of consumer durables, two-wheelers, clothing, and leisure travel soften, particularly in rural markets.' },
      { step: 4, title: 'FMCG Volume Deceleration', detail: 'Consumer goods manufacturers report stagnant or negative retail sales volumes.' }
    ],
    empiricalEvidence: 'Rural wage tracking surveys indicate that when CPI rural food inflation crosses 6.5%, rural non-food FMCG sales volume growth systematically decelerates below 2%.',
    caveats: 'Targeted welfare food transfers (PMGKAY) protect bottom-quintile households from calorific starvation, partially decoupling extreme price spikes from baseline survival.',
    scatterData: [
      { cpi: 3.5, realWageGrowth: 3.2 },
      { cpi: 4.5, realWageGrowth: 2.1 },
      { cpi: 5.5, realWageGrowth: 0.9 },
      { cpi: 6.8, realWageGrowth: -0.4 },
      { cpi: 7.8, realWageGrowth: -1.6 }
    ]
  },
  {
    id: 'employment-consumption',
    title: 'Employment & LFPR → Household Consumption Demand',
    sourceVariable: 'Labour Force Participation & Formal Payrolls',
    targetVariable: 'Private Final Consumption Expenditure (PFCE)',
    category: 'Aggregate Demand',
    epistemicStatus: 'Structural Macro Foundation',
    correlationCoeff: 0.71,
    timeLag: '1 to 2 Quarters',
    direction: 'Positive (+)',
    summary: 'Sustainable, formal wage-paying jobs generate reliable disposable income streams, supporting credit expansion and durable goods consumption.',
    steps: [
      { step: 1, title: 'Formal Sector Job Additions', detail: 'EPFO payroll additions and PLFS urban formal employment numbers expand.' },
      { step: 2, title: 'Household Income Predictability', detail: 'Families transition from precarious informal day-labour to predictable monthly compensation.' },
      { step: 3, title: 'Retail Credit Access Unlocked', detail: 'Formal bank statements enable access to personal loans, home mortgages, and two-wheeler finance.' },
      { step: 4, title: 'Broad-Based Consumption Expansion', detail: 'PFCE accounts for ~60% of GDP, ensuring broad-based national economic resilience.' }
    ],
    empiricalEvidence: 'Every 1% increase in formal non-farm employment correlates with a 1.2% increase in private consumption expenditure over a 12-month horizon.',
    caveats: 'Underemployment (working below skill or capacity in low-productivity agriculture) can inflate participation numbers without driving corresponding consumption.',
    scatterData: [
      { lfpr: 50.0, pfceGrowth: 5.2 },
      { lfpr: 52.5, pfceGrowth: 6.0 },
      { lfpr: 54.5, pfceGrowth: 6.8 },
      { lfpr: 56.4, pfceGrowth: 7.6 }
    ]
  },
  {
    id: 'globalrates-capitalflows',
    title: 'US Fed Rates → Emerging Market Capital Flows',
    sourceVariable: 'US Federal Funds Rate & 10Y US Treasury Yield (%)',
    targetVariable: 'Foreign Portfolio Inflows (FPI) & Forex Reserves ($ B)',
    category: 'Global Spillover',
    epistemicStatus: 'Interest Rate Parity & Risk Appetite Transmission',
    correlationCoeff: -0.59,
    timeLag: 'Real-Time to 1 Month',
    direction: 'Inverse (-)',
    summary: 'When US interest rates rise, the sovereign yield differential between the US and emerging economies narrows, prompting global institutional investors to repatriate capital into safe dollar assets.',
    steps: [
      { step: 1, title: 'US Fed Hikes Interest Rates', detail: 'US central bank raises rates to fight domestic inflation; US 10-year Treasury yield climbs.' },
      { step: 2, title: 'Emerging Market Spread Narrows', detail: 'The risk premium offered by Indian and emerging market debt/equities looks comparatively less attractive.' },
      { step: 3, title: 'FPI Outflows or Slower Inflows', detail: 'Foreign portfolio investors reallocate funds to short-term US dollar bills and treasuries.' },
      { step: 4, title: 'Domestic Currency & Liquidity Impact', detail: 'Rupee faces temporary depreciation pressure; RBI may utilize forex reserves to smooth excess volatility.' }
    ],
    empiricalEvidence: 'During the 2013 "Taper Tantrum" and 2022 US rate hike cycle, global FPI outflows from emerging markets accelerated in direct proportion to 10Y US Treasury yield spikes.',
    caveats: 'High domestic economic growth, strong corporate earnings, and inclusion in global sovereign bond indices can offset global interest rate pressures.',
    scatterData: [
      { usRate: 0.25, fpiInflow: 38.2 },
      { usRate: 1.50, fpiInflow: 24.5 },
      { usRate: 3.25, fpiInflow: 8.4 },
      { usRate: 4.75, fpiInflow: -4.2 },
      { usRate: 5.50, fpiInflow: 2.1 }
    ]
  },
  {
    id: 'currency-tradeoff',
    title: 'Rupee Depreciation → Export Boost vs Import Inflation',
    sourceVariable: 'Nominal Effective Exchange Rate (NEER) Depreciation',
    targetVariable: 'Net Trade Balance & Import Inflation Trade-off',
    category: 'Policy Trade-off',
    epistemicStatus: 'Classic Marshall-Lerner Economic Dilemma',
    correlationCoeff: 0.45,
    timeLag: '2 to 4 Quarters',
    direction: 'Mixed / Trade-off',
    summary: 'A weaker rupee makes domestic exports cheaper for foreign buyers in dollar terms, but simultaneously inflates the cost of imported essential fuel, semiconductors, and industrial machinery.',
    steps: [
      { step: 1, title: 'Currency Depreciates', detail: 'Rupee value falls from ₹82 to ₹87 per USD.' },
      { step: 2, title: 'Export Price Competitiveness', detail: 'Foreign buyers find Indian software, textiles, and auto components cheaper; export order inquiries rise.' },
      { step: 3, title: 'Import Cost Penalty', detail: 'Importers of oil, electronics, and fertilizers must shell out higher rupee sums, stoking domestic input inflation.' },
      { step: 4, title: 'J-Curve Net Trade Realization', detail: 'Trade balance initially worsens as import bills surge immediately, before export volumes expand months later.' }
    ],
    empiricalEvidence: 'Due to India’s inelastic demand for imported crude and heavy electronics, rapid currency depreciation typically produces more domestic inflationary stress than net export volume gains.',
    caveats: 'Global trade slowdowns or non-tariff barriers can prevent export volume gains even if the currency is substantially undervalued.',
    scatterData: [
      { depreciation: 1.0, exportGrowth: 3.2, importCost: 1.5 },
      { depreciation: 3.0, exportGrowth: 5.1, importCost: 3.8 },
      { depreciation: 6.0, exportGrowth: 7.2, importCost: 7.9 },
      { depreciation: 10.0, exportGrowth: 8.8, importCost: 12.4 }
    ]
  }
];
