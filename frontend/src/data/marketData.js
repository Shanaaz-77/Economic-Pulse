// Market Pulse & Financial Conditions Data Module
// Focus: Financial markets, foreign exchange, money markets, and financial conditions.
// Explicitly labeled as DEMO DATA for economic intelligence simulation.
// NOTE: Economic Pulse is NOT an investment advisory or stock-trading application.

export const STOCK_MARKET_DATA = {
  status: 'Market Open',
  lastUpdated: '10:15 AM IST (Live Simulation)',
  source: 'NSE India / BSE India / RBI Reference',
  disclaimer: 'DEMO DATA — For macroeconomic education and research. Not investment advice.',
  
  indices: [
    {
      id: 'nifty50',
      name: 'NIFTY 50',
      tag: 'Headline Benchmark',
      current: 25420.80,
      previous: 25285.40,
      change: +135.40,
      percentChange: +0.54,
      direction: 'up',
      high52: 26277.35,
      low52: 19670.20,
      volume: '342.5M Shares',
      peRatio: 22.8,
      source: 'National Stock Exchange (NSE)',
      description: 'Tracks the 50 largest Indian companies across 13 economic sectors, representing ~60% of total free-float market capitalisation.',
      macroTransmission: 'Reflects aggregate domestic corporate profit expectations, foreign institutional portfolio flows, and systemic risk premiums.',
      chartData: {
        '1D': [
          { time: '09:15', value: 25290 },
          { time: '10:00', value: 25330 },
          { time: '11:00', value: 25310 },
          { time: '12:00', value: 25380 },
          { time: '13:00', value: 25360 },
          { time: '14:00', value: 25405 },
          { time: '15:30', value: 25420.80 }
        ],
        '1W': [
          { time: 'Mon', value: 25150 },
          { time: 'Tue', value: 25220 },
          { time: 'Wed', value: 25180 },
          { time: 'Thu', value: 25285 },
          { time: 'Fri', value: 25420.80 }
        ],
        '1M': [
          { time: 'W1', value: 24890 },
          { time: 'W2', value: 25050 },
          { time: 'W3', value: 25180 },
          { time: 'W4', value: 25420.80 }
        ],
        '3M': [
          { time: 'Month -2', value: 24200 },
          { time: 'Month -1', value: 24850 },
          { time: 'Current', value: 25420.80 }
        ],
        '1Y': [
          { time: 'Q1', value: 21850 },
          { time: 'Q2', value: 22700 },
          { time: 'Q3', value: 24100 },
          { time: 'Q4', value: 25420.80 }
        ],
        '5Y': [
          { time: '2021', value: 14500 },
          { time: '2022', value: 17300 },
          { time: '2023', value: 18800 },
          { time: '2024', value: 22100 },
          { time: '2025', value: 24300 },
          { time: '2026', value: 25420.80 }
        ]
      }
    },
    {
      id: 'sensex',
      name: 'BSE SENSEX',
      tag: 'Oldest Benchmark',
      current: 83190.50,
      previous: 82760.10,
      change: +430.40,
      percentChange: +0.52,
      direction: 'up',
      high52: 85978.25,
      low52: 64830.40,
      volume: '112.8M Shares',
      peRatio: 23.4,
      source: 'Bombay Stock Exchange (BSE)',
      description: 'Tracks 30 well-established, financially sound companies across key industries on BSE.',
      macroTransmission: 'Provides a benchmark for large-cap corporate sentiment and equity capital market liquidity.',
      chartData: {
        '1D': [
          { time: '09:15', value: 82790 },
          { time: '11:00', value: 82920 },
          { time: '13:00', value: 83050 },
          { time: '15:30', value: 83190.50 }
        ],
        '1W': [
          { time: 'Mon', value: 82300 },
          { time: 'Wed', value: 82550 },
          { time: 'Fri', value: 83190.50 }
        ],
        '1M': [
          { time: 'W1', value: 81400 },
          { time: 'W2', value: 82100 },
          { time: 'W3', value: 82760 },
          { time: 'W4', value: 83190.50 }
        ],
        '3M': [
          { time: 'Month -2', value: 79200 },
          { time: 'Month -1', value: 81400 },
          { time: 'Current', value: 83190.50 }
        ],
        '1Y': [
          { time: 'Q1', value: 71800 },
          { time: 'Q2', value: 74500 },
          { time: 'Q3', value: 79800 },
          { time: 'Q4', value: 83190.50 }
        ],
        '5Y': [
          { time: '2021', value: 48000 },
          { time: '2022', value: 58000 },
          { time: '2023', value: 63000 },
          { time: '2024', value: 73000 },
          { time: '2025', value: 79800 },
          { time: '2026', value: 83190.50 }
        ]
      }
    },
    {
      id: 'nifty_bank',
      name: 'NIFTY BANK',
      tag: 'Monetary & Credit Channel',
      current: 52840.10,
      previous: 52490.30,
      change: +349.80,
      percentChange: +0.67,
      direction: 'up',
      high52: 54467.35,
      low52: 43230.15,
      volume: '185.2M Shares',
      peRatio: 16.5,
      source: 'NSE India',
      description: 'Comprises 12 most liquid banking stocks across public and private sectors.',
      macroTransmission: 'Directly sensitive to RBI policy repo rates, net interest margins (NIMs), deposit growth rates, and systemic gross NPAs.',
      chartData: {
        '1D': [{ time: '09:15', value: 52500 }, { time: '12:00', value: 52710 }, { time: '15:30', value: 52840.10 }],
        '1W': [{ time: 'Mon', value: 52100 }, { time: 'Wed', value: 52350 }, { time: 'Fri', value: 52840.10 }],
        '1M': [{ time: 'W1', value: 51200 }, { time: 'W2', value: 51900 }, { time: 'W4', value: 52840.10 }],
        '3M': [{ time: 'Month -2', value: 49800 }, { time: 'Current', value: 52840.10 }],
        '1Y': [{ time: 'Q1', value: 45600 }, { time: 'Q2', value: 48200 }, { time: 'Q4', value: 52840.10 }],
        '5Y': [{ time: '2021', value: 31000 }, { time: '2023', value: 43000 }, { time: '2026', value: 52840.10 }]
      }
    },
    {
      id: 'nifty_it',
      name: 'NIFTY IT',
      tag: 'External Demand & FX Channel',
      current: 41850.60,
      previous: 41980.20,
      change: -129.60,
      percentChange: -0.31,
      direction: 'down',
      high52: 44200.00,
      low52: 30800.50,
      volume: '78.4M Shares',
      peRatio: 30.2,
      source: 'NSE India',
      description: 'Tracks top Indian IT consulting and software export leaders (TCS, Infosys, Wipro, etc.).',
      macroTransmission: 'Highly correlated with US tech capex cycles, global enterprise digital spending, and USD/INR currency depreciation gains.',
      chartData: {
        '1D': [{ time: '09:15', value: 42050 }, { time: '12:00', value: 41920 }, { time: '15:30', value: 41850.60 }],
        '1W': [{ time: 'Mon', value: 42300 }, { time: 'Wed', value: 42100 }, { time: 'Fri', value: 41850.60 }],
        '1M': [{ time: 'W1', value: 40800 }, { time: 'W2', value: 41400 }, { time: 'W4', value: 41850.60 }],
        '3M': [{ time: 'Month -2', value: 38900 }, { time: 'Current', value: 41850.60 }],
        '1Y': [{ time: 'Q1', value: 34200 }, { time: 'Q2', value: 37500 }, { time: 'Q4', value: 41850.60 }],
        '5Y': [{ time: '2021', value: 26000 }, { time: '2023', value: 30000 }, { time: '2026', value: 41850.60 }]
      }
    },
    {
      id: 'nifty_auto',
      name: 'NIFTY AUTO',
      tag: 'Domestic Consumption & Capex',
      current: 26120.40,
      previous: 25950.80,
      change: +169.60,
      percentChange: +0.65,
      direction: 'up',
      high52: 26890.00,
      low52: 15400.00,
      volume: '95.1M Shares',
      peRatio: 24.1,
      source: 'NSE India',
      description: 'Encompasses 2-wheelers, passenger cars, commercial transport, and auto component makers.',
      macroTransmission: 'Reflects rural and urban disposable income health, monsoon agricultural returns, and vehicle loan interest rate levels.',
      chartData: {
        '1D': [{ time: '09:15', value: 25980 }, { time: '12:00', value: 26050 }, { time: '15:30', value: 26120.40 }],
        '1W': [{ time: 'Mon', value: 25700 }, { time: 'Fri', value: 26120.40 }],
        '1M': [{ time: 'W1', value: 25100 }, { time: 'W4', value: 26120.40 }],
        '3M': [{ time: 'Month -2', value: 24300 }, { time: 'Current', value: 26120.40 }],
        '1Y': [{ time: 'Q1', value: 18900 }, { time: 'Q4', value: 26120.40 }],
        '5Y': [{ time: '2021', value: 10500 }, { time: '2026', value: 26120.40 }]
      }
    },
    {
      id: 'nifty_fmcg',
      name: 'NIFTY FMCG',
      tag: 'Essential Consumer Goods',
      current: 63450.90,
      previous: 63280.10,
      change: +170.80,
      percentChange: +0.27,
      direction: 'up',
      high52: 66430.00,
      low52: 51200.00,
      volume: '44.2M Shares',
      peRatio: 41.6,
      source: 'NSE India',
      description: 'Fast Moving Consumer Goods manufacturers across packaged food, beverages, and personal care.',
      macroTransmission: 'Key barometer of baseline rural purchasing power, food inflation input costs, and consumer defensive allocations.',
      chartData: {
        '1D': [{ time: '09:15', value: 63300 }, { time: '15:30', value: 63450.90 }],
        '1W': [{ time: 'Mon', value: 63100 }, { time: 'Fri', value: 63450.90 }],
        '1M': [{ time: 'W1', value: 62400 }, { time: 'W4', value: 63450.90 }],
        '3M': [{ time: 'Month -2', value: 61500 }, { time: 'Current', value: 63450.90 }],
        '1Y': [{ time: 'Q1', value: 54100 }, { time: 'Q4', value: 63450.90 }],
        '5Y': [{ time: '2021', value: 34000 }, { time: '2026', value: 63450.90 }]
      }
    },
    {
      id: 'nifty_metal',
      name: 'NIFTY METAL',
      tag: 'Global Commodities & CapEx',
      current: 9840.30,
      previous: 9780.00,
      change: +60.30,
      percentChange: +0.62,
      direction: 'up',
      high52: 10450.00,
      low52: 6600.00,
      volume: '124.0M Shares',
      peRatio: 14.8,
      source: 'NSE India',
      description: 'Primary steel, aluminium, zinc, and mining producers in India.',
      macroTransmission: 'Heavily linked to global industrial demand cycles (China PMI, London Metal Exchange prices) and domestic infrastructure outlays.',
      chartData: {
        '1D': [{ time: '09:15', value: 9790 }, { time: '15:30', value: 9840.30 }],
        '1W': [{ time: 'Mon', value: 9680 }, { time: 'Fri', value: 9840.30 }],
        '1M': [{ time: 'W1', value: 9450 }, { time: 'W4', value: 9840.30 }],
        '3M': [{ time: 'Month -2', value: 9100 }, { time: 'Current', value: 9840.30 }],
        '1Y': [{ time: 'Q1', value: 7800 }, { time: 'Q4', value: 9840.30 }],
        '5Y': [{ time: '2021', value: 4200 }, { time: '2026', value: 9840.30 }]
      }
    },
    {
      id: 'nifty_energy',
      name: 'NIFTY ENERGY',
      tag: 'Power, Refining & Renewables',
      current: 40210.00,
      previous: 40050.20,
      change: +159.80,
      percentChange: +0.40,
      direction: 'up',
      high52: 43100.00,
      low52: 27500.00,
      volume: '68.5M Shares',
      peRatio: 18.2,
      source: 'NSE India',
      description: 'Petroleum refining, power generation, solar/wind green energy utilities, and gas distribution.',
      macroTransmission: 'Key driver of national primary energy costs, gross refining margins (GRMs), and sovereign green transition outlays.',
      chartData: {
        '1D': [{ time: '09:15', value: 40080 }, { time: '15:30', value: 40210.00 }],
        '1W': [{ time: 'Mon', value: 39800 }, { time: 'Fri', value: 40210.00 }],
        '1M': [{ time: 'W1', value: 39200 }, { time: 'W4', value: 40210.00 }],
        '3M': [{ time: 'Month -2', value: 38400 }, { time: 'Current', value: 40210.00 }],
        '1Y': [{ time: 'Q1', value: 32000 }, { time: 'Q4', value: 40210.00 }],
        '5Y': [{ time: '2021', value: 18000 }, { time: '2026', value: 40210.00 }]
      }
    }
  ]
};

// USD/INR Currency Pulse Data
export const CURRENCY_PULSE_DATA = {
  pair: 'USD / INR',
  currentRate: 84.15,
  previousRate: 84.08,
  dailyChange: +0.07,
  percentChange: +0.08,
  trendDirection: 'depreciating', // Rupee depreciating relative to USD
  lastUpdated: '10:15 AM IST (RBI FX Reference)',
  source: 'Reserve Bank of India (RBI) / Financial Benchmarks India (FBIL)',
  reerIndex: 103.5, // Trade-weighted Real Effective Exchange Rate (Base 2015-16=100)
  forexReserves: '$682.4 Billion',
  forexReservesChange: '+$1.8 Billion (Week-on-Week)',
  importCover: '11.4 Months of Merchandise Imports',
  chartData: {
    '1M': [
      { date: 'Day 1', rate: 83.92 },
      { date: 'Day 7', rate: 83.98 },
      { date: 'Day 14', rate: 84.05 },
      { date: 'Day 21', rate: 84.08 },
      { date: 'Day 30', rate: 84.15 }
    ],
    '3M': [
      { date: 'Month -2', rate: 83.65 },
      { date: 'Month -1', rate: 83.88 },
      { date: 'Current', rate: 84.15 }
    ],
    '1Y': [
      { date: 'Q1 2025', rate: 83.20 },
      { date: 'Q2 2025', rate: 83.50 },
      { date: 'Q3 2025', rate: 83.75 },
      { date: 'Q4 2025', rate: 83.95 },
      { date: 'Q1 2026', rate: 84.15 }
    ],
    '5Y': [
      { date: '2021', rate: 74.20 },
      { date: '2022', rate: 79.50 },
      { date: '2023', rate: 82.40 },
      { date: '2024', rate: 83.30 },
      { date: '2025', rate: 83.85 },
      { date: '2026', rate: 84.15 }
    ]
  }
};

// Money Market & Monetary Policy Data
export const MONEY_MARKET_DATA = {
  lastUpdated: 'Sept 2026 (RBI Operational Window)',
  source: 'Reserve Bank of India (RBI) Financial Markets Operations',
  indicators: [
    {
      id: 'wacr',
      name: 'Weighted Average Call Money Rate (WACR)',
      value: '5.68%',
      prevValue: '5.72%',
      change: '-0.04%',
      target: 'Anchored around 5.75% Repo Rate',
      status: 'Within Operating Corridor',
      desc: 'The operating target of monetary policy in India, reflecting the average rate for uncollateralised overnight interbank lending.',
      significance: 'When WACR trades below the repo rate, banking liquidity is in surplus; when above, liquidity is tight.'
    },
    {
      id: 'repo',
      name: 'Policy Repo Rate',
      value: '5.75%',
      prevValue: '6.00%',
      change: '-0.25%',
      target: 'RBI Monetary Policy Committee (MPC) Benchmark',
      status: 'Accommodative / Neutral Stance',
      desc: 'The benchmark interest rate at which RBI lends liquidity to commercial banks against government securities.',
      significance: 'Forms the anchor for all bank marginal cost lending rates (MCLR) and external benchmark lending rates (EBLR).'
    },
    {
      id: 'sdf',
      name: 'Standing Deposit Facility (SDF Rate)',
      value: '5.50%',
      prevValue: '5.75%',
      change: '-0.25%',
      target: 'Corridor Floor (-25 bps from Repo)',
      status: 'Operational Floor',
      desc: 'Uncollateralised deposit facility allowing banks to park overnight surplus funds with the RBI.',
      significance: 'Prevents interbank overnight call rates from crashing during episodes of systemic liquidity surplus.'
    },
    {
      id: 'msf',
      name: 'Marginal Standing Facility (MSF Rate)',
      value: '6.00%',
      prevValue: '6.25%',
      change: '-0.25%',
      target: 'Corridor Ceiling (+25 bps from Repo)',
      status: 'Operational Ceiling',
      desc: 'Penal emergency borrowing window for banks facing unexpected overnight liquidity shortfalls.',
      significance: 'Caps the maximum upward spike in interbank overnight money market interest rates.'
    },
    {
      id: 'gsec10y',
      name: '10-Year Benchmark G-Sec Sovereign Yield',
      value: '6.78%',
      prevValue: '6.84%',
      change: '-0.06%',
      target: 'Sovereign Long-Term Risk Benchmark',
      status: 'Stable Sovereign Curve',
      desc: 'The yield on the 10-year Indian Government Benchmark Bond (7.10% GS 2034).',
      significance: 'Determines the baseline cost of long-term capital for corporate bonds, state development loans (SDLs), and infrastructure financing.'
    },
    {
      id: 'liquidity',
      name: 'Banking System Liquidity (Net LAF)',
      value: '+₹1.24 Lakh Cr',
      prevValue: '+₹1.10 Lakh Cr',
      change: '+₹14,000 Cr',
      target: 'Net Liquidity Absorption (Surplus)',
      status: 'Comfortable Surplus',
      desc: 'Net funds absorbed/injected by RBI through repo, reverse repo, and SDF windows.',
      significance: 'Surplus liquidity ensures banks have adequate reserves to support commercial credit growth without raising deposit rates.'
    }
  ],
  transmissionMechanism: [
    {
      stage: 'Stage 1: RBI Liquidity & Policy Stance',
      actor: 'Reserve Bank of India (MPC & Financial Markets Operations)',
      mechanism: 'Adjusts Repo Rate and manages systemic liquidity via VRR / VRRR / SDF operations.',
      result: 'Anchors overnight interbank rates (WACR) firmly within the policy corridor.'
    },
    {
      stage: 'Stage 2: Money Market & Yield Curve Transmission',
      actor: 'Commercial Banks & Primary Dealers',
      mechanism: 'Changes in WACR transmit to Treasury Bills (91D, 182D, 364D), Commercial Papers, and Sovereign G-Sec Yields.',
      result: 'Establishes benchmark market borrowing rates for terms ranging from overnight to 30 years.'
    },
    {
      stage: 'Stage 3: Bank Lending & Deposit Rate Pass-Through',
      actor: 'Commercial Banking Sector',
      mechanism: 'External Benchmark Linked Rates (EBLR) adjust immediately; MCLR and Fixed Deposit rates reprice on lag.',
      result: 'Directly modulates monthly EMI burdens for retail home/car loans and working capital credit limits for MSMEs.'
    },
    {
      stage: 'Stage 4: Real Economy & Inflation Impact',
      actor: 'Households, Enterprises & Real Economy',
      mechanism: 'Higher/lower credit costs influence corporate capital expenditures (CapEx) and consumer discretionary spending.',
      result: 'Modulates aggregate aggregate demand over a 6 to 18-month transmission horizon to keep CPI inflation anchored.'
    }
  ]
};

// Combined Financial Conditions Comparison Series (Multi-variable)
export const FINANCIAL_CONDITIONS_DATA = [
  { period: '2021 Q1', usdinr: 73.5, wacr: 3.45, repoRate: 4.00, bondYield: 6.15, nifty: 14690, cpi: 5.2, regime: 'Pandemic Ultra-Accommodative' },
  { period: '2021 Q2', usdinr: 74.2, wacr: 3.40, repoRate: 4.00, bondYield: 6.05, nifty: 15720, cpi: 5.6, regime: 'Pandemic Ultra-Accommodative' },
  { period: '2021 Q3', usdinr: 74.1, wacr: 3.48, repoRate: 4.00, bondYield: 6.22, nifty: 17610, cpi: 6.1, regime: 'Pandemic Ultra-Accommodative' },
  { period: '2021 Q4', usdinr: 74.9, wacr: 3.65, repoRate: 4.00, bondYield: 6.45, nifty: 17350, cpi: 5.9, regime: 'Pandemic Ultra-Accommodative' },
  { period: '2022 Q1', usdinr: 75.8, wacr: 3.75, repoRate: 4.00, bondYield: 6.84, nifty: 17460, cpi: 6.4, regime: 'Pre-Tightening Inflection' },
  { period: '2022 Q2', usdinr: 78.1, wacr: 4.60, repoRate: 4.90, bondYield: 7.42, nifty: 15780, cpi: 7.1, regime: 'Global Commodity & Rate Shock' },
  { period: '2022 Q3', usdinr: 81.3, wacr: 5.20, repoRate: 5.40, bondYield: 7.35, nifty: 17090, cpi: 6.8, regime: 'Global Commodity & Rate Shock' },
  { period: '2022 Q4', usdinr: 82.8, wacr: 5.85, repoRate: 5.90, bondYield: 7.30, nifty: 18105, cpi: 6.2, regime: 'Global Commodity & Rate Shock' },
  { period: '2023 Q1', usdinr: 82.2, wacr: 6.45, repoRate: 6.50, bondYield: 7.32, nifty: 17359, cpi: 5.7, regime: 'Peak Restrictive Stance' },
  { period: '2023 Q2', usdinr: 82.0, wacr: 6.48, repoRate: 6.50, bondYield: 7.12, nifty: 19189, cpi: 5.4, regime: 'Peak Restrictive Stance' },
  { period: '2023 Q3', usdinr: 83.1, wacr: 6.52, repoRate: 6.50, bondYield: 7.21, nifty: 19638, cpi: 5.1, regime: 'Peak Restrictive Stance' },
  { period: '2023 Q4', usdinr: 83.2, wacr: 6.60, repoRate: 6.50, bondYield: 7.18, nifty: 21731, cpi: 5.5, regime: 'Peak Restrictive Stance' },
  { period: '2024 Q1', usdinr: 83.0, wacr: 6.55, repoRate: 6.50, bondYield: 7.06, nifty: 22326, cpi: 5.1, regime: 'Disinflationary Pivot' },
  { period: '2024 Q2', usdinr: 83.5, wacr: 6.48, repoRate: 6.50, bondYield: 7.00, nifty: 24010, cpi: 4.8, regime: 'Disinflationary Pivot' },
  { period: '2024 Q3', usdinr: 83.7, wacr: 6.42, repoRate: 6.50, bondYield: 6.85, nifty: 25810, cpi: 4.5, regime: 'Disinflationary Pivot' },
  { period: '2024 Q4', usdinr: 83.9, wacr: 6.38, repoRate: 6.50, bondYield: 6.80, nifty: 24500, cpi: 4.6, regime: 'Disinflationary Pivot' },
  { period: '2025 Q1', usdinr: 83.8, wacr: 6.18, repoRate: 6.25, bondYield: 6.75, nifty: 24900, cpi: 4.3, regime: 'Calibrated Easing Cycle' },
  { period: '2025 Q2', usdinr: 83.9, wacr: 6.15, repoRate: 6.25, bondYield: 6.70, nifty: 25150, cpi: 4.1, regime: 'Calibrated Easing Cycle' },
  { period: '2025 Q3', usdinr: 84.0, wacr: 5.92, repoRate: 6.00, bondYield: 6.68, nifty: 25300, cpi: 4.2, regime: 'Calibrated Easing Cycle' },
  { period: '2025 Q4', usdinr: 84.1, wacr: 5.90, repoRate: 6.00, bondYield: 6.65, nifty: 25380, cpi: 4.0, regime: 'Calibrated Easing Cycle' },
  { period: '2026 Q1', usdinr: 84.1, wacr: 5.70, repoRate: 5.75, bondYield: 6.72, nifty: 25400, cpi: 3.9, regime: 'Neutral Goldilocks Environment' },
  { period: '2026 Q2', usdinr: 84.15, wacr: 5.68, repoRate: 5.75, bondYield: 6.78, nifty: 25420, cpi: 3.8, regime: 'Neutral Goldilocks Environment' }
];

// Market Influencing Factors Analysis Data
export const MARKET_INFLUENCE_FACTORS = [
  {
    id: 'inflation',
    title: 'Inflation Trajectory & Input Costs',
    status: 'Moderating (Headline CPI 3.8%)',
    signal: 'Positive / Supportive for Margins',
    detail: 'Lower headline and core inflation eases corporate raw material input pressures and stabilizes real household consumption budgets.',
    transmission: 'Lower CPI → RBI easing room → Lower debt servicing cost → Higher earnings expectations.',
    caution: 'Food price spikes remain vulnerable to climate/weather volatility.'
  },
  {
    id: 'rates',
    title: 'Domestic & Global Interest Rates',
    status: 'Easing Phase (Repo at 5.75%)',
    signal: 'Lower Discount Rate on Equity Multiples',
    detail: 'Monetary easing reduces company borrowing costs and makes equity earnings yields relatively more attractive compared to fixed income.',
    transmission: 'Rate cuts → Lower risk-free hurdle rate → Equity multiple expansion across rate-sensitive sectors (Banks, Real Estate, Auto).',
    caution: 'Global Federal Reserve policy divergence can impact cross-border capital flows.'
  },
  {
    id: 'currency',
    title: 'USD / INR Exchange Rate & Dollar Index',
    status: 'Orderly Consolidation (₹84.15 / $)',
    signal: 'Sectorally Divergent Impact',
    detail: 'A gradual, managed rupee adjustment supports export realization (IT, Pharma) while keeping imported inflation manageable through RBI FX buffers.',
    transmission: 'Rupee moderation → Export revenue translation boost vs. Higher imported energy / raw material landed costs.',
    caution: 'Sharp currency volatility triggers foreign institutional investor (FII) hedging.'
  },
  {
    id: 'growth',
    title: 'Domestic Real GDP Growth',
    status: 'Resilient (+7.4% YoY)',
    signal: 'Strong Fundamental Demand Anchor',
    detail: 'India continues to lead major global emerging market output growth, underpinning top-line revenue expansions across domestic cyclicals.',
    transmission: 'Strong GDP → Robust GST & tax collections → Sustained public infrastructure CapEx order books.',
    caution: 'Consumption recovery must broaden beyond urban upper-income deciles.'
  },
  {
    id: 'commodities',
    title: 'Global Energy & Commodity Prices',
    status: 'Rangebound (Brent ~$74 / bbl)',
    signal: 'Favourable Terms of Trade',
    detail: 'Crude prices below $80/bbl significantly reduce India\'s merchandise trade deficit, sovereign petroleum subsidy bill, and chemical input costs.',
    transmission: 'Oil moderation → Current account deficit contained (<1.2% GDP) → Fiscal space protected.',
    caution: 'Geopolitical Middle East / Red Sea shipping friction can disrupt freight insurance.'
  },
  {
    id: 'liquidity',
    title: 'Systemic Financial Liquidity & Credit',
    status: 'Surplus (+₹1.24 Lakh Cr Net LAF)',
    signal: 'Seamless Interbank Settlement',
    detail: 'Ample banking liquidity prevents money market spikes and facilitates orderly sovereign debt absorption without crowding out private sector loans.',
    transmission: 'Surplus liquidity → Tight credit spreads → High corporate bond issuance appetite.',
    caution: 'Excess durable liquidity requires calibrated RBI absorption to prevent speculative asset inflation.'
  },
  {
    id: 'global',
    title: 'Global Financial & Geopolitical Conditions',
    status: 'Mixed Global Growth Sentiment',
    signal: 'Watchful Relative Allocation Advantage',
    detail: 'While European and Chinese industrial demand remains uneven, India stands out as a high-growth destination for long-term direct and portfolio capital.',
    transmission: 'Global supply chain realignment (China+1) → India Electronics & Engineering FDI inflows.',
    caution: 'Global geopolitical flashpoints can create sudden cross-asset risk-off contagion.'
  }
];

// Interactive Rupee Transmission Simulation Data
export const RUPEE_TRANSMISSION_MODEL = {
  baselineRate: 84.15,
  scenarios: {
    depreciation: {
      title: 'Rupee Depreciation Scenario',
      summary: 'When the Rupee weakens relative to the US Dollar (e.g. from ₹84 to ₹90+)',
      channels: [
        {
          step: 1,
          title: 'Import Costs Rise in Rupee Terms',
          desc: 'Importers must spend more Indian Rupees to purchase every USD unit of goods and services.',
          affected: 'Crude oil, liquefied natural gas, edible oils, semiconductor chips, and specialized capital equipment.',
          direction: 'Cost Increase'
        },
        {
          step: 2,
          title: 'Domestic Wholesale & Consumer Price Pressure',
          desc: 'Higher landed costs for imported inputs pass through into producer price indices (WPI) and consumer prices (CPI).',
          affected: 'Transport fuel costs, manufacturing inputs, electronics, and imported pharmaceutical active ingredients (APIs).',
          direction: 'Inflationary Impulse'
        },
        {
          step: 3,
          title: 'Export Price Competitiveness & Realization',
          desc: 'Indian exporters receiving dollar revenues earn higher rupee values per dollar of invoices, improving price competitiveness.',
          affected: 'IT services & software exports, textiles, generic pharmaceuticals, engineering goods, and agriculture.',
          direction: 'Export Revenue Boost'
        },
        {
          step: 4,
          title: 'External Commercial Borrowing (ECB) Servicing',
          desc: 'Indian corporate entities with unhedged foreign-currency liabilities face higher rupee debt servicing costs.',
          affected: 'Airlines, infrastructure concessionaires, and capital-intensive corporates with overseas dollar bonds.',
          direction: 'Balance Sheet Headwind'
        },
        {
          step: 5,
          title: 'Central Bank FX Intervention Response',
          desc: 'The RBI deploys foreign exchange reserves and forward market operations to anchor disorderly speculation.',
          affected: 'Domestic money market liquidity and sovereign foreign currency reserve buffers ($680B+).',
          direction: 'Volatility Dampener'
        }
      ],
      sectoralImpact: [
        { sector: 'IT Services & Software', impact: 'Favourable (+)', rationale: 'Receives dollar revenues while 80%+ of operating costs are denominated in domestic rupees.' },
        { sector: 'Pharmaceuticals', impact: 'Favourable (+)', rationale: 'High US FDA generic export revenues offset imported active ingredient costs.' },
        { sector: 'Oil Refining & Marketing (OMCs)', impact: 'Unfavourable (-)', rationale: 'Imports 85%+ of crude input; marketing margins compressed if pump prices cannot rise immediately.' },
        { sector: 'Aviation & Airlines', impact: 'Unfavourable (-)', rationale: 'Aviation turbine fuel (ATF) and aircraft lease payments are denominated in USD.' },
        { sector: 'Auto & Consumer Electronics', impact: 'Mixed / Drag', rationale: 'Imported critical semiconductors and raw minerals raise component input bills.' }
      ]
    },
    appreciation: {
      title: 'Rupee Appreciation Scenario',
      summary: 'When the Rupee strengthens relative to the US Dollar (e.g. from ₹84 to ₹80 or below)',
      channels: [
        {
          step: 1,
          title: 'Import Costs Fall in Rupee Terms',
          desc: 'Fewer Indian Rupees are required to procure essential overseas dollar-denominated commodities.',
          affected: 'Crude petroleum, electronics components, industrial machinery, and gold/precious metals.',
          direction: 'Cost Relief'
        },
        {
          step: 2,
          title: 'Imported Disinflationary Pressure',
          desc: 'Lower imported energy and raw material costs reduce overall cost-push inflation in the domestic supply chain.',
          affected: 'Headline CPI, electricity generation costs, and consumer durable manufacturing prices.',
          direction: 'Price Cooling'
        },
        {
          step: 3,
          title: 'Export Margins & International Pricing Friction',
          desc: 'Exporters receive fewer rupees per dollar earned, potentially compressing profit margins or demanding higher USD quote prices.',
          affected: 'Textile exporters, handloom artisans, agricultural produce exports, and IT billing realizations.',
          direction: 'Export Margin Squeeze'
        },
        {
          step: 4,
          title: 'Foreign Debt Servicing Relief',
          desc: 'Indian firms with dollar-denominated loans need fewer rupees to service foreign principal and coupon payments.',
          affected: 'Corporate infrastructure developers and public sector external debt obligations.',
          direction: 'Debt Servicing Relief'
        },
        {
          step: 5,
          title: 'Current Account Balance Dynamics',
          desc: 'Cheaper imports can stimulate higher import volumes, potentially widening merchandise trade imbalances.',
          affected: 'Trade deficit and domestic import-competing manufacturing industries.',
          direction: 'Import Volume Surge'
        }
      ],
      sectoralImpact: [
        { sector: 'Oil Marketing & Fertilizers', impact: 'Favourable (+)', rationale: 'Significantly lower landed rupee costs for imported crude feedstock and natural gas.' },
        { sector: 'Capital Goods & Infrastructure', impact: 'Favourable (+)', rationale: 'Reduced acquisition cost for imported high-precision turbines, robotics, and machinery.' },
        { sector: 'IT Services & Software', impact: 'Unfavourable (-)', rationale: 'Rupee revenue translation drops; lower operating profit margins unless dollar hourly rates are raised.' },
        { sector: 'Textiles & Leather Exports', impact: 'Unfavourable (-)', rationale: 'Price competition intensifies against regional rivals with weaker currencies (Vietnam, Bangladesh).' },
        { sector: 'Domestic Retail Consumers', impact: 'Favourable (+)', rationale: 'Lower imported inflation protects disposable purchasing power across fuel and electronic devices.' }
      ]
    }
  }
};
