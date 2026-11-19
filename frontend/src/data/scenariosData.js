// Macroeconomic Scenario Simulator Dataset & Dynamic Simulation Engine
// Allows interactive what-if policy stress testing with transparent behavioral assumptions.
// Explicitly displays: "DEMO DATA / SIMULATION — Conditional model estimates; not guaranteed outcomes."

export const BASELINE_SCENARIO = {
  name: 'Official Current Baseline (Benchmark 2026)',
  oilPrice: 74.20,      // $/bbl
  repoRate: 6.50,       // %
  usdInr: 83.82,        // ₹/USD
  capexGrowth: 11.2,    // % YoY
  monsoonDev: 2.0,      // % deviation from Long Period Average (LPA)
  // Projected baseline macro outcomes
  gdpGrowth: 7.40,
  cpiInflation: 3.80,
  fiscalDeficit: 4.90,
  cadPercent: 0.90,
  investmentGrowth: 7.80,
  quarterlyTrajectory: [
    { quarter: 'Q1 (Actual)', gdp: 7.4, cpi: 3.8, cad: 0.9 },
    { quarter: 'Q2 (Projected)', gdp: 7.3, cpi: 3.9, cad: 1.0 },
    { quarter: 'Q3 (Projected)', gdp: 7.2, cpi: 4.1, cad: 1.1 },
    { quarter: 'Q4 (Projected)', gdp: 7.1, cpi: 4.0, cad: 1.0 }
  ]
};

export const PRESET_SCENARIOS = [
  {
    id: 'oil-shock-15',
    title: 'Crude Oil Surge (+15% to $85/bbl)',
    description: 'Geopolitical disruption in the Middle East tightens global maritime supply lines and increases energy landing costs.',
    parameters: {
      oilPrice: 85.30,
      repoRate: 6.50,
      usdInr: 84.40,
      capexGrowth: 11.2,
      monsoonDev: 2.0
    },
    narrative: 'A 15% increase in crude oil raises transport and fertilizer bills, adding ~35 bps to headline inflation and widening the annual current account deficit by ~$14 Billion.',
    transmission: 'Oil Landing Price ↑ → Freight Logistics ↑ → Wholesale Energy Index ↑ → Core CPI Spillover ↑'
  },
  {
    id: 'oil-shock-30',
    title: 'Severe Energy Shock (+30% to $96/bbl)',
    description: 'Severe multi-theater conflict or sustained OPEC+ cuts cause sharp global energy inflation.',
    parameters: {
      oilPrice: 96.50,
      repoRate: 6.75,
      usdInr: 85.20,
      capexGrowth: 9.5,
      monsoonDev: 2.0
    },
    narrative: 'High crude oil forces monetary authorities to hike policy rates by 25 bps. Disposable consumer spending contracts, shaving 45 bps off annual real GDP growth.',
    transmission: 'Oil Price Spike ↑ → Rupee Weakens ↑ → Import Inflation ↑ → Policy Rate Hike (6.75%) → Capex Softens ↓'
  },
  {
    id: 'rate-hike-50',
    title: 'Monetary Tightening (+50 bps to 7.00%)',
    description: 'RBI MPC responds aggressively to sticky core service inflation or sudden global capital outflows.',
    parameters: {
      oilPrice: 74.20,
      repoRate: 7.00,
      usdInr: 83.20,
      capexGrowth: 11.2,
      monsoonDev: 2.0
    },
    narrative: 'Aggressive monetary tightening stabilizes the rupee and tempers inflation by 30 bps, but increases corporate borrowing costs and trims GDP growth by 25 bps.',
    transmission: 'Policy Rate (7.00%) ↑ → Bank Floating Lending Rates ↑ → Housing Mortgages Soften ↓ → Inflation Cools ↓'
  },
  {
    id: 'rupee-depr-5',
    title: 'Rupee Depreciation (5% to ₹88.00)',
    description: 'US Federal Reserve holds interest rates higher for longer, driving global dollar strength and emerging currency weakness.',
    parameters: {
      oilPrice: 74.20,
      repoRate: 6.50,
      usdInr: 88.01,
      capexGrowth: 11.2,
      monsoonDev: 2.0
    },
    narrative: 'Rupee depreciation improves IT and engineering export price realizations, but raises domestic rupee costs for imported crude, components, and electronics.',
    transmission: 'USD/INR Depreciates ↑ → Import Invoiced Prices ↑ → Export Revenue in INR ↑ → Net Trade Disparity'
  },
  {
    id: 'capex-expansion-20',
    title: 'Fiscal Capex Boost (+20% Outlay)',
    description: 'Central government accelerates infrastructure allocations to high-speed rail, industrial freight corridors, and defense manufacturing.',
    parameters: {
      oilPrice: 74.20,
      repoRate: 6.50,
      usdInr: 83.82,
      capexGrowth: 20.0,
      monsoonDev: 2.0
    },
    narrative: 'Public capital investment crowds in private steel, cement, and engineering orders, lifting real GDP growth by 42 bps while marginally widening the fiscal deficit by 20 bps.',
    transmission: 'Public Capex Disbursal ↑ → Cement & Steel Orderbooks ↑ → Employment in Construction ↑ → Multiplier Output ↑'
  },
  {
    id: 'global-slowdown',
    title: 'Global Trade Slowdown (Export Contraction -8%)',
    description: 'Simultaneous economic deceleration across North America and Europe depresses global consumer electronics and merchandise trade.',
    parameters: {
      oilPrice: 65.00,
      repoRate: 6.25,
      usdInr: 84.10,
      capexGrowth: 12.5,
      monsoonDev: 2.0
    },
    narrative: 'Weaker external demand drags on export-oriented manufacturing, though lower international crude ($65) provides an offsetting positive terms-of-trade dividend.',
    transmission: 'Global Demand Softens ↓ → Merchandise Exports Contract ↓ → Commodity Prices Drop ↓ → Domestic Inflation Cools ↓'
  }
];

// Dynamic Macroeconomic Response Calculator
// Uses empirical semi-elasticities derived from structural macro models of the Indian economy.
export function calculateScenarioImpact(params) {
  const {
    oilPrice = 74.20,
    repoRate = 6.50,
    usdInr = 83.82,
    capexGrowth = 11.2,
    monsoonDev = 2.0
  } = params;

  // Deviations from baseline
  const dOil = oilPrice - BASELINE_SCENARIO.oilPrice;
  const dRate = repoRate - BASELINE_SCENARIO.repoRate;
  const dUsd = (usdInr - BASELINE_SCENARIO.usdInr) / BASELINE_SCENARIO.usdInr; // percentage
  const dCapex = capexGrowth - BASELINE_SCENARIO.capexGrowth;
  const dMonsoon = monsoonDev - BASELINE_SCENARIO.monsoonDev;

  // Semi-elasticities based on RBI/IMF macroeconomic research papers:
  // 1. GDP Growth:
  // - Oil: -$10/bbl = -0.22 pp GDP
  // - Rate: +100 bps repo = -0.45 pp GDP
  // - USD/INR: +5% depr = +0.10 pp GDP (net export boost vs import drag)
  // - Capex: +10% capex = +0.38 pp GDP
  // - Monsoon: +10% rainfall = +0.25 pp GDP (agri output)
  const gdpDelta = (-0.022 * dOil) + (-0.45 * dRate) + (2.0 * dUsd) + (0.038 * dCapex) + (0.025 * dMonsoon);
  const simGdp = Math.max(2.0, Math.min(10.5, BASELINE_SCENARIO.gdpGrowth + gdpDelta));

  // 2. CPI Inflation:
  // - Oil: +$10/bbl = +0.35 pp CPI
  // - Rate: +100 bps repo = -0.28 pp CPI
  // - USD/INR: +5% depr = +0.15 pp CPI
  // - Capex: negligible immediate impact on CPI (+0.02 pp)
  // - Monsoon: -10% rainfall = +0.40 pp CPI (food spike)
  const cpiDelta = (0.035 * dOil) + (-0.28 * dRate) + (3.0 * dUsd) + (0.005 * dCapex) + (-0.040 * dMonsoon);
  const simCpi = Math.max(1.5, Math.min(11.0, BASELINE_SCENARIO.cpiInflation + cpiDelta));

  // 3. Fiscal Deficit (% of GDP):
  // - Oil: +$10/bbl = +0.12 pp fiscal deficit (fuel subsidies / excise offsets)
  // - Capex: +10% capex = +0.22 pp fiscal deficit
  // - Monsoon: drought relief adds fiscal pressure
  const fiscalDelta = (0.012 * dOil) + (0.022 * dCapex) + (-0.010 * dMonsoon);
  const simFiscal = Math.max(3.5, Math.min(8.0, BASELINE_SCENARIO.fiscalDeficit + fiscalDelta));

  // 4. Current Account Deficit (% of GDP):
  // - Oil: +$10/bbl = +0.38 pp CAD
  // - USD/INR: depr narrows CAD marginally over medium term (-0.10)
  const cadDelta = (0.038 * dOil) + (-1.5 * dUsd);
  const simCad = Math.max(-0.2, Math.min(4.5, BASELINE_SCENARIO.cadPercent + cadDelta));

  // 5. Investment Growth:
  const invDelta = (-0.035 * dOil) + (-0.75 * dRate) + (0.08 * dCapex);
  const simInv = Math.max(1.0, Math.min(15.0, BASELINE_SCENARIO.investmentGrowth + invDelta));

  // Quarterly trajectory projections
  const trajectory = [
    { quarter: 'Q1 (Initial)', baselineGdp: 7.4, simGdp: Number((simGdp - gdpDelta * 0.7).toFixed(2)), baselineCpi: 3.8, simCpi: Number((simCpi - cpiDelta * 0.6).toFixed(2)) },
    { quarter: 'Q2 (Transmission)', baselineGdp: 7.3, simGdp: Number((simGdp - gdpDelta * 0.3).toFixed(2)), baselineCpi: 3.9, simCpi: Number((simCpi - cpiDelta * 0.2).toFixed(2)) },
    { quarter: 'Q3 (Peak Impact)', baselineGdp: 7.2, simGdp: Number(simGdp.toFixed(2)), baselineCpi: 4.1, simCpi: Number(simCpi.toFixed(2)) },
    { quarter: 'Q4 (Adjustment)', baselineGdp: 7.1, simGdp: Number((simGdp + (BASELINE_SCENARIO.gdpGrowth - simGdp) * 0.2).toFixed(2)), baselineCpi: 4.0, simCpi: Number((simCpi + (BASELINE_SCENARIO.cpiInflation - simCpi) * 0.2).toFixed(2)) }
  ];

  return {
    simGdp: Number(simGdp.toFixed(2)),
    gdpDelta: Number(gdpDelta.toFixed(2)),
    simCpi: Number(simCpi.toFixed(2)),
    cpiDelta: Number(cpiDelta.toFixed(2)),
    simFiscal: Number(simFiscal.toFixed(2)),
    fiscalDelta: Number(fiscalDelta.toFixed(2)),
    simCad: Number(simCad.toFixed(2)),
    cadDelta: Number(cadDelta.toFixed(2)),
    simInv: Number(simInv.toFixed(2)),
    invDelta: Number(invDelta.toFixed(2)),
    trajectory
  };
}
