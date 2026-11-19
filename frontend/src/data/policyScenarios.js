// Economic Scenario Simulator ("WHAT IF?") Data & Transmission Engine
// Strictly non-partisan conditional macroeconomic scenario simulator.
// All values are simulated demonstration values (DEMO DATA).
// Explicitly covers:
// - Scenario 1: Rupee depreciates by 5% (USD/INR ₹84.15 → ₹88.35)
// - Scenario 2: Inflation increases by 1% (CPI 3.8% → 4.8%)
// - Scenario 3: Repo rate increases by 0.5% (Repo 5.75% → 6.25%)
// - Scenario 4: GDP growth slows by 1% (GDP 7.4% → 6.4%)
// Plus custom multi-variable shocks and sectoral transmission.

export const POLICY_SCENARIOS = {
  rupee_depreciation: {
    id: 'rupee_depreciation',
    name: 'Hypothetical Shock: Rupee Depreciates by 5%',
    shortName: 'Rupee Weakens 5%',
    category: 'Currency & External Shock',
    parameter: 'USD / INR Spot Rate',
    currentVal: '₹84.15 / $',
    simulatedVal: '₹88.35 / $ (+5.0%)',
    multiplier: 1.0,
    historicalContext: 'Similar to the 2022 global dollar surge when USD/INR moved from ₹75 to ₹82 as the US Fed aggressively hiked rates.',
    transmissionNodes: [
      { id: 'step1', title: 'Rupee Spot Rate Depreciates (+5%)', type: 'primary', desc: 'USD/INR adjusts from ₹84.15 to ₹88.35 due to external dollar strength or trade account pressure.' },
      { id: 'step2', title: 'Landed Import Costs Surge', type: 'intermediary', desc: 'Crude oil, LNG, electronics components, and edible oil import bills rise immediately in rupee terms.' },
      { id: 'step3', title: 'Input Cost Pass-Through to Domestic CPI', type: 'intermediary', desc: 'Freight rates and manufacturing raw material costs increase, creating imported cost-push inflation.' },
      { id: 'step4', title: 'Export Competitiveness Boost', type: 'intermediary', desc: 'IT services billings, generic pharmaceuticals, and textile exporters realize higher rupee revenues per dollar invoiced.' },
      { id: 'step5', title: 'Macroeconomic Equilibrium Adjusts', type: 'outcome', desc: 'Current account deficit expands temporarily (J-curve effect) before export volume gains materialize.' }
    ],
    counterEffects: [
      { effect: 'External Commercial Debt Burden', desc: 'Indian firms with unhedged USD foreign currency debt face higher rupee coupon and principal repayment costs.' },
      { effect: 'Domestic Fuel & Transport Inflation', desc: 'State oil marketing companies face higher crude procurement bills, testing retail petrol and diesel pricing.' },
      { effect: 'RBI FX Buffer Deployment', desc: 'Central bank conducts dollar sales in spot/forward markets to prevent panic hoarding and smoothen volatility.' }
    ],
    estimatedImpacts: {
      cpiInflation: { change: '+0.35 pp', range: '(+0.20 to +0.50 pp)', direction: 'up', confidence: 'High' },
      gdpGrowth: { change: '-0.15 pp', range: '(-0.05 to -0.30 pp)', direction: 'down', confidence: 'Medium' },
      tradeDeficit: { change: '+$1.8B / mo', range: '(+$1.2B to +$2.5B)', direction: 'up', confidence: 'High' },
      niftyIndex: { change: '-1.8%', range: '(-0.8% to -3.2%)', direction: 'down', confidence: 'Medium' },
      gSecYield: { change: '+18 bps', range: '(+10 to +28 bps)', direction: 'up', confidence: 'Medium' }
    },
    sectoralImpacts: [
      { sector: 'IT Services & Software', impact: 'Positive (+2.4%)', desc: 'High dollar revenue share with 80%+ domestic rupee operating costs.' },
      { sector: 'Pharmaceuticals', impact: 'Positive (+1.8%)', desc: 'Strong US generic export realization offsets active ingredient import costs.' },
      { sector: 'Aviation & Airlines', impact: 'Negative (-3.5%)', desc: 'USD-denominated jet fuel (ATF) and aircraft lease liabilities increase.' },
      { sector: 'Oil & Gas Marketing', impact: 'Negative (-2.8%)', desc: 'Higher landed crude cost compresses gross refining and marketing margins.' },
      { sector: 'Auto & Consumer Durables', impact: 'Negative (-1.2%)', desc: 'Imported semiconductor and specialized alloy bills rise.' }
    ],
    assumptions: 'Assumes global crude prices remain steady at ~$74/bbl and RBI deploys orderly FX smoothing operations.',
    limitations: 'Exchange rate pass-through to CPI is non-linear and depends on whether domestic retailers have pricing power to pass costs to consumers.'
  },

  inflation_surge: {
    id: 'inflation_surge',
    name: 'Hypothetical Shock: CPI Inflation Increases by 1.0%',
    shortName: 'CPI Inflation Rises 1%',
    category: 'Price & Cost Shock',
    parameter: 'CPI Combined Inflation',
    currentVal: '3.8% YoY',
    simulatedVal: '4.8% YoY (+1.0 pp)',
    multiplier: 1.0,
    historicalContext: 'Similar to the monsoon food supply disruption in 2023 Q3 when tomato and pulse prices surged temporarily across wholesale mandis.',
    transmissionNodes: [
      { id: 'step1', title: 'Food / Energy Shock Hits CPI (+1.0 pp)', type: 'primary', desc: 'Headline CPI accelerates from 3.8% to 4.8%, approaching the upper comfort band.' },
      { step: '2', title: 'Household Purchasing Power Squeezed', type: 'intermediary', desc: 'Low and middle-income households allocate higher budget shares to essential food and transport.' },
      { step: '3', title: 'Discretionary Private Consumption Slows', type: 'intermediary', desc: 'Spending on consumer electronics, apparel, and hospitality moderates.' },
      { step: '4', title: 'Monetary Policy Easing Pauses', type: 'intermediary', desc: 'RBI Monetary Policy Committee halts planned repo rate cuts to anchor inflation expectations.' },
      { step: '5', title: 'Bond Yields Re-Rate Higher', type: 'outcome', desc: 'Sovereign G-Sec yields rise as bond markets price in prolonged restrictive real rates.' }
    ],
    counterEffects: [
      { effect: 'Real Wage Growth Moderation', desc: 'Real wage growth drops from +2.4% towards +1.4%, dampening rural demand recovery.' },
      { effect: 'Corporate Margin Contraction', desc: 'FMCG and consumer goods makers face higher packaging and agricultural input bills.' },
      { effect: 'Higher Government Food Subsidy Outlay', desc: 'Public food distribution buffers must be deployed to stabilize open-market grain prices.' }
    ],
    estimatedImpacts: {
      gdpGrowth: { change: '-0.30 pp', range: '(-0.15 to -0.45 pp)', direction: 'down', confidence: 'High' },
      realWageGrowth: { change: '-1.00 pp', range: '(-0.80 to -1.20 pp)', direction: 'down', confidence: 'High' },
      repoRateExpectation: { change: '+25 to +50 bps', range: '(Pause on cuts)', direction: 'up', confidence: 'High' },
      niftyIndex: { change: '-2.4%', range: '(-1.5% to -3.8%)', direction: 'down', confidence: 'Medium' },
      gSecYield: { change: '+22 bps', range: '(+15 to +35 bps)', direction: 'up', confidence: 'High' }
    },
    sectoralImpacts: [
      { sector: 'FMCG & Staples', impact: 'Negative (-2.1%)', desc: 'Raw material agricultural inflation compresses gross margins.' },
      { sector: 'Banking & Financials', impact: 'Mixed (-0.8%)', desc: 'Higher yields support lending spreads but delay credit demand growth.' },
      { sector: 'Real Estate & Housing', impact: 'Negative (-2.6%)', desc: 'Higher mortgage rates deter new residential home loan originations.' },
      { sector: 'Metals & Mining', impact: 'Neutral / Positive (+0.5%)', desc: 'Commodity price inflation can support top-line realization.' }
    ],
    assumptions: 'Assumes the inflation shock is driven by supply-side agricultural cycles rather than a structural wage-price spiral.',
    limitations: 'If inflation is purely food-driven, monetary policy rate hikes have limited supply-correcting power and mainly compress aggregate demand.'
  },

  interest_rate_hike: {
    id: 'interest_rate_hike',
    name: 'Hypothetical Shock: Policy Repo Rate Increases by 0.5% (+50 bps)',
    shortName: 'Repo Rate Hiked 0.5%',
    category: 'Monetary Policy Stance',
    parameter: 'RBI Policy Repo Rate',
    currentVal: '5.75%',
    simulatedVal: '6.25% (+50 bps)',
    multiplier: 1.0,
    historicalContext: 'Similar to the May–August 2022 off-cycle rate tightening cycle when RBI raised the repo rate by 140 bps to combat global supply-chain shocks.',
    transmissionNodes: [
      { id: 'step1', title: 'Repo Rate Hiked (+50 bps to 6.25%)', type: 'primary', desc: 'RBI MPC raises the benchmark rate to curb inflationary demand and anchor systemic expectations.' },
      { id: 'step2', title: 'Interbank Call Rate (WACR) Adjusts', type: 'intermediary', desc: 'Overnight money market rates shift upwards to the new operating midpoint near 6.25%.' },
      { id: 'step3', title: 'Commercial Lending Rates Rise', type: 'intermediary', desc: 'Banks immediately reprice External Benchmark Linked Loans (EBLR) for housing, auto, and MSMEs.' },
      { id: 'step4', title: 'Credit Growth & CapEx Moderate', type: 'intermediary', desc: 'Higher borrowing hurdle rates lead corporates to defer debt-funded greenfield factory expansions.' },
      { id: 'step5', title: 'Aggregate Demand Cools Down', type: 'outcome', desc: 'Consumer discretionary debt servicing rises, cooling demand-pull price pressures over 4–6 quarters.' }
    ],
    counterEffects: [
      { effect: 'Retail Housing & Auto Demand Drag', desc: 'Monthly EMI outlays increase, curbing home mortgage originations and passenger car bookings.' },
      { effect: 'Sovereign Debt Servicing Bill Expands', desc: 'Fresh Union and State government borrowing bond auctions clear at higher benchmark coupon yields.' },
      { effect: 'Exchange Rate Support', desc: 'Higher domestic yields widen interest rate differentials against the US dollar, supporting rupee stability.' }
    ],
    estimatedImpacts: {
      cpiInflation: { change: '-0.35 pp', range: '(-0.20 to -0.50 pp)', direction: 'down', confidence: 'Medium' },
      gdpGrowth: { change: '-0.25 pp', range: '(-0.10 to -0.40 pp)', direction: 'down', confidence: 'High' },
      bankCreditGrowth: { change: '-1.40 pp', range: '(-0.80 to -2.00 pp)', direction: 'down', confidence: 'High' },
      niftyIndex: { change: '-2.1%', range: '(-1.0% to -3.5%)', direction: 'down', confidence: 'Medium' },
      gSecYield: { change: '+38 bps', range: '(+28 to +48 bps)', direction: 'up', confidence: 'High' }
    },
    sectoralImpacts: [
      { sector: 'Banks & NBFCs', impact: 'Mixed (+0.4% short-term, -1.5% medium-term)', desc: 'Immediate asset yield expansion offset by higher cost of deposits and slower credit growth.' },
      { sector: 'Real Estate & Infrastructure', impact: 'Negative (-3.2%)', desc: 'High leverage sensitivity and consumer mortgage rate elasticity.' },
      { sector: 'Automobiles', impact: 'Negative (-2.0%)', desc: 'Vehicle loan finance costs rise, impacting two-wheeler and entry car sales.' },
      { sector: 'IT Services', impact: 'Neutral / Defensives (+0.2%)', desc: 'Low domestic debt exposure and dollar-denominated cash balances.' }
    ],
    assumptions: 'Assumes commercial banks pass through 70% of the policy rate increase to retail loans within 90 days.',
    limitations: 'Monetary transmission operates with long and variable lags (6 to 18 months); immediate growth impacts are largely sentiment-driven.'
  },

  gdp_slowdown: {
    id: 'gdp_slowdown',
    name: 'Hypothetical Shock: Real GDP Growth Slows by 1.0%',
    shortName: 'GDP Slows by 1.0%',
    category: 'Real Economy Shock',
    parameter: 'Real GDP Growth Rate',
    currentVal: '7.4% YoY',
    simulatedVal: '6.4% YoY (-1.0 pp)',
    multiplier: 1.0,
    historicalContext: 'Similar to the global trade slowdown in 2019 when synchronized world industrial deceleration dampened domestic manufacturing.',
    transmissionNodes: [
      { id: 'step1', title: 'Real GDP Moderates to 6.4%', type: 'primary', desc: 'Aggregate output decelerates due to global demand headwinds or private capex hesitation.' },
      { id: 'step2', title: 'Industrial Capacity Utilization Drops', type: 'intermediary', desc: 'Manufacturing plants operate at lower shifts, reducing temporary industrial hiring.' },
      { step: '3', title: 'Tax Revenue Buoyancy Contracts', type: 'intermediary', desc: 'Direct corporate tax and GST collections grow at slower rates, restricting fiscal headroom.' },
      { step: '4', title: 'Corporate Earnings Expectations Reset', type: 'intermediary', desc: 'Equity analysts revise downwards top-line revenue trajectories across cyclical industrials.' },
      { step: '5', title: 'Counter-Cyclical Policy Support Triggered', type: 'outcome', desc: 'RBI and Government evaluate supportive liquidity, rate cuts, or accelerated capital outlays.' }
    ],
    counterEffects: [
      { effect: 'Disinflationary Demand Slack', desc: 'Lower consumer demand naturally dampens core CPI inflation towards 3.2%–3.5%.' },
      { effect: 'Merchandise Import Compression', desc: 'Slower industrial activity reduces energy and capital goods imports, narrowing trade deficits.' },
      { effect: 'Fiscal Deficit Pressure', desc: 'Lower nominal tax growth makes achieving the 4.3% fiscal deficit target more challenging without spending cuts.' }
    ],
    estimatedImpacts: {
      cpiInflation: { change: '-0.40 pp', range: '(-0.25 to -0.60 pp)', direction: 'down', confidence: 'High' },
      fiscalDeficit: { change: '+0.25 pp', range: '(+0.10 to +0.40 pp)', direction: 'up', confidence: 'Medium' },
      corporateProfitGrowth: { change: '-4.5 pp', range: '(-3.0 to -6.5 pp)', direction: 'down', confidence: 'High' },
      niftyIndex: { change: '-4.2%', range: '(-2.5% to -6.0%)', direction: 'down', confidence: 'High' },
      tradeDeficit: { change: '-$1.4B / mo', range: '(-$0.8B to -$2.0B)', direction: 'down', confidence: 'High' }
    },
    sectoralImpacts: [
      { sector: 'Capital Goods & Industrials', impact: 'Negative (-4.8%)', desc: 'Order intake and equipment deliveries experience sharp deferrals.' },
      { sector: 'Metals & Mining', impact: 'Negative (-4.1%)', desc: 'Domestic steel and cement volume demand cools.' },
      { sector: 'FMCG & Consumer Staples', impact: 'Resilient / Defensive (+0.8%)', desc: 'Essential household purchases remain stable despite macro deceleration.' },
      { sector: 'Pharmaceuticals', impact: 'Defensive (+1.2%)', desc: 'Inelastic healthcare demand insulated from domestic economic cycles.' }
    ],
    assumptions: 'Assumes the slowdown is domestic/cyclical rather than a catastrophic global financial contagion.',
    limitations: 'Economic resilience buffers (such as rural safety nets, GCC service exports, and public capex) can cushion downside severity.'
  }
};
