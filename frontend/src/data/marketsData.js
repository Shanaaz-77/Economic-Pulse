// Financial Market Intelligence Dataset
// Real-world illustrative benchmarks with macro connection channels and cross-asset correlations.
// Explicitly labeled as benchmark simulation data.

export const FINANCIAL_MARKETS_DATA = {
  indices: [
    {
      id: 'nifty50',
      name: 'NIFTY 50',
      ticker: '^NSEI',
      category: 'Equities',
      currentPrice: 24850.50,
      changePoints: +152.80,
      changePercent: +0.62,
      direction: 'up',
      high52: 26277.35,
      low52: 18837.85,
      peRatio: 22.8,
      pbRatio: 3.9,
      divYield: 1.22,
      volume: '342.5 M shares',
      turnover: '₹38,450 Cr',
      historical: [
        { period: '1W ago', value: 24690 },
        { period: '1M ago', value: 24350 },
        { period: '3M ago', value: 23800 },
        { period: '6M ago', value: 22400 },
        { period: '1Y ago', value: 19800 },
        { period: 'Current', value: 24850.5 }
      ],
      macroLink: 'Reflects earnings growth in top 50 corporate blue-chips. High correlation with bank credit growth (+15.2% YoY) and steady corporate return on equity (ROE).'
    },
    {
      id: 'sensex',
      name: 'BSE SENSEX',
      ticker: '^BSESN',
      category: 'Equities',
      currentPrice: 81420.10,
      changePoints: +445.60,
      changePercent: +0.55,
      direction: 'up',
      high52: 85978.25,
      low52: 63583.07,
      peRatio: 23.4,
      pbRatio: 4.1,
      divYield: 1.15,
      volume: '28.4 M shares',
      turnover: '₹7,120 Cr',
      historical: [
        { period: '1W ago', value: 80970 },
        { period: '1M ago', value: 79800 },
        { period: '3M ago', value: 78100 },
        { period: '6M ago', value: 73800 },
        { period: '1Y ago', value: 65800 },
        { period: 'Current', value: 81420.1 }
      ],
      macroLink: 'Heavyweight financial and energy representation. Movement closely follows foreign institutional investor (FII) and domestic mutual fund (DII) systematic inflows.'
    },
    {
      id: 'banknifty',
      name: 'NIFTY Bank',
      ticker: '^NSEBANK',
      category: 'Equities',
      currentPrice: 51240.80,
      changePoints: +312.40,
      changePercent: +0.61,
      direction: 'up',
      high52: 54467.35,
      low52: 42105.40,
      peRatio: 16.4,
      pbRatio: 2.3,
      divYield: 1.05,
      volume: '168.2 M shares',
      turnover: '₹18,200 Cr',
      historical: [
        { period: '1W ago', value: 50920 },
        { period: '1M ago', value: 50100 },
        { period: '3M ago', value: 49400 },
        { period: '6M ago', value: 46800 },
        { period: '1Y ago', value: 43200 },
        { period: 'Current', value: 51240.8 }
      ],
      macroLink: 'Direct barometer of domestic credit cycle, net interest margins (NIMs), and low non-performing assets (gross NPA at multi-decade low of 2.8%).'
    }
  ],

  fixedIncome: [
    {
      id: 'gsec10y',
      name: '10-Year Benchmark G-Sec',
      ticker: 'IN10YT=RR',
      category: 'Sovereign Debt',
      currentPrice: 6.86,
      unit: '% p.a.',
      changePoints: -0.03,
      changePercent: -0.43,
      direction: 'down',
      high52: 7.38,
      low52: 6.82,
      maturity: 'June 2036',
      couponRate: '7.10%',
      volume: '₹42,800 Cr Daily Avg',
      historical: [
        { period: '1M ago', value: 6.94 },
        { period: '3M ago', value: 7.02 },
        { period: '6M ago', value: 7.14 },
        { period: '1Y ago', value: 7.24 },
        { period: 'Current', value: 6.86 }
      ],
      macroLink: 'Yield softening reflects easing headline CPI (3.8%) and steady global sovereign bond index inclusion inflows (JP Morgan GBI-EM).'
    },
    {
      id: 'gsec5y',
      name: '5-Year Benchmark G-Sec',
      ticker: 'IN05YT=RR',
      category: 'Sovereign Debt',
      currentPrice: 6.74,
      unit: '% p.a.',
      changePoints: -0.02,
      changePercent: -0.30,
      direction: 'down',
      high52: 7.28,
      low52: 6.70,
      maturity: 'April 2031',
      couponRate: '7.02%',
      historical: [
        { period: '1M ago', value: 6.80 },
        { period: '3M ago', value: 6.91 },
        { period: '6M ago', value: 7.08 },
        { period: '1Y ago', value: 7.18 },
        { period: 'Current', value: 6.74 }
      ],
      macroLink: 'Belly of the yield curve pricing in potential monetary policy rate cuts in late 2026/early 2027.'
    },
    {
      id: 'tbill91d',
      name: '91-Day Treasury Bill',
      ticker: 'IN91DT=RR',
      category: 'Money Market',
      currentPrice: 6.42,
      unit: '% p.a.',
      changePoints: -0.01,
      changePercent: -0.15,
      direction: 'down',
      high52: 6.95,
      low52: 6.38,
      maturity: '91 Days',
      historical: [
        { period: '1M ago', value: 6.48 },
        { period: '3M ago', value: 6.55 },
        { period: '6M ago', value: 6.72 },
        { period: '1Y ago', value: 6.84 },
        { period: 'Current', value: 6.42 }
      ],
      macroLink: 'Anchors short-term interbank money market and commercial paper borrowing rates for top-rated corporates.'
    }
  ],

  commoditiesCurrencies: [
    {
      id: 'usdinr',
      name: 'USD / INR',
      ticker: 'USDINR=X',
      category: 'Currencies',
      currentPrice: 83.82,
      unit: '₹',
      changePoints: -0.03,
      changePercent: -0.04,
      direction: 'up',
      high52: 84.12,
      low52: 82.80,
      historical: [
        { period: '1M ago', value: 83.88 },
        { period: '3M ago', value: 83.65 },
        { period: '6M ago', value: 83.45 },
        { period: '1Y ago', value: 83.15 },
        { period: 'Current', value: 83.82 }
      ],
      macroLink: 'Stabilized by proactive RBI interventions and record $682B reserves. Shields domestic economy from imported commodity inflation spikes.'
    },
    {
      id: 'crude',
      name: 'Brent Crude Oil',
      ticker: 'BZ=F',
      category: 'Commodities',
      currentPrice: 74.20,
      unit: '$/bbl',
      changePoints: +0.88,
      changePercent: +1.20,
      direction: 'up',
      high52: 92.40,
      low52: 68.60,
      historical: [
        { period: '1M ago', value: 76.50 },
        { period: '3M ago', value: 81.20 },
        { period: '6M ago', value: 86.40 },
        { period: '1Y ago', value: 88.50 },
        { period: 'Current', value: 74.20 }
      ],
      macroLink: 'India imports ~85% of crude requirements. Every $10/bbl drop lowers India’s annual current account deficit by ~$12.5 Billion.'
    },
    {
      id: 'gold',
      name: 'Gold (MCX)',
      ticker: 'GOLD=MCX',
      category: 'Commodities',
      currentPrice: 75400,
      unit: '₹ / 10g',
      changePoints: +220.00,
      changePercent: +0.29,
      direction: 'up',
      high52: 76850,
      low52: 59400,
      historical: [
        { period: '1M ago', value: 74100 },
        { period: '3M ago', value: 71800 },
        { period: '6M ago', value: 68500 },
        { period: '1Y ago', value: 61200 },
        { period: 'Current', value: 75400 }
      ],
      macroLink: 'Recent customs duty rationalization from 15% to 6% reduced illegal smuggling channels and normalized official import statistics.'
    }
  ],

  internationalIndices: [
    { name: 'S&P 500 (US)', value: '5,720.40', change: '+0.45%', region: 'United States', pe: '26.4' },
    { name: 'NASDAQ 100 (US)', value: '19,880.20', change: '+0.58%', region: 'United States', pe: '31.2' },
    { name: 'FTSE 100 (UK)', value: '8,280.10', change: '+0.18%', region: 'Europe', pe: '14.1' },
    { name: 'Nikkei 225 (Japan)', value: '38,620.50', change: '+1.10%', region: 'Asia-Pacific', pe: '21.0' }
  ],

  correlations: [
    { pair: 'NIFTY 50 vs Brent Crude', correlation: -0.42, lag: '1 Month', note: 'Higher oil compresses operating profit margins for manufacturing and logistics firms.' },
    { pair: 'USD/INR vs 10Y G-Sec Yield', correlation: +0.58, lag: 'Immediate', note: 'Rupee depreciation pressure often requires higher domestic yields to stem capital outflows.' },
    { pair: 'Bank NIFTY vs Real GDP Growth', correlation: +0.76, lag: '1 Quarter', note: 'Strong pro-cyclical relationship between banking credit expansion and economic output.' },
    { pair: 'Gold vs US 10Y Real Yield', correlation: -0.65, lag: 'Immediate', note: 'Gold acts as a non-yielding monetary hedge when real sovereign yields decline.' }
  ]
};
