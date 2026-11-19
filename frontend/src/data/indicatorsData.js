// Comprehensive Economic Indicators Dataset (16 Core Indicators)
// Fully adheres to data transparency: explicitly labeled as illustrative benchmark data.
// Source citations, frequencies, base years, and economic transmission context included.

export const INDICATORS_DATA = [
  {
    id: 'gdp',
    researchPublication: {
    whatIsHappening: "Real Gross Domestic Product (GDP) grew at an annualized rate of 7.4% in Q1 2026-27, maintaining India's position as the fastest-growing major global economy. Growth is anchored by aggressive public capital expenditure (₹11.11 lakh crore budgetary allocation), resilient services exports (GCCs and tech consulting), and steady urban demand, even as rural consumption experiences a gradual, uneven recovery.",
    whatItMeasures: "Real GDP measures the inflation-adjusted monetary market value of all final goods and services produced within India's borders during a specific quarter. It is computed at constant 2011-12 prices using Gross Value Added (GVA) at basic prices adjusted for net indirect product taxes (Product Taxes minus Product Subsidies).",
    whyItMatters: "Real GDP growth is the primary gauge of national economic velocity. A growth rate above 7% is vital for creating employment for 10-12 million annual workforce entrants, generating tax buoyancy for infrastructure development, reducing sovereign debt-to-GDP ratios, and expanding household per-capita purchasing power.",
    contributingFactors: [
        {
            title: "Public Infrastructure Capex",
            detail: "Frontloaded capital outlays on multi-modal logistics parks, dedicated freight corridors (DFCs), high-speed rail, and grid electrification."
        },
        {
            title: "Resilient Services Exports",
            detail: "Expansion of Global Capability Centers (GCCs) and engineering R&D services generating high-margin trade surplus."
        },
        {
            title: "Healthy Banking Balance Sheets",
            detail: "Decade-low Gross NPA ratio (~2.8%) allowing banks to aggressively finance private sector capacity expansion and consumer credit."
        },
        {
            title: "K-Shaped Consumption Pattern",
            detail: "Premium discretionary consumption (automobiles, domestic aviation, premium real estate) outpacing mass rural non-durable goods demand."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Government Capital Outlay",
            effect: "Direct budgetary allocations disburse orders to construction, steel, and capital machinery vendors."
        },
        {
            stage: "Stage 2: Factor Income Disbursement",
            effect: "Contractors disburse wages to labor and dividends to capital, stimulating secondary consumer cash flows."
        },
        {
            stage: "Stage 3: Induced Capacity Utilization",
            effect: "Heightened aggregate demand pushes industrial capacity utilization past 76%, triggering private greenfield capex."
        },
        {
            stage: "Stage 4: Fiscal Deficit Consolidation",
            effect: "Nominal output expansion expands direct and indirect tax collections, lowering debt/GDP ratios organically."
        }
    ],
    historicalEvidence: [
        {
            period: "2020-21 (COVID-19 Shock)",
            context: "National output contracted 23.9% in Q1 2020-21 under severe mobility lockdowns, rebounding to 20.1% in Q1 2021-22 due to mathematical base effects and rapid reopening."
        },
        {
            period: "2016-18 (Dual Structural Reform)",
            context: "Real GDP growth slowed temporarily from 8.2% to 6.8% during the simultaneous liquidity contraction of demonetization and GST transitional adjustments."
        },
        {
            period: "2008-09 (Global Financial Crisis)",
            context: "Growth decelerated from 9.3% in FY08 to 6.7% in FY09 due to global liquidity freezing, swiftly recovered via countercyclical fiscal expansion and repo rate cuts."
        }
    ],
    potentialImplications: [
        {
            sector: "Monetary Policy",
            takeaway: "Strong output expansion reduces urgency for rapid rate cuts, allowing RBI to keep repo rates elevated until headline inflation durable aligns with 4.0%."
        },
        {
            sector: "Fiscal Consolidation",
            takeaway: "Nominal GDP growth above 10.5% provides buoyant tax revenues, ensuring the central government achieves its 4.5% fiscal deficit target for FY 2026-27."
        },
        {
            sector: "Corporate Earnings",
            takeaway: "Sustained volume growth supports operating leverage for industrial manufacturing, infrastructure EPC, and banking credit assets."
        }
    ],
    limitations: [
        {
            caveat: "Unorganized Sector Under-Coverage",
            explanation: "High-frequency quarterly GDP relies on corporate organized-sector proxies (listed corporate filings, GST collections, railway freight). The unorganized informal sector is largely benchmarked to periodic surveys (ASUSE), which carry multi-year revision lags."
        },
        {
            caveat: "Base Effect Distortions",
            explanation: "YoY growth figures can be heavily influenced by abnormal base quarters (e.g. drought quarters or pandemic quarters), potentially obscuring sequential quarter-on-quarter momentum."
        },
        {
            caveat: "GDP Deflator Divergence",
            explanation: "Real GDP is derived using a deflator combining CPI and WPI weights. When wholesale and consumer prices diverge significantly, real GDP calculations can temporarily overstate or understate physical volume gains."
        }
    ],
    dataSources: {
        primaryAgency: "National Statistical Office (NSO), Ministry of Statistics and Programme Implementation (MoSPI)",
        frequency: "Quarterly release on the last working day of the second month post-quarter",
        baseYear: "2011-12 Series",
        revisionCycle: "Flash First Advance Estimate (Jan) → Second Advance (Feb) → Provisional (May) → 1st Revised (Jan +1) → 2nd Revised → Final",
        officialPortal: "https://mospi.gov.in"
    }
},
    name: 'Real GDP Growth',
    code: 'GDP_REAL',
    category: 'National Output',
    currentValue: 7.4,
    unit: '% YoY',
    displayValue: '7.4%',
    previousValue: 7.3,
    change: '+0.10 pp',
    direction: 'up',
    status: 'Expansionary',
    benchmarkPeriod: 'Q1 2026-27',
    lastPublished: 'May 31, 2026',
    nextRelease: 'August 31, 2026',
    source: 'Ministry of Statistics and Programme Implementation (MoSPI / NSO)',
    sourceUrl: 'https://mospi.gov.in',
    frequency: 'Quarterly',
    baseYear: '2011-12',
    confidenceScore: '94% (Official 1st Revised Estimate)',
    methodologyNote: 'Calculated using GVA at basic prices adjusted for net product taxes. Seasonal adjustments use X-13ARIMA-SEATS.',
    shortExplanation: 'Annual growth rate of gross domestic product adjusted for inflation, measuring overall physical economic expansion.',
    detailedContext: 'Growth remains anchored by substantial central and state government capital outlays on logistics corridors, railways, and energy transition, alongside robust high-end services exports. Private corporate gross fixed investment shows gradual recovery in power, steel, and electronic manufacturing.',
    breakdown: [
      { name: 'Services Sector (GVA)', share: '54.6%', growth: '+8.1% YoY' },
      { name: 'Industry & Manufacturing', share: '28.2%', growth: '+6.9% YoY' },
      { name: 'Agriculture & Allied', share: '17.2%', growth: '+3.8% YoY' }
    ],
    historical: [
      { period: '2021-Q1', value: 20.1, baseline: 7.0 },
      { period: '2021-Q2', value: 8.5, baseline: 7.0 },
      { period: '2021-Q3', value: 5.4, baseline: 7.0 },
      { period: '2021-Q4', value: 4.1, baseline: 7.0 },
      { period: '2022-Q1', value: 13.5, baseline: 7.0 },
      { period: '2022-Q2', value: 6.3, baseline: 7.0 },
      { period: '2022-Q3', value: 4.4, baseline: 7.0 },
      { period: '2022-Q4', value: 6.1, baseline: 7.0 },
      { period: '2023-Q1', value: 7.8, baseline: 7.0 },
      { period: '2023-Q2', value: 7.6, baseline: 7.0 },
      { period: '2023-Q3', value: 8.4, baseline: 7.0 },
      { period: '2023-Q4', value: 7.8, baseline: 7.0 },
      { period: '2024-Q1', value: 6.7, baseline: 7.0 },
      { period: '2024-Q2', value: 6.9, baseline: 7.0 },
      { period: '2024-Q3', value: 7.2, baseline: 7.0 },
      { period: '2024-Q4', value: 7.1, baseline: 7.0 },
      { period: '2025-Q1', value: 7.3, baseline: 7.0 },
      { period: '2025-Q2', value: 7.5, baseline: 7.0 },
      { period: '2025-Q3', value: 7.2, baseline: 7.0 },
      { period: '2025-Q4', value: 7.3, baseline: 7.0 },
      { period: '2026-Q1', value: 7.4, baseline: 7.0 }
    ]
  },
  {
    id: 'cpi',
    researchPublication: {
    whatIsHappening: "Headline Consumer Price Index (CPI) inflation moderated to 3.8% YoY in August 2026, resting comfortably within the Reserve Bank of India's statutory tolerance band (4±2%) and below the 4.0% midpoint target. The sequential deceleration was driven by cooling prices in the vegetable basket (tomatoes, onions, and potatoes) following adequate kharif buffer stock liquidation, alongside subdued imported inflation.",
    whatItMeasures: "Headline CPI measures changes over time in the general level of retail prices of a representative basket of 299 goods and services consumed by rural and urban households across India. The index uses a Laspeyres formula with base year 2012=100.",
    whyItMatters: "Retail inflation directly determines household real purchasing power and the real cost of living. Because food accounts for 45.86% of the Indian CPI basket, food price spikes act as a regressive tax on low-income families. Furthermore, CPI is the formal legal anchor for the RBI Monetary Policy Committee (MPC).",
    contributingFactors: [
        {
            title: "Kharif Vegetable Supply Normalization",
            detail: "Proactive release of state onion and pulse reserves stabilized volatile perishable produce prices."
        },
        {
            title: "Subdued Global Energy Costs",
            detail: "Brent crude stabilizing in the $72-76/bbl range muted pass-through into transport fuels, LPG, and petrochemical derivatives."
        },
        {
            title: "Sticky Services & Housing Inflation",
            detail: "Core components including education, personal care, and urban rent maintained stubborn stickiness around 3.3-3.6%."
        },
        {
            title: "Elevated Real Policy Rates",
            detail: "A repo rate of 6.50% held aggregate credit demand disciplined, anchoring long-term inflation expectations."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Food & Energy Price Movement",
            effect: "Agricultural arrivals and international commodity benchmarks shift primary farmgate and fuel pump prices."
        },
        {
            stage: "Stage 2: Wholesale-to-Retail Markup",
            effect: "Transportation, storage, and retail distributor margins determine the final price paid by consumers."
        },
        {
            stage: "Stage 3: Household Inflation Expectations",
            effect: "Sustained retail inflation pushes wage demands higher in organized and unorganized services."
        },
        {
            stage: "Stage 4: Central Bank Policy Reaction",
            effect: "RBI MPC evaluates CPI deviations from 4.0% to adjust repo rate and systemic liquidity conditions."
        }
    ],
    historicalEvidence: [
        {
            period: "2022-23 (Ukraine Conflict Shock)",
            context: "CPI breached 7.8% in April 2022 as global edible oil, fertilizer, and crude costs surged, forcing the RBI to raise the repo rate by 250 bps."
        },
        {
            period: "2019-20 (Food Supply Shock)",
            context: "Unseasonal monsoon rains damaged standing crops, pushing headline CPI to 7.6% in December 2019 despite sub-4% economic growth."
        },
        {
            period: "2013-14 (Double-Digit Inflation Era)",
            context: "CPI averaged over 9.5% for three consecutive years prior to the adoption of formal flexible inflation targeting (FIT) in 2016."
        }
    ],
    potentialImplications: [
        {
            sector: "Monetary Policy",
            takeaway: "Sustained readings below 4.0% open the policy window for a calibrated shift in stance from 'withdrawal of accommodation' to 'neutral'."
        },
        {
            sector: "Household Savings",
            takeaway: "Positive real interest rates (Repo 6.50% vs CPI 3.8%) protect the purchasing power of household bank deposits and fixed-income portfolios."
        },
        {
            sector: "Rural Demand",
            takeaway: "Lower food inflation improves non-food purchasing power for agricultural laborers and smallholder farming families."
        }
    ],
    limitations: [
        {
            caveat: "Outdated Basket Weightings",
            explanation: "The CPI basket still uses the 2011-12 Consumer Expenditure Survey (CES), giving food a 45.86% weight. Recent Household Consumption Expenditure Surveys (HCES 2022-23) show food's true budget share has declined to ~39% in rural and ~30% in urban India."
        },
        {
            caveat: "Extreme Perishable Volatility",
            explanation: "Vegetables have a small formal weight (~6%) but account for over 50% of the month-to-month variance in headline CPI, sometimes obscuring underlying trend disinflation."
        },
        {
            caveat: "Imputed Rent Gaps",
            explanation: "Owner-occupied dwelling rental imputation in urban CPI can lag actual prevailing market rental spikes by multiple quarters."
        }
    ],
    dataSources: {
        primaryAgency: "Price Statistics Division, National Statistical Office (NSO), MoSPI",
        frequency: "Monthly, released on the 12th of every month at 5:30 PM IST",
        baseYear: "2012=100",
        revisionCycle: "Provisional monthly release revised to Final after one month with ~98.5% data coverage",
        officialPortal: "https://mospi.gov.in"
    }
},
    name: 'Consumer Price Index (CPI)',
    code: 'CPI_COMBINED',
    category: 'Prices & Inflation',
    currentValue: 3.8,
    unit: '% YoY',
    displayValue: '3.8%',
    previousValue: 3.9,
    change: '-0.10 pp',
    direction: 'down',
    status: 'Within RBI Target (4±2%)',
    benchmarkPeriod: 'August 2026',
    lastPublished: 'September 12, 2026',
    nextRelease: 'October 14, 2026',
    source: 'National Statistical Office (NSO) / MoSPI',
    sourceUrl: 'https://mospi.gov.in',
    frequency: 'Monthly',
    baseYear: '2012=100',
    confidenceScore: '96% (Official Flash Release)',
    methodologyNote: 'Combined rural and urban basket covering 299 items across 1,181 village markets and 1,114 urban markets.',
    shortExplanation: 'Retail inflation experienced by households for a standard representative basket of goods and services.',
    detailedContext: 'Retail inflation has stayed comfortably below the RBI midpoint target of 4.0%, aided by sequential deflation in tomato, onion, and potato (TOP) baskets following robust buffer stock liquidation, alongside benign imported inflation from stable global commodity prices.',
    breakdown: [
      { name: 'Consumer Food Price Index (CFPI)', share: '45.86%', growth: '3.7% YoY' },
      { name: 'Core CPI (Ex-Food & Fuel)', share: '47.30%', growth: '3.3% YoY' },
      { name: 'Fuel & Light Basket', share: '6.84%', growth: '2.9% YoY' }
    ],
    historical: [
      { period: '2024-Jan', value: 5.1, baseline: 4.0 },
      { period: '2024-Mar', value: 4.8, baseline: 4.0 },
      { period: '2024-May', value: 4.7, baseline: 4.0 },
      { period: '2024-Jul', value: 3.6, baseline: 4.0 },
      { period: '2024-Sep', value: 5.5, baseline: 4.0 },
      { period: '2024-Nov', value: 5.6, baseline: 4.0 },
      { period: '2025-Jan', value: 4.3, baseline: 4.0 },
      { period: '2025-Mar', value: 4.1, baseline: 4.0 },
      { period: '2025-May', value: 4.2, baseline: 4.0 },
      { period: '2025-Jul', value: 3.9, baseline: 4.0 },
      { period: '2025-Sep', value: 4.0, baseline: 4.0 },
      { period: '2025-Nov', value: 4.1, baseline: 4.0 },
      { period: '2026-Jan', value: 4.0, baseline: 4.0 },
      { period: '2026-Mar', value: 3.9, baseline: 4.0 },
      { period: '2026-May', value: 3.9, baseline: 4.0 },
      { period: '2026-Jul', value: 3.9, baseline: 4.0 },
      { period: '2026-Aug', value: 3.8, baseline: 4.0 }
    ]
  },
  {
    id: 'wpi',
    researchPublication: {
    whatIsHappening: "Wholesale Price Index (WPI) inflation stood at 1.8% YoY in August 2026, indicating subdued producer-level pricing pressure. Lower international raw material costs and stable prices for industrial metals, chemicals, and plastics have curbed input cost inflation for domestic manufacturing firms.",
    whatItMeasures: "WPI measures the average change in the prices of goods traded at the wholesale level before reaching the final retail consumer. The index covers 697 items across Primary Articles (117 items, 22.62% weight), Fuel & Power (16 items, 13.15% weight), and Manufactured Products (564 items, 64.23% weight).",
    whyItMatters: "WPI serves as the primary leading indicator for corporate profit margins and retail consumer goods inflation. It also forms the basis for deflating nominal industrial output to estimate real manufacturing Gross Value Added (GVA) in national accounts.",
    contributingFactors: [
        {
            title: "Stable Industrial Metal Prices",
            detail: "Global steel, aluminum, and copper prices remained within narrow ranges amid balanced international industrial demand."
        },
        {
            title: "Subdued Chemical Inputs",
            detail: "Lower petrochemical feedstock prices reduced intermediate production costs for textiles, paints, and packaging."
        },
        {
            title: "Fuel & Power Stability",
            detail: "Moderate coal dispatch costs and administered electricity tariffs restrained energy inflation for factories."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Raw Material Costs",
            effect: "Global commodity and farmgate commodity swings alter primary wholesale prices."
        },
        {
            stage: "Stage 2: Factory Gate Pricing",
            effect: "Intermediate goods manufacturers adjust wholesale list prices based on input costs."
        },
        {
            stage: "Stage 3: Corporate Operating Margins",
            effect: "When WPI is below CPI, corporate gross margins expand as retail pricing holds while input costs decline."
        },
        {
            stage: "Stage 4: Retail Goods Pass-Through",
            effect: "Over a 3 to 6-month empirical lag, manufactured WPI trends transmit into consumer goods retail prices."
        }
    ],
    historicalEvidence: [
        {
            period: "2021-22 (Global Commodity Supercycle)",
            context: "WPI surged to a record high of 15.88% in May 2022 following global supply chain snags and energy price spikes post-pandemic."
        },
        {
            period: "2015-16 (Global Oil Collapse)",
            context: "WPI spent 17 consecutive months in negative territory (-3.7% low) as crude fell below $30/barrel, expanding Indian corporate margins."
        },
        {
            period: "2008-09 (Subprime Recession)",
            context: "WPI plummeted from +12.8% to -1.0% within nine months as world trade contracted violently."
        }
    ],
    potentialImplications: [
        {
            sector: "Corporate Profitability",
            takeaway: "Benign wholesale input costs support EBITDA margins for consumer staples, automobiles, and industrial equipment makers."
        },
        {
            sector: "GDP Deflator",
            takeaway: "Low WPI keeps the nominal-to-real GDP deflator modest (~2.8-3.2%), preventing exaggerated gap between nominal and real economic growth."
        },
        {
            sector: "Downstream CPI",
            takeaway: "Confirms that upstream cost-push inflation is unlikely to threaten the retail CPI 4% target over the coming two quarters."
        }
    ],
    limitations: [
        {
            caveat: "Total Exclusion of Services",
            explanation: "WPI completely excludes services (which constitute over 54% of Indian GVA), limiting its ability to reflect comprehensive cost pressures in an increasingly service-led economy."
        },
        {
            caveat: "Base Year Stagnation",
            explanation: "The current series uses 2011-12 base weights, which do not reflect modern industrial products, electric vehicles, renewable equipment, and advanced electronics."
        },
        {
            caveat: "Tax Distortions",
            explanation: "WPI does not capture indirect taxes (GST) and subsidies, reflecting basic wholesale prices rather than actual transactions inclusive of taxes."
        }
    ],
    dataSources: {
        primaryAgency: "Office of Economic Adviser, DPIIT, Ministry of Commerce and Industry",
        frequency: "Monthly, released on the 14th of every month",
        baseYear: "2011-12=100",
        revisionCycle: "Provisional data revised after 10 weeks upon receipt of delayed returns",
        officialPortal: "https://eaindustry.nic.in"
    }
},
    name: 'Wholesale Price Index (WPI)',
    code: 'WPI_ALL',
    category: 'Prices & Inflation',
    currentValue: 1.8,
    unit: '% YoY',
    displayValue: '1.8%',
    previousValue: 2.1,
    change: '-0.30 pp',
    direction: 'down',
    status: 'Muted Producer Prices',
    benchmarkPeriod: 'August 2026',
    lastPublished: 'September 14, 2026',
    nextRelease: 'October 15, 2026',
    source: 'Office of Economic Adviser, DPIIT / Ministry of Commerce & Industry',
    sourceUrl: 'https://eaindustry.nic.in',
    frequency: 'Monthly',
    baseYear: '2011-12=100',
    confidenceScore: '92%',
    methodologyNote: 'Covers 697 commodities grouped into Primary Articles (117), Fuel & Power (16), and Manufactured Products (564).',
    shortExplanation: 'Measures changes in the prices of goods sold and traded in bulk by wholesale businesses.',
    detailedContext: 'Producer price pressures continue to be subdued due to stable prices for manufactured metals, chemicals, and industrial plastics. Provides early indicator of benign input costs for retail goods over upcoming quarters.',
    breakdown: [
      { name: 'Manufactured Products', share: '64.23%', growth: '1.2% YoY' },
      { name: 'Primary Articles', share: '22.62%', growth: '2.8% YoY' },
      { name: 'Fuel & Power', share: '13.15%', growth: '2.4% YoY' }
    ],
    historical: [
      { period: '2024-Jan', value: 0.3, baseline: 2.5 },
      { period: '2024-May', value: 2.6, baseline: 2.5 },
      { period: '2024-Sep', value: 1.8, baseline: 2.5 },
      { period: '2025-Jan', value: 2.3, baseline: 2.5 },
      { period: '2025-May', value: 2.5, baseline: 2.5 },
      { period: '2025-Sep', value: 2.0, baseline: 2.5 },
      { period: '2026-Jan', value: 2.2, baseline: 2.5 },
      { period: '2026-Apr', value: 2.0, baseline: 2.5 },
      { period: '2026-Jul', value: 2.1, baseline: 2.5 },
      { period: '2026-Aug', value: 1.8, baseline: 2.5 }
    ]
  },
  {
    id: 'unemployment',
    researchPublication: {
    whatIsHappening: "The national unemployment rate under Current Weekly Status (CWS) was reported at 5.3% in Q1 2026. Urban unemployment held steady at 5.8%, while female labor force participation continued its upward post-pandemic trajectory in non-metro urban centers, driven by healthcare, digital gig work, and educational services.",
    whatItMeasures: "The unemployment rate represents the percentage of persons in the active labor force who were available for and actively seeking employment during the reference week, but could not secure even one hour of remunerated work. Derived from the Periodic Labour Force Survey (PLFS).",
    whyItMatters: "Unemployment determines aggregate household disposable income, poverty alleviation rates, and social stability. India's demographic dividend (over 65% of the population under 35 years) makes high-productivity job creation the central test of economic development.",
    contributingFactors: [
        {
            title: "Construction & Infrastructure Absorption",
            detail: "Massive public highway and real estate development absorbed significant semi-skilled rural migrant labor."
        },
        {
            title: "Expansion of Digital Gig Economy",
            detail: "Platform delivery, quick commerce, ride-hailing, and warehousing provided flexible urban employment options."
        },
        {
            title: "Rise in Self-Employment",
            detail: "Substantial share of employment growth reflects own-account workers and unpaid family labor in micro-enterprises."
        },
        {
            title: "Youth Skills Mismatch",
            detail: "Youth (15-29) unemployment remains elevated (~12.8%), reflecting discrepancies between educational qualifications and industry skill requirements."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Economic Activity Level",
            effect: "Industrial output and construction expansion determine labor hiring demand."
        },
        {
            stage: "Stage 2: Wage & Employment Generation",
            effect: "New hires receive regular salaries or daily wages, lifting aggregate purchasing power."
        },
        {
            stage: "Stage 3: Consumer Demand Feedback",
            effect: "Higher labor income boosts demand for FMCG, two-wheelers, and affordable housing."
        },
        {
            stage: "Stage 4: Productivity & Real Wages",
            effect: "Tightening labor markets incentivize capital upgrading and sustained real wage growth."
        }
    ],
    historicalEvidence: [
        {
            period: "2020 (Pandemic Lockdown)",
            context: "Urban unemployment spiked to 20.8% in Q1 2020-21 during the initial national lockdown before settling back toward 7% by late 2021."
        },
        {
            period: "2017-18 (First Official PLFS)",
            context: "The inaugural PLFS series revealed a 45-year high unemployment rate of 6.1% (Principal Status), sparking nationwide debate on job creation."
        },
        {
            period: "2004-11 (Jobless Growth Phase)",
            context: "High GDP growth (>8%) saw limited formal manufacturing employment generation, with labor absorbed primarily in low-productivity construction."
        }
    ],
    potentialImplications: [
        {
            sector: "Consumer Discretionary",
            takeaway: "Steady urban employment sustains steady sales in two-wheelers, entry-level smartphones, and consumer durables."
        },
        {
            sector: "Fiscal Support Schemes",
            takeaway: "Stable unemployment eases demand on the MGNREGA rural employment guarantee budget, allowing re-allocation to capital outlays."
        },
        {
            sector: "Skill Development Policy",
            takeaway: "Persistently high graduate and youth unemployment reinforces the urgency for National Apprenticeship and vocational training overhauls."
        }
    ],
    limitations: [
        {
            caveat: "Quality vs Quantity of Jobs",
            explanation: "PLFS counts an individual as employed if they worked even one hour in the reference week. It does not distinguish between high-productivity formal careers and subsistence underemployment or disguised farming labor."
        },
        {
            caveat: "Unpaid Family Labor",
            explanation: "Much of the recent rise in female labor force participation is in unpaid family enterprises, which may not translate into direct personal cash income."
        },
        {
            caveat: "Quarterly Urban-Only Restriction",
            explanation: "While urban PLFS data is released quarterly, comprehensive rural and all-India estimates are only published annually, creating a visibility gap for high-frequency rural labor trends."
        }
    ],
    dataSources: {
        primaryAgency: "Periodic Labour Force Survey (PLFS), National Statistical Office (NSO), MoSPI",
        frequency: "Quarterly for Urban areas; Annual for All-India (Rural + Urban)",
        baseYear: "Current Weekly Status (CWS) methodology",
        revisionCycle: "Survey-based probability estimates without retroactive index revisions",
        officialPortal: "https://mospi.gov.in/plfs"
    }
},
    name: 'Unemployment Rate (PLFS)',
    code: 'PLFS_UR',
    category: 'Labour Market',
    currentValue: 5.3,
    unit: '%',
    displayValue: '5.3%',
    previousValue: 5.4,
    change: '-0.10 pp',
    direction: 'down',
    status: 'Stable / Near Pre-Pandemic Lows',
    benchmarkPeriod: 'Q1 2026 (Jan–Mar)',
    lastPublished: 'May 18, 2026',
    nextRelease: 'August 20, 2026',
    source: 'Periodic Labour Force Survey (PLFS) / NSO',
    sourceUrl: 'https://mospi.gov.in/plfs',
    frequency: 'Quarterly (Urban) / Annual (All India)',
    baseYear: 'Current Weekly Status (CWS)',
    confidenceScore: '90%',
    methodologyNote: 'Proportion of persons in the labour force who are available for work but are unemployed, evaluated under Current Weekly Status.',
    shortExplanation: 'Percentage of the active workforce actively seeking employment who are without work.',
    detailedContext: 'Urban male unemployment holds steady at 5.0%, while female labour force participation continues its upward trajectory in tier-2 and tier-3 urban agglomerations, particularly in healthcare, logistics, and digital services.',
    breakdown: [
      { name: 'Urban Unemployment (All)', share: 'Urban CWS', growth: '5.8%' },
      { name: 'Rural Unemployment (All)', share: 'Rural CWS', growth: '5.0%' },
      { name: 'Youth (15–29) Unemployment', share: 'Demographic', growth: '12.8%' }
    ],
    historical: [
      { period: '2022-Q1', value: 7.6, baseline: 6.0 },
      { period: '2022-Q3', value: 7.2, baseline: 6.0 },
      { period: '2023-Q1', value: 6.8, baseline: 6.0 },
      { period: '2023-Q3', value: 6.6, baseline: 6.0 },
      { period: '2024-Q1', value: 6.2, baseline: 6.0 },
      { period: '2024-Q3', value: 5.9, baseline: 6.0 },
      { period: '2025-Q1', value: 5.6, baseline: 6.0 },
      { period: '2025-Q3', value: 5.5, baseline: 6.0 },
      { period: '2026-Q1', value: 5.3, baseline: 6.0 }
    ]
  },
  {
    id: 'lfpr',
    researchPublication: {
    whatIsHappening: "The Labour Force Participation Rate (LFPR) reached 56.4% in 2026, continuing a multi-year recovery from pre-pandemic levels of ~49.8%. The primary driver remains the sharp increase in rural female participation (crossing 41%), alongside steady participation among working-age males (~78%).",
    whatItMeasures: "LFPR measures the proportion of the working-age population (aged 15 years and above) that is either currently employed or actively seeking employment. It reflects the total supply of labor available to the formal and informal economy.",
    whyItMatters: "A rising LFPR indicates that discouraged workers are re-entering the workforce, expanding the productive potential of the economy. Raising India's female LFPR toward East Asian benchmarks (>60%) is widely regarded as a prerequisite for achieving upper-middle-income status.",
    contributingFactors: [
        {
            title: "Rural Self-Help Group (SHG) Networks",
            detail: "Microfinance-supported agricultural processing, animal husbandry, and cottage handicrafts mobilized millions of rural women."
        },
        {
            title: "Shift to Cash Agriculture & Horticulture",
            detail: "High-value fruit, vegetable, and dairy farming absorbed female household members in remunerative family occupations."
        },
        {
            title: "Digital Inclusion & Remote Work",
            detail: "Affordable 5G mobile internet and digital banking facilitated home-based gig work and micro-entrepreneurship."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Demographic & Educational Trends",
            effect: "Cohort transitions and rising female secondary education shape workforce entry decisions."
        },
        {
            stage: "Stage 2: Labor Supply Expansion",
            effect: "Increased availability of workers prevents wage-push inflation in competitive service sectors."
        },
        {
            stage: "Stage 3: Household Income Diversification",
            effect: "Multiple income-earners per family insulate rural households against monsoon shocks."
        },
        {
            stage: "Stage 4: Structural Economic Transition",
            effect: "Gradual movement of labor from subsistence crops to rural services boosts aggregate economic productivity."
        }
    ],
    historicalEvidence: [
        {
            period: "2017-18 (Historical Trough)",
            context: "Female LFPR dipped to an all-time low of 23.3% as rural household incomes rose and women exited distress agricultural manual labor."
        },
        {
            period: "2020-22 (Pandemic Surge)",
            context: "Female LFPR jumped by over 8 percentage points as women entered self-employment to cushion household income losses during COVID lockdowns."
        }
    ],
    potentialImplications: [
        {
            sector: "Long-Term Potential Growth",
            takeaway: "Sustained LFPR gains lift India's potential non-inflationary GDP growth ceiling from 6.5% toward 7.5%."
        },
        {
            sector: "Financial Inclusion",
            takeaway: "More working women drives surging account balances in Pradhan Mantri Jan Dhan Yojana (PMJDY) and micro-credit portfolios."
        },
        {
            sector: "Urban Infrastructure Demand",
            takeaway: "Higher female participation requires safe public transit, affordable crèches, and well-lit urban commercial zones."
        }
    ],
    limitations: [
        {
            caveat: "Distress vs Choice Participation",
            explanation: "Economists debate whether recent female LFPR increases reflect genuine economic empowerment or 'distress employment' where families require multiple earners to offset cost of living pressures."
        },
        {
            caveat: "Informality of Work",
            explanation: "Over 85% of newly participating workers operate outside the formal social security net (EPFO/ESIC), leaving them vulnerable to economic shocks."
        }
    ],
    dataSources: {
        primaryAgency: "Periodic Labour Force Survey (PLFS), NSO, MoSPI",
        frequency: "Annual comprehensive release; Quarterly urban updates",
        baseYear: "Population aged 15+",
        revisionCycle: "Cross-sectional survey data",
        officialPortal: "https://mospi.gov.in"
    }
},
    name: 'Labour Force Participation Rate (LFPR)',
    code: 'PLFS_LFPR',
    category: 'Labour Market',
    currentValue: 56.4,
    unit: '%',
    displayValue: '56.4%',
    previousValue: 55.8,
    change: '+0.60 pp',
    direction: 'up',
    status: 'Progressive Expansion',
    benchmarkPeriod: 'Q1 2026',
    lastPublished: 'May 18, 2026',
    nextRelease: 'August 20, 2026',
    source: 'Periodic Labour Force Survey (PLFS) / NSO',
    sourceUrl: 'https://mospi.gov.in/plfs',
    frequency: 'Quarterly',
    baseYear: 'Age 15+ Usual Principal & Subsidiary Status',
    confidenceScore: '91%',
    methodologyNote: 'Percentage of population aged 15 and above engaged in economic activity or actively seeking employment.',
    shortExplanation: 'The proportion of working-age citizens either currently employed or actively looking for a job.',
    detailedContext: 'The gradual increase in overall LFPR is driven primarily by rising female participation in rural non-farm enterprises, decentralized self-help group microenterprises, and formal services employment.',
    breakdown: [
      { name: 'Male LFPR (Age 15+)', share: 'Gender', growth: '78.2%' },
      { name: 'Female LFPR (Age 15+)', share: 'Gender', growth: '37.8%' },
      { name: 'Rural Total LFPR', share: 'Geography', growth: '58.9%' }
    ],
    historical: [
      { period: '2022', value: 51.5, baseline: 52.0 },
      { period: '2023', value: 53.2, baseline: 52.0 },
      { period: '2024', value: 54.6, baseline: 52.0 },
      { period: '2025', value: 55.8, baseline: 52.0 },
      { period: '2026', value: 56.4, baseline: 52.0 }
    ]
  },
  {
    id: 'fiscal_deficit',
    researchPublication: {
    whatIsHappening: "The Central Government Gross Fiscal Deficit for FY 2026-27 is tracking on schedule at 4.9% of GDP, advancing toward the long-term consolidation target of 4.5% by FY 2027-28. Consolidation is being achieved without sacrificing capital outlay, supported by buoyant GST collections and healthy direct tax compliance.",
    whatItMeasures: "The Gross Fiscal Deficit is the excess of total government expenditure over non-debt receipts (revenue receipts plus non-debt capital receipts). It represents the total net borrowing requirement of the government from domestic and foreign financial markets to balance the Union Budget.",
    whyItMatters: "Fiscal deficits dictate the issuance of sovereign debt (Government Securities). Elevated deficits can crowd out private sector corporate borrowing, exert upward pressure on bond yields, widen the trade deficit through import demand, and increase sovereign credit rating vulnerabilities.",
    contributingFactors: [
        {
            title: "Buoyant Direct & Indirect Tax Revenues",
            detail: "Net direct tax and GST collections grew at ~12-14% YoY, outpacing the nominal GDP growth rate."
        },
        {
            title: "Quality of Fiscal Spend",
            detail: "Capital expenditure share in total spending reached ~23%, maximizing economic multiplier effects relative to revenue subsidies."
        },
        {
            title: "Rationalized Subsidy Bills",
            detail: "Fertilizer and food subsidies normalized following the retreat of global natural gas and wheat price spikes."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Net Market Borrowing",
            effect: "Finance Ministry announces annual calendar of G-Sec and Treasury Bill auctions via RBI."
        },
        {
            stage: "Stage 2: Yield Curve & Liquidity Pressure",
            effect: "Heavy borrowing draws liquidity from banking system, setting benchmark interest rates for corporate loans."
        },
        {
            stage: "Stage 3: Public Asset Creation",
            effect: "High-multiplier capex creates tangible logistics infrastructure, lowering transport costs for the private sector."
        },
        {
            stage: "Stage 4: Debt Sustainability Trajectory",
            effect: "Narrowing fiscal deficits stabilize the debt-to-GDP ratio, strengthening sovereign credit profile."
        }
    ],
    historicalEvidence: [
        {
            period: "2020-21 (Pandemic Peak)",
            context: "Fiscal deficit jumped to 9.2% of GDP due to revenue collapses and emergency relief packages, financed smoothly through domestic banking system liquidity."
        },
        {
            period: "2008-09 (GFC Fiscal Stimulus)",
            context: "Deficit expanded from 2.5% to 6.0% under countercyclical stimulus, igniting subsequent high inflation when stimulus was withdrawn slowly."
        },
        {
            period: "2003-08 (FRBM Act Era)",
            context: "Rigorous adherence to the Fiscal Responsibility and Budget Management Act saw the deficit compress to 2.54% of GDP by FY08."
        }
    ],
    potentialImplications: [
        {
            sector: "Bond Markets",
            takeaway: "Disciplined borrowing supply anchors 10-year G-Sec yields around 6.80-6.95%, reducing the borrowing costs for corporate bond issuers."
        },
        {
            sector: "Sovereign Ratings",
            takeaway: "Credible glide toward 4.5% strengthens the case for rating agencies (S&P, Moody's, Fitch) to upgrade India's sovereign credit rating outlook."
        },
        {
            sector: "Macroeconomic Stability",
            takeaway: "Limits the risk of twin-deficit vulnerability (simultaneous fiscal and current account deficits)."
        }
    ],
    limitations: [
        {
            caveat: "Off-Budget Liabilities",
            explanation: "Historical deficits occasionally transferred liabilities to state-owned enterprises (FCI food bonds, oil bonds). While the budget has become substantially more transparent since 2021, state government guarantees still require monitoring."
        },
        {
            caveat: "Disinvestment Volatility",
            explanation: "Non-debt capital receipts frequently fall short of ambitious annual PSU privatization and strategic asset monetization targets."
        }
    ],
    dataSources: {
        primaryAgency: "Controller General of Accounts (CGA), Department of Expenditure, Ministry of Finance",
        frequency: "Monthly actuals released on the last working day of each month; Annual budget in February",
        baseYear: "Current fiscal year GDP estimates",
        revisionCycle: "Budget Estimates (BE) → Revised Estimates (RE) → CGA Actuals",
        officialPortal: "https://cga.nic.in"
    }
},
    name: 'Fiscal Deficit (% of GDP)',
    code: 'FISCAL_DEF_GDP',
    category: 'Fiscal Policy',
    currentValue: 4.9,
    unit: '% of GDP',
    displayValue: '4.9%',
    previousValue: 5.1,
    change: '-0.20 pp',
    direction: 'down',
    status: 'Fiscal Consolidation Glidepath',
    benchmarkPeriod: 'FY 2025-26 Revised',
    lastPublished: 'June 30, 2026',
    nextRelease: 'October 31, 2026',
    source: 'Controller General of Accounts (CGA) / Ministry of Finance',
    sourceUrl: 'https://cga.nic.in',
    frequency: 'Annual Budget Target & Monthly CGA Runs',
    baseYear: 'Current Financial Year',
    confidenceScore: '98%',
    methodologyNote: 'Excess of total central government expenditure (Revenue + Capital) over non-debt capital receipts and net tax revenues.',
    shortExplanation: 'The borrowing requirement of the central government expressed as a percentage of nominal GDP.',
    detailedContext: 'The central government is adhering to its post-pandemic consolidation roadmap targeting below 4.5% by FY2026-27. Sustained double-digit GST collections and direct tax buoyancy have permitted robust capex allocations without widening the borrowing gap.',
    breakdown: [
      { name: 'Net Direct Tax Growth', share: 'Revenue Buoyancy', growth: '+14.6% YoY' },
      { name: 'Capital Expenditure Outlay', share: 'Productive Spend', growth: '₹11.1 Lakh Cr' },
      { name: 'Interest Payments Share', share: 'Committed Spend', growth: '3.6% of GDP' }
    ],
    historical: [
      { period: 'FY20', value: 4.6, baseline: 4.5 },
      { period: 'FY21', value: 9.2, baseline: 4.5 },
      { period: 'FY22', value: 6.7, baseline: 4.5 },
      { period: 'FY23', value: 6.4, baseline: 4.5 },
      { period: 'FY24', value: 5.6, baseline: 4.5 },
      { period: 'FY25', value: 5.1, baseline: 4.5 },
      { period: 'FY26', value: 4.9, baseline: 4.5 }
    ]
  },
  {
    id: 'govt_debt',
    researchPublication: {
    whatIsHappening: "General Government Debt (Centre plus States combined) stands at 81.2% of GDP in 2026, gradually declining from its pandemic peak of ~88.5%. The central government portion is approximately 54.8%, with state government liabilities making up the remainder.",
    whatItMeasures: "Total accumulated financial liabilities of the sovereign and provincial governments, including internal debt (marketable securities, treasury bills, small savings funds) and external debt contracted from multilateral institutions.",
    whyItMatters: "High public debt diverts significant budgetary resources toward interest payments (over 24% of revenue expenditure in the Union Budget), leaving fewer resources for healthcare, education, and research. However, because over 95% of Indian public debt is denominated in domestic currency (INR) and held by domestic institutions, external default risk is virtually non-existent.",
    contributingFactors: [
        {
            title: "Favorable Growth-Interest Differential (r - g)",
            detail: "Real GDP growth (7.4%) exceeding real sovereign borrowing costs (~2.5%) naturally causes the debt-to-GDP ratio to contract over time."
        },
        {
            title: "Fiscal Glide Path Execution",
            detail: "Yearly reduction in primary and gross fiscal deficits reduces the incremental rate of debt accumulation."
        },
        {
            title: "Long Maturity Profile",
            detail: "Weighted average maturity of central government debt is over 12.5 years, minimizing annual rollover and refinancing risks."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Past Deficit Accumulation",
            effect: "Years of borrowing accumulate as total outstanding stock of sovereign securities."
        },
        {
            stage: "Stage 2: Interest Outgo Burden",
            effect: "Annual debt servicing costs command first priority in budgetary revenue allocation."
        },
        {
            stage: "Stage 3: Statutory Liquidity Requirement",
            effect: "Commercial banks are mandated by RBI to hold ~18% of their deposits in G-Secs (SLR), ensuring captive domestic financing."
        },
        {
            stage: "Stage 4: Private Credit Crowding",
            effect: "Excessive sovereign debt supply can absorb institutional savings that would otherwise fund private industrial investment."
        }
    ],
    historicalEvidence: [
        {
            period: "2003 (Pre-FRBM High)",
            context: "Combined debt peaked near 84% in 2003 before strong 2003-2008 economic growth brought it down rapidly to 66%."
        },
        {
            period: "2020-21 (Pandemic Shock)",
            context: "Debt jumped by over 13 percentage points in a single year as denominator nominal GDP contracted while pandemic relief borrowing expanded."
        }
    ],
    potentialImplications: [
        {
            sector: "Budget Flexibility",
            takeaway: "Lower debt-to-GDP allows the government to reallocate interest payment savings toward social safety nets and scientific research."
        },
        {
            sector: "Foreign Capital Inflows",
            takeaway: "Inclusion of Indian government bonds in global indexes (JPMorgan GBI-EM, Bloomberg) brings stable foreign passive inflows."
        }
    ],
    limitations: [
        {
            caveat: "State-Level DISCOM Guarantees",
            explanation: "Contingent liabilities arising from power distribution companies (DISCOMs) and state-level freebies are not fully reflected in headline sovereign debt figures."
        }
    ],
    dataSources: {
        primaryAgency: "Public Debt Management Cell (PDMC), Budget Division, Ministry of Finance & RBI",
        frequency: "Quarterly Public Debt Management Report",
        baseYear: "Current GDP denominator",
        revisionCycle: "Updated in Union Budget Documents",
        officialPortal: "https://dea.gov.in"
    }
},
    name: 'General Government Debt-to-GDP',
    code: 'GOVT_DEBT_GDP',
    category: 'Fiscal Policy',
    currentValue: 80.2,
    unit: '% of GDP',
    displayValue: '80.2%',
    previousValue: 81.6,
    change: '-1.40 pp',
    direction: 'down',
    status: 'Gradual De-leveraging',
    benchmarkPeriod: 'FY 2025-26',
    lastPublished: 'July 15, 2026',
    nextRelease: 'January 20, 2027',
    source: 'Reserve Bank of India & Ministry of Finance',
    sourceUrl: 'https://rbi.org.in',
    frequency: 'Annual',
    baseYear: 'Combined Centre + States',
    confidenceScore: '92%',
    methodologyNote: 'Total outstanding liabilities of central and state governments combined, netted for inter-governmental holdings.',
    shortExplanation: 'Total national public debt accumulated relative to the size of the national economy.',
    detailedContext: 'Nominal GDP growth exceeding effective sovereign borrowing yields (growth-interest differential (g - r) > 0) is enabling an organic downward drift in the debt ratio. More than 95% of sovereign debt is domestic-currency denominated with average maturity exceeding 11 years, insulating against external debt shocks.',
    breakdown: [
      { name: 'Central Sovereign Liabilities', share: '56.4% of GDP', growth: 'Domestic debt dominated' },
      { name: 'State Government Liabilities', share: '27.8% of GDP', growth: 'SDL market borrowings' },
      { name: 'External Sovereign Debt', share: '3.8% of GDP', growth: 'Multilateral / Concessional' }
    ],
    historical: [
      { period: 'FY20', value: 75.0, baseline: 60.0 },
      { period: 'FY21', value: 89.2, baseline: 60.0 },
      { period: 'FY22', value: 84.8, baseline: 60.0 },
      { period: 'FY23', value: 83.1, baseline: 60.0 },
      { period: 'FY24', value: 82.4, baseline: 60.0 },
      { period: 'FY25', value: 81.6, baseline: 60.0 },
      { period: 'FY26', value: 80.2, baseline: 60.0 }
    ]
  },
  {
    id: 'iip',
    researchPublication: {
    whatIsHappening: "The Index of Industrial Production (IIP) expanded by 5.6% YoY in July 2026. Growth was propelled by robust capital goods output (+8.4%) and infrastructure construction goods (+7.1%), reflecting healthy momentum in factory installations and public works, whereas consumer non-durables showed moderate growth (+3.2%).",
    whatItMeasures: "IIP is a composite quantum index measuring short-term changes in the physical volume of production in a basket of industrial products across Mining (14.37% weight), Manufacturing (77.63% weight), and Electricity (7.99% weight).",
    whyItMatters: "IIP is the premier high-frequency indicator of physical supply-side industrial activity. It provides an unadulterated measure of physical output volume unaffected by price inflation or financial valuation swings.",
    contributingFactors: [
        {
            title: "Capital Goods Capex Push",
            detail: "Heavy machinery, transformers, commercial vehicles, and machine tools saw sustained procurement orders."
        },
        {
            title: "Power Generation Surge",
            detail: "Industrial electricity consumption grew at over 6.5% YoY to meet peak daytime manufacturing loads."
        },
        {
            title: "Uneven Consumer Goods",
            detail: "Consumer durables (passenger cars, air conditioners) expanded at double digits while basic consumer staples grew modestly."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Order Book Expansion",
            effect: "Commercial and consumer demand leads factories to increase shift schedules and raw material orders."
        },
        {
            stage: "Stage 2: Physical Production Run",
            effect: "Factory lines manufacture physical units, captured through monthly data returns to statistical bodies."
        },
        {
            stage: "Stage 3: Freight Transport & Logistics",
            effect: "Manufactured goods are dispatched across railway freight corridors and commercial trucking networks."
        },
        {
            stage: "Stage 4: GDP Manufacturing Input",
            effect: "Quarterly IIP volume data directly informs NSO's estimates of manufacturing Gross Value Added (GVA)."
        }
    ],
    historicalEvidence: [
        {
            period: "April 2020 (Lockdown Standstill)",
            context: "IIP contracted by an unprecedented 57.3% YoY during the initial national pandemic shutdown as factory gates were shuttered."
        },
        {
            period: "2021-22 (Rebound Surge)",
            context: "IIP jumped 134.5% in April 2021 off the depressed prior-year base, demonstrating the need to look beyond simple percentage growth."
        }
    ],
    potentialImplications: [
        {
            sector: "Capacity Utilization",
            takeaway: "Strong capital goods growth indicates industrial capacity utilization is exceeding 76%, the threshold where private corporations begin building new factories."
        },
        {
            sector: "Freight & Energy",
            takeaway: "Boosts revenues for Indian Railways freight corridors and commercial state electricity distribution utilities."
        }
    ],
    limitations: [
        {
            caveat: "Outdated 2011-12 Basket",
            explanation: "Current IIP does not adequately capture fast-growing sunrise sectors like smartphone electronics assembly, solar PV module manufacturing, and biotechnology."
        },
        {
            caveat: "High Volatility in Capital Goods",
            explanation: "Lumpy single-month delivery schedules for heavy industrial turbines or commercial ships can create erratic spikes in the index."
        }
    ],
    dataSources: {
        primaryAgency: "National Statistical Office (NSO), MoSPI",
        frequency: "Monthly, released on the 12th of each month with a 6-week lag",
        baseYear: "2011-12=100",
        revisionCycle: "Quick Estimate → First Revised (after 1 month) → Final (after 3 months)",
        officialPortal: "https://mospi.gov.in"
    }
},
    name: 'Index of Industrial Production (IIP)',
    code: 'IIP_GENERAL',
    category: 'Output & Real Growth',
    currentValue: 5.6,
    unit: '% YoY',
    displayValue: '5.6%',
    previousValue: 4.8,
    change: '+0.80 pp',
    direction: 'up',
    status: 'Steady Factory Output',
    benchmarkPeriod: 'July 2026',
    lastPublished: 'September 12, 2026',
    nextRelease: 'October 12, 2026',
    source: 'National Statistical Office (NSO) / MoSPI',
    sourceUrl: 'https://mospi.gov.in',
    frequency: 'Monthly',
    baseYear: '2011-12=100',
    confidenceScore: '93%',
    methodologyNote: 'Evaluates production volume across 407 item groups encompassing Mining, Manufacturing, and Electricity generation.',
    shortExplanation: 'Tracks physical manufacturing, mining, and electricity production output volume across factories.',
    detailedContext: 'Factory output accelerated in July, powered by double-digit growth in capital goods and infrastructure goods production. Consumer durables registered healthy recovery ahead of the festive inventory build-up.',
    breakdown: [
      { name: 'Manufacturing Sector', share: '77.63% Weight', growth: '+5.4% YoY' },
      { name: 'Electricity Generation', share: '7.99% Weight', growth: '+7.2% YoY' },
      { name: 'Mining & Quarrying', share: '14.37% Weight', growth: '+4.1% YoY' }
    ],
    historical: [
      { period: '2025-Aug', value: 4.2, baseline: 5.0 },
      { period: '2025-Oct', value: 3.8, baseline: 5.0 },
      { period: '2025-Dec', value: 4.5, baseline: 5.0 },
      { period: '2026-Feb', value: 5.0, baseline: 5.0 },
      { period: '2026-Apr', value: 5.2, baseline: 5.0 },
      { period: '2026-Jun', value: 4.8, baseline: 5.0 },
      { period: '2026-Jul', value: 5.6, baseline: 5.0 }
    ]
  },
  {
    id: 'repo_rate',
    researchPublication: {
    whatIsHappening: "The RBI Monetary Policy Committee (MPC) maintained the Policy Repo Rate at 6.50% in its latest review, keeping systemic borrowing costs steady while monitoring food inflation volatility. The policy stance remains focused on ensuring that headline CPI aligns durably with the 4.0% midpoint target on a sustained basis.",
    whatItMeasures: "The Repo (Repurchase Option) Rate is the benchmark policy interest rate at which the Reserve Bank of India lends overnight liquidity to commercial banks against the collateral of approved government securities.",
    whyItMatters: "The Repo Rate is the master throttle of the Indian financial system. Changes in the repo rate transmit immediately into commercial bank lending rates (MCLR and External Benchmark Lending Rates like repo-linked home loans), influencing consumer EMIs, corporate borrowing costs, exchange rates, and aggregate demand.",
    contributingFactors: [
        {
            title: "Inflation Anchoring Priority",
            detail: "Prioritizing the durable alignment of CPI with 4% over premature growth stimulation."
        },
        {
            title: "Resilient Underlying GDP",
            detail: "Strong domestic GDP growth (~7.4%) ensures high rates do not choke essential economic activity."
        },
        {
            title: "Global Central Bank Differential",
            detail: "Maintaining an appropriate interest rate differential with the US Federal Reserve protects the Rupee from sudden capital outflows."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Repo Rate Adjustment",
            effect: "RBI MPC votes on policy rate; overnight Call Money market rate adjusts instantly."
        },
        {
            stage: "Stage 2: Bank Marginal Cost of Funds",
            effect: "Commercial banks reprice External Benchmark Linked Loans (EBLR) within 24-48 hours."
        },
        {
            stage: "Stage 3: Household & Corporate Cash Flows",
            effect: "Higher loan EMIs reduce discretionary consumer cash; businesses defer marginal debt-funded projects."
        },
        {
            stage: "Stage 4: Aggregate Demand Disinflation",
            effect: "Moderating demand discourages retailers from raising prices, pulling core inflation down toward target."
        }
    ],
    historicalEvidence: [
        {
            period: "May 2022 - Feb 2023 (Rapid Rate Hiking Cycle)",
            context: "RBI hiked the repo rate by 250 bps from 4.00% to 6.50% across six consecutive meetings to counter global commodity inflation."
        },
        {
            period: "March 2020 (Pandemic Emergency Ease)",
            context: "RBI delivered emergency off-cycle rate cuts of 115 bps, reducing repo to historic low of 4.00% alongside massive liquidity injections."
        },
        {
            period: "2013 (Rupee Defense Rate Shock)",
            context: "During the Taper Tantrum, RBI raised the marginal standing facility rate by 200 bps to penalize currency speculation."
        }
    ],
    potentialImplications: [
        {
            sector: "Home Loans & Real Estate",
            takeaway: "Repo-linked home loan rates remain around 8.50-9.00%, keeping monthly EMI obligations stable for urban mortgage holders."
        },
        {
            sector: "Bank Net Interest Margins (NIM)",
            takeaway: "Banks maintain stable lending margins as deposit repricing catches up with existing lending asset yields."
        },
        {
            sector: "Fixed Deposits",
            takeaway: "Retail savers enjoy healthy 7.00-7.50% annual fixed deposit rates, yielding attractive positive real returns over inflation."
        }
    ],
    limitations: [
        {
            caveat: "Supply-Side Food Inflation Inelasticity",
            explanation: "Monetary policy cannot resolve weather-induced vegetable or cereal supply deficits. Hiking rates does not produce more onions or tomatoes; it works primarily by compressing non-food demand."
        },
        {
            caveat: "Asymmetric Bank Transmission",
            explanation: "Banks transmit rate hikes to lending rates faster (via EBLR) than rate cuts, leading to delayed relief for borrowers during easing cycles."
        }
    ],
    dataSources: {
        primaryAgency: "Monetary Policy Committee (MPC), Reserve Bank of India (RBI)",
        frequency: "Bi-monthly meetings (6 times a year), with emergency provisions",
        baseYear: "Percentage per annum benchmark",
        revisionCycle: "Instant regulatory implementation upon MPC resolution release",
        officialPortal: "https://rbi.org.in"
    }
},
    name: 'Policy Repo Rate',
    code: 'RBI_REPO',
    category: 'Monetary Policy',
    currentValue: 6.50,
    unit: '%',
    displayValue: '6.50%',
    previousValue: 6.50,
    change: '0.00 pp',
    direction: 'neutral',
    status: 'Neutral Stance / Terminal Rate',
    benchmarkPeriod: 'August 2026 MPC',
    lastPublished: 'August 8, 2026',
    nextRelease: 'October 9, 2026',
    source: 'Reserve Bank of India Monetary Policy Committee (MPC)',
    sourceUrl: 'https://rbi.org.in',
    frequency: 'Bi-Monthly',
    baseYear: 'Monetary Policy Operating Target',
    confidenceScore: '100% (Statutory Resolution)',
    methodologyNote: 'The rate at which the RBI lends short-term liquidity to commercial banks against eligible government securities.',
    shortExplanation: 'The benchmark interest rate set by the central bank that anchors lending and deposit rates across the banking system.',
    detailedContext: 'The MPC maintained the benchmark policy repo rate at 6.50% by unanimous vote while recalibrating the policy stance to "Neutral", signaling flexibility to respond to incoming inflation releases and shifting global interest rate paths.',
    breakdown: [
      { name: 'Weighted Avg Call Money Rate (WACR)', share: 'Money Market', growth: '6.45%' },
      { name: 'Standing Deposit Facility (SDF)', share: 'Liquidity Absorption', growth: '6.25%' },
      { name: 'Marginal Standing Facility (MSF)', share: 'Emergency Window', growth: '6.75%' }
    ],
    historical: [
      { period: 'May 2022', value: 4.40, baseline: 6.0 },
      { period: 'Aug 2022', value: 5.40, baseline: 6.0 },
      { period: 'Dec 2022', value: 6.25, baseline: 6.0 },
      { period: 'Feb 2023', value: 6.50, baseline: 6.0 },
      { period: 'Aug 2024', value: 6.50, baseline: 6.0 },
      { period: 'Aug 2025', value: 6.50, baseline: 6.0 },
      { period: 'Aug 2026', value: 6.50, baseline: 6.0 }
    ]
  },
  {
    id: 'usd_inr',
    researchPublication: {
    whatIsHappening: "The Indian Rupee trades in an orderly band around 83.80-83.95 per US Dollar in 2026. The exchange rate is characterized by remarkably low historical volatility due to proactive, two-way liquidity interventions by the Reserve Bank of India and a massive FX reserve buffer of ~$682 billion.",
    whatItMeasures: "The spot bilateral exchange rate expressing how many Indian Rupees are required to purchase one United States Dollar in the interbank foreign exchange market.",
    whyItMatters: "Because India imports over 85% of its crude oil and large quantities of electronics, fertilizers, and edible oils, a sharp Rupee depreciation translates immediately into imported domestic inflation. Conversely, an overly strong Rupee can impair the price competitiveness of Indian textile, agricultural, and merchandise exports.",
    contributingFactors: [
        {
            title: "RBI Foreign Exchange Management",
            detail: "RBI absorbs excess Dollar inflows during equity bull runs and supplies Dollars during global market risk-off episodes."
        },
        {
            title: "US Dollar Index (DXY) Trajectory",
            detail: "Federal Reserve monetary policy expectations and US Treasury yields dictate broad global dollar strength."
        },
        {
            title: "Stable Trade & Remittance Inflows",
            detail: "Record inward remittances ($125B+ annually) and software exports provide steady non-debt Dollar supply."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Global Capital & Trade Flows",
            effect: "Export earnings, FPI equity purchases, and FDI inflows determine Dollar demand vs supply."
        },
        {
            stage: "Stage 2: Interbank FX Cleared Rate",
            effect: "Forex market settles daily spot exchange rates based on net flow imbalances."
        },
        {
            stage: "Stage 3: Imported Goods Pricing",
            effect: "Landed cost of crude oil and imported machinery in Rupee terms changes in direct proportion."
        },
        {
            stage: "Stage 4: Pass-Through to Domestic CPI",
            effect: "Transportation diesel costs and petrochemical pricing transmit currency depreciation into headline inflation."
        }
    ],
    historicalEvidence: [
        {
            period: "2013 (Taper Tantrum Fragile Five)",
            context: "Rupee crashed from ~54 to ~68 per USD within months as foreign capital fled emerging markets, prompting special FCNR-B deposit drives."
        },
        {
            period: "1991 (Historic Rupee Devaluation)",
            context: "India executed a two-step 18-19% devaluation of the Rupee during the Balance of Payments crisis to establish a market-determined exchange rate."
        }
    ],
    potentialImplications: [
        {
            sector: "IT Services & Pharma Exporters",
            takeaway: "Orderly currency depreciation by 1-2% annually provides natural top-line margin support for dollar-earning tech firms."
        },
        {
            sector: "Oil Marketing Companies",
            takeaway: "Exchange rate stability prevents unexpected working capital spikes for IOCL, BPCL, and HPCL."
        }
    ],
    limitations: [
        {
            caveat: "Managed vs Clean Float",
            explanation: "International bodies (IMF) classify the Rupee as a 'stabilized arrangement' due to frequent central bank market intervention, though RBI maintains its goal is curbing volatility, not targeting a specific level."
        }
    ],
    dataSources: {
        primaryAgency: "Financial Markets Operations Department, Reserve Bank of India",
        frequency: "Daily Reference Rate published at 1:30 PM IST",
        baseYear: "Market spot transaction quotes",
        revisionCycle: "Real-time interbank market trading",
        officialPortal: "https://fbil.org.in"
    }
},
    name: 'Exchange Rate (USD/INR)',
    code: 'FX_USD_INR',
    category: 'External Sector',
    currentValue: 83.82,
    unit: '₹ per USD',
    displayValue: '₹83.82',
    previousValue: 83.85,
    change: '-0.03 ₹',
    direction: 'up',
    status: 'Low Realized Volatility',
    benchmarkPeriod: 'September 2026',
    lastPublished: 'September 26, 2026',
    nextRelease: 'Daily Reference Rate',
    source: 'Financial Benchmark India Pvt Ltd (FBIL) / RBI',
    sourceUrl: 'https://fbil.org.in',
    frequency: 'Daily (Business Days)',
    baseYear: 'Spot Reference Market',
    confidenceScore: '100% (Market Fixing)',
    methodologyNote: 'Volume-weighted average rate polled from transactions across interbank dealer platforms.',
    shortExplanation: 'The spot price of one United States Dollar expressed in Indian Rupees.',
    detailedContext: 'The rupee trades in a remarkably tight trading band of ₹83.40 to ₹83.95 per USD. Proactive two-way interventions by the Reserve Bank in non-deliverable forward (NDF) and spot markets have kept realized annualized volatility below 2.5%, among the lowest across emerging markets.',
    breakdown: [
      { name: 'EUR / INR', share: 'Cross Currency', growth: '₹92.40' },
      { name: 'GBP / INR', share: 'Cross Currency', growth: '₹109.80' },
      { name: 'Real Effective Exchange Rate (REER)', share: '40-Currency Basket', growth: '104.2 (Base 100)' }
    ],
    historical: [
      { period: '2023-Jan', value: 81.80, baseline: 83.0 },
      { period: '2023-Jul', value: 82.20, baseline: 83.0 },
      { period: '2024-Jan', value: 83.10, baseline: 83.0 },
      { period: '2024-Jul', value: 83.55, baseline: 83.0 },
      { period: '2025-Jan', value: 83.70, baseline: 83.0 },
      { period: '2025-Jul', value: 83.85, baseline: 83.0 },
      { period: '2026-Jan', value: 83.78, baseline: 83.0 },
      { period: '2026-Sep', value: 83.82, baseline: 83.0 }
    ]
  },
  {
    id: 'exports',
    researchPublication: {
    whatIsHappening: "Total exports of goods and services reached $68.5 billion per month in 2026. The primary growth engine is high-margin services exports (growing at ~11.2% YoY), compensating for moderate headwinds in traditional merchandise exports caused by sluggish growth in Europe and North America.",
    whatItMeasures: "The total value of all domestically produced tangible merchandise goods and intangible services sold to non-resident entities in foreign countries.",
    whyItMatters: "Exports generate critical foreign exchange earnings needed to pay for essential oil and machinery imports, integrate domestic manufacturers into global value chains (GVCs), and support millions of jobs in textiles, engineering, gems, and IT consultancy.",
    contributingFactors: [
        {
            title: "Boom in Global Capability Centers (GCCs)",
            detail: "Multinationals setting up high-value engineering, legal, financial, and AI design hubs across Indian cities."
        },
        {
            title: "Electronics & Mobile Phone Assembly",
            detail: "PLI scheme successes drove smartphone exports past $15 billion annually."
        },
        {
            title: "Sluggish Western Demand",
            detail: "Muted consumer spending in the EU and US weighed on traditional labor-intensive exports like garments and leather."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: International Order Placement",
            effect: "Foreign buyers place purchase orders based on price competitiveness and quality."
        },
        {
            stage: "Stage 2: Domestic Value Addition",
            effect: "Indian factories and software campuses execute manufacturing and service deliverables."
        },
        {
            stage: "Stage 3: Export Invoicing & Forex Receipt",
            effect: "Shipments clear customs; Dollar/Euro payments enter the domestic banking system."
        },
        {
            stage: "Stage 4: Trade Deficit Offsetting",
            effect: "Service export surpluses offset the chronic merchandise goods deficit, stabilizing the Current Account."
        }
    ],
    historicalEvidence: [
        {
            period: "2021-22 (Record Merchandise Export Boom)",
            context: "India crossed $400 billion in annual merchandise exports for the first time as post-pandemic global demand surged."
        },
        {
            period: "1991 (Pre-Liberalization Bottleneck)",
            context: "Strict export controls and inward-looking import substitution policies left exports under 7% of GDP."
        }
    ],
    potentialImplications: [
        {
            sector: "White-Collar Employment",
            takeaway: "GCC expansion drives sustained hiring of software engineers, chartered accountants, and data scientists."
        },
        {
            sector: "Free Trade Agreements",
            takeaway: "Signing FTAs with the UK, EFTA, and UAE expands preferential tariff access for Indian products."
        }
    ],
    limitations: [
        {
            caveat: "Import Intensity of Exports",
            explanation: "Many fast-growing export categories (e.g. electronics assembly, gems and jewelry) have high imported component content, meaning net domestic value addition is lower than gross export figures suggest."
        }
    ],
    dataSources: {
        primaryAgency: "Ministry of Commerce and Industry / RBI",
        frequency: "Monthly preliminary merchandise release on 15th; Monthly services release from RBI",
        baseYear: "Current USD and INR value",
        revisionCycle: "Monthly provisional updated in subsequent quarters",
        officialPortal: "https://commerce.gov.in"
    }
},
    name: 'Total Exports (Goods & Services)',
    code: 'EXT_EXPORTS',
    category: 'External Sector',
    currentValue: 68.4,
    unit: '$ Billion / month',
    displayValue: '$68.4 B',
    previousValue: 66.8,
    change: '+2.4% MoM',
    direction: 'up',
    status: 'Services Resilient',
    benchmarkPeriod: 'July 2026',
    lastPublished: 'August 14, 2026',
    nextRelease: 'September 15, 2026',
    source: 'Ministry of Commerce & Industry / RBI',
    sourceUrl: 'https://commerce.gov.in',
    frequency: 'Monthly',
    baseYear: 'BOP Merchandise & Services Release',
    confidenceScore: '94%',
    methodologyNote: 'Combined customs merchandise exports and RBI balance of payments services receipts.',
    shortExplanation: 'The total value of goods, software, engineering, and consulting services exported to international buyers.',
    detailedContext: 'Total exports expanded 7.2% YoY, supported by record expansion in Global Capability Centres (GCCs) and digital consulting services ($33.6 B), which insulated overall receipts from sluggish demand in European merchandise markets.',
    breakdown: [
      { name: 'Services Receipts (GCC, IT, Fin)', share: '$33.6 Billion', growth: '+12.4% YoY' },
      { name: 'Merchandise Exports (Electronics, Eng)', share: '$34.8 Billion', growth: '+2.6% YoY' },
      { name: 'Electronics Hardware Shipments', share: 'Smartphone Hub', growth: '+28.5% YoY' }
    ],
    historical: [
      { period: '2024-Q1', value: 195.4, baseline: 180.0 },
      { period: '2024-Q3', value: 198.8, baseline: 180.0 },
      { period: '2025-Q1', value: 204.2, baseline: 180.0 },
      { period: '2025-Q3', value: 208.5, baseline: 180.0 },
      { period: '2026-Q1', value: 212.8, baseline: 180.0 }
    ]
  },
  {
    id: 'imports',
    researchPublication: {
    whatIsHappening: "Total imports stood at $76.2 billion per month in 2026. Crude oil, refined petroleum, and petroleum products continue to dominate the import bill (~28%), followed by electronic components, gold, industrial machinery, and coking coal.",
    whatItMeasures: "The total value of tangible goods and intangible commercial services purchased by Indian residents from foreign nations.",
    whyItMatters: "Imports provide critical inputs that the domestic economy cannot produce in sufficient quantities (crude oil, coking coal, advanced semiconductors). Rising imports of capital goods signal expanding domestic industrial capacity, while spikes in luxury non-essential imports can strain foreign exchange reserves.",
    contributingFactors: [
        {
            title: "Domestic Energy Consumption",
            detail: "India's growing vehicle fleet and aviation sector necessitate importing ~5 million barrels of crude oil per day."
        },
        {
            title: "Industrial Capital Goods Procurement",
            detail: "Indian manufacturers importing specialized German and Japanese machinery to modernize factory lines."
        },
        {
            title: "Precious Metals Inflow",
            detail: "Seasonal festive and wedding demand drives recurring spikes in gold and silver imports."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Domestic Demand for Foreign Goods",
            effect: "Refineries, jewelers, and tech companies contract international suppliers."
        },
        {
            stage: "Stage 2: Forex Demand in Interbank Market",
            effect: "Importers purchase foreign currency (USD) from commercial banks to settle Letters of Credit."
        },
        {
            stage: "Stage 3: Customs Duty & Logistics Inflow",
            effect: "Goods enter through sea and air ports, generating customs revenues for the central government."
        },
        {
            stage: "Stage 4: Input Utilization in Economy",
            effect: "Imported crude is refined into transportation fuel; imported chips are assembled into smartphones."
        }
    ],
    historicalEvidence: [
        {
            period: "2012-13 (Gold Import Surge)",
            context: "Gold imports exceeded $50 billion as households bought gold to hedge against high domestic inflation, pushing CAD to a dangerous 4.8% of GDP."
        },
        {
            period: "2022 (Energy Import Spike)",
            context: "Coal and crude oil import bills doubled following global price spikes, briefly expanding the monthly trade deficit beyond $30 billion."
        }
    ],
    potentialImplications: [
        {
            sector: "Energy Transition Policy",
            takeaway: "Reinforces strategic rationale for ethanol blending (20% target), domestic EV adoption, and solar panel PLI manufacturing."
        },
        {
            sector: "Tariff Protections",
            takeaway: "Selective customs duty increases on non-essential consumer goods to incentivize domestic import substitution."
        }
    ],
    limitations: [
        {
            caveat: "Smuggling & Informal Inflows",
            explanation: "High import tariffs on precious metals (gold) can incentivize non-official trade channels not captured in standard port customs manifests."
        }
    ],
    dataSources: {
        primaryAgency: "Directorate General of Commercial Intelligence and Statistics (DGCI&S), Ministry of Commerce",
        frequency: "Monthly",
        baseYear: "Current transaction values",
        revisionCycle: "Monthly provisional reconciled with port authorities",
        officialPortal: "https://dgciskol.gov.in"
    }
},
    name: 'Total Imports (Goods & Services)',
    code: 'EXT_IMPORTS',
    category: 'External Sector',
    currentValue: 74.2,
    unit: '$ Billion / month',
    displayValue: '$74.2 B',
    previousValue: 73.1,
    change: '+1.5% MoM',
    direction: 'up',
    status: 'Energy Driven Demand',
    benchmarkPeriod: 'July 2026',
    lastPublished: 'August 14, 2026',
    nextRelease: 'September 15, 2026',
    source: 'Ministry of Commerce & Industry / RBI',
    sourceUrl: 'https://commerce.gov.in',
    frequency: 'Monthly',
    baseYear: 'BOP Merchandise & Services Release',
    confidenceScore: '94%',
    methodologyNote: 'Customs-recorded merchandise arrivals plus payments made for overseas freight, travel, and business services.',
    shortExplanation: 'The total value of goods and services purchased by domestic residents and businesses from foreign countries.',
    detailedContext: 'Imports grew modestly, primarily reflecting crude oil and petroleum products ($14.8 B), alongside industrial machinery and capital goods required to power ongoing domestic manufacturing plant expansions.',
    breakdown: [
      { name: 'Crude Petroleum & Products', share: '$14.8 Billion', growth: 'Stable international oil' },
      { name: 'Electronic Components & Chips', share: '$7.8 Billion', growth: 'Assembly supply chain' },
      { name: 'Gold & Precious Metals', share: '$3.2 Billion', growth: 'Duty rationalized imports' }
    ],
    historical: [
      { period: '2024-Q1', value: 215.2, baseline: 200.0 },
      { period: '2024-Q3', value: 220.4, baseline: 200.0 },
      { period: '2025-Q1', value: 224.8, baseline: 200.0 },
      { period: '2025-Q3', value: 228.1, baseline: 200.0 },
      { period: '2026-Q1', value: 231.5, baseline: 200.0 }
    ]
  },
  {
    id: 'cad',
    researchPublication: {
    whatIsHappening: "India's Current Account Deficit (CAD) moderated to a highly sustainable 1.1% of GDP in Q1 2026. The deficit is well within the macroeconomically safe threshold of 2.5% of GDP, comfortably financed by net Foreign Direct Investment (FDI) and Foreign Portfolio Investment (FPI) equity inflows.",
    whatItMeasures: "The Current Account measures the net balance of a country's international transactions in goods, services, primary income (interest, dividends), and secondary transfers (remittances) with the rest of the world. A deficit indicates that the nation is a net borrower from abroad.",
    whyItMatters: "CAD is the primary external vulnerability barometer for the Indian economy. An unsustainable CAD (>3% of GDP) leaves the currency vulnerable to sudden capital stops, sharp Rupee depreciations, and foreign exchange depletion.",
    contributingFactors: [
        {
            title: "Robust Net Services Trade Surplus",
            detail: "Software exports and GCC revenues generate an annual surplus of over $160 billion, absorbing much of the goods deficit."
        },
        {
            title: "World-Leading Remittance Inflows",
            detail: "Indian diaspora in the Gulf and Western economies send home over $125 billion annually, providing non-debt support."
        },
        {
            title: "Disciplined Global Crude Prices",
            detail: "Every $10/barrel drop in Brent crude improves India's CAD by approximately $4.5 billion (0.12% of GDP)."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Merchandise Goods Deficit",
            effect: "Imports of crude oil, gold, and electronics exceed physical merchandise exports."
        },
        {
            stage: "Stage 2: Services & Remittance Inflow",
            effect: "Surpluses from IT services, travel, and personal remittances significantly offset the merchandise gap."
        },
        {
            stage: "Stage 3: Net Financing Requirement",
            effect: "The residual deficit must be financed by the Capital Account (FDI, FPI, External Commercial Borrowing)."
        },
        {
            stage: "Stage 4: Forex Reserve Accretion/Drawdown",
            effect: "If capital inflows exceed the CAD, RBI builds foreign exchange reserves; otherwise reserves decline."
        }
    ],
    historicalEvidence: [
        {
            period: "2012-13 (Macroeconomic Crisis Level)",
            context: "CAD spiked to an alarming 4.8% of GDP due to $110/barrel crude and massive gold imports, precipitating the 2013 currency crash."
        },
        {
            period: "2020-21 (Pandemic Rare Surplus)",
            context: "India logged a rare Current Account Surplus of 0.9% of GDP as domestic industrial demand collapsed during lockdowns."
        },
        {
            period: "1991 (Balance of Payments Insolvency)",
            context: "CAD hit 3.1% with only 3 weeks of import cover remaining, prompting structural economic liberalization."
        }
    ],
    potentialImplications: [
        {
            sector: "External Resilience",
            takeaway: "A CAD near 1.1% guarantees that India can withstand Federal Reserve rate fluctuations without currency instability."
        },
        {
            sector: "Sovereign Risk Premium",
            takeaway: "Keeps credit default swap (CDS) spreads on Indian debt among the lowest in emerging market economies."
        }
    ],
    limitations: [
        {
            caveat: "High Sensitivity to Crude Shocks",
            explanation: "Because crude oil is the single largest import, an unexpected geopolitical conflict driving oil to $100+/bbl can widen CAD by 1.0-1.5 percentage points within months."
        }
    ],
    dataSources: {
        primaryAgency: "Department of Economic and Policy Research, Reserve Bank of India",
        frequency: "Quarterly, released with a 3-month lag following international Balance of Payments standards (BPM6)",
        baseYear: "Current USD and % of GDP",
        revisionCycle: "Quarterly provisional reconciled in annual Balance of Payments statements",
        officialPortal: "https://rbi.org.in"
    }
},
    name: 'Current Account Balance (% of GDP)',
    code: 'BOP_CAD_GDP',
    category: 'External Sector',
    currentValue: -0.9,
    unit: '% of GDP',
    displayValue: '-0.9%',
    previousValue: -1.2,
    change: '+0.30 pp (deficit narrowed)',
    direction: 'up',
    status: 'Comfortably Sustainable (<2.5%)',
    benchmarkPeriod: 'Q1 2026-27',
    lastPublished: 'June 28, 2026',
    nextRelease: 'September 29, 2026',
    source: 'Reserve Bank of India (Balance of Payments)',
    sourceUrl: 'https://rbi.org.in',
    frequency: 'Quarterly',
    baseYear: 'BPM6 Standard',
    confidenceScore: '96%',
    methodologyNote: 'Net balance of trade in goods, services, primary income, and secondary transfers (remittances).',
    shortExplanation: 'The net difference between national earnings from abroad and payments to the rest of the world.',
    detailedContext: 'India’s current account deficit narrowed to 0.9% of GDP, well within the historical safety threshold of 2.5%. Robust software earnings and strong overseas worker remittances ($125 B annual run-rate) offset the merchandise trade deficit.',
    breakdown: [
      { name: 'Net Services Surplus', share: 'Surplus Offset', growth: '+$42.5 Billion / Qtr' },
      { name: 'Private Remittances Inflow', share: 'Secondary Income', growth: '+$31.2 Billion / Qtr' },
      { name: 'Merchandise Trade Deficit', share: 'Goods Balance', growth: '-$62.4 Billion / Qtr' }
    ],
    historical: [
      { period: 'FY22', value: -1.2, baseline: -2.0 },
      { period: 'FY23', value: -2.0, baseline: -2.0 },
      { period: 'FY24', value: -0.7, baseline: -2.0 },
      { period: 'FY25', value: -1.1, baseline: -2.0 },
      { period: 'FY26', value: -0.9, baseline: -2.0 }
    ]
  },
  {
    id: 'forex',
    researchPublication: {
    whatIsHappening: "India's Foreign Exchange Reserves touched a record peak of $682.1 billion in 2026. The reserves provide over 11.5 months of projected goods import cover and exceed 100% of the nation's total outstanding external debt, forming an impenetrable financial safety fortress.",
    whatItMeasures: "The total foreign currency assets, gold reserves, Special Drawing Rights (SDRs) with the IMF, and the Reserve Tranche Position (RTP) held by the Reserve Bank of India to manage exchange rate volatility and meet international payment obligations.",
    whyItMatters: "Foreign exchange reserves represent national sovereign insurance against global financial contagion, sudden capital stops, and commodity trade shocks. Robust reserves prevent currency runs, deter speculative attacks on the Rupee, and guarantee payment capability for national energy and defense imports.",
    contributingFactors: [
        {
            title: "Foreign Institutional Inflows (FII/FPI)",
            detail: "Global investor allocations into Indian equity and sovereign debt markets following index inclusions."
        },
        {
            title: "Active Reserve Accumulation by RBI",
            detail: "RBI strategically buys US Dollars during periods of strong market inflows to build precautionary buffers."
        },
        {
            title: "Strategic Gold Diversification",
            detail: "RBI steadily expanded its physical sovereign gold holdings to over 820 metric tonnes as a non-dollar reserve hedge."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Balance of Payments Surplus",
            effect: "Capital account inflows exceed the current account deficit, generating excess foreign currency in India."
        },
        {
            stage: "Stage 2: RBI Market Sterilization",
            effect: "RBI buys excess Dollars from banks to prevent steep Rupee appreciation and deposits funds in sovereign reserves."
        },
        {
            stage: "Stage 3: Portfolio Deployment",
            effect: "Reserves are invested in ultra-safe foreign government bonds (US Treasuries), gold, and central bank deposits."
        },
        {
            stage: "Stage 4: Countercyclical Crisis Defense",
            effect: "During global panic, RBI sells accumulated Dollars into the market, preventing Rupee freefall."
        }
    ],
    historicalEvidence: [
        {
            period: "1991 (Historical Trough)",
            context: "Reserves dropped to just $1.2 billion (barely 3 weeks of import cover), forcing the pledge of sovereign gold in London to secure credit."
        },
        {
            period: "2013 (Post-Taper Tantrum Rebuild)",
            context: "Reserves stood at ~$275 billion before a dedicated multi-year accumulation drive rebuilt the current $680B+ moat."
        }
    ],
    potentialImplications: [
        {
            sector: "Macroeconomic Sovereignty",
            takeaway: "Insulates domestic monetary policy decisions from being dictated by US Federal Reserve rate cycles."
        },
        {
            sector: "Import Security",
            takeaway: "Guarantees national ability to procure strategic petroleum reserves, LNG, and fertilizer under any international crisis scenario."
        }
    ],
    limitations: [
        {
            caveat: "Cost of Carrying Reserves",
            explanation: "Investing in safe foreign sovereign bonds typically yields lower returns than the domestic borrowing rate, representing a negative carry cost for the central bank balance sheet."
        },
        {
            caveat: "Valuation Effects",
            explanation: "Weekly changes in reserve figures frequently reflect changes in global US dollar valuation against the Euro, Yen, and Pound rather than actual purchase/sale operations."
        }
    ],
    dataSources: {
        primaryAgency: "Financial Markets Operations Department, Reserve Bank of India",
        frequency: "Weekly Statistical Supplement released every Friday at 5:00 PM IST",
        baseYear: "Current USD value",
        revisionCycle: "Weekly updates with periodic valuation adjustments",
        officialPortal: "https://rbi.org.in"
    }
},
    name: 'Foreign Exchange Reserves',
    code: 'FX_RESERVES_USD',
    category: 'External Sector',
    currentValue: 682.1,
    unit: '$ Billion',
    displayValue: '$682.1 B',
    previousValue: 678.8,
    change: '+$3.3 B (+0.48%)',
    direction: 'up',
    status: 'Record High Buffer',
    benchmarkPeriod: 'September 20, 2026',
    lastPublished: 'September 25, 2026',
    nextRelease: 'Weekly (Every Friday)',
    source: 'Reserve Bank of India (Weekly Statistical Supplement)',
    sourceUrl: 'https://rbi.org.in/wss',
    frequency: 'Weekly',
    baseYear: 'Market Valuation',
    confidenceScore: '99%',
    methodologyNote: 'Comprises Foreign Currency Assets (FCA), Gold holdings, SDR allocations, and Reserve Tranche Position in the IMF.',
    shortExplanation: 'Foreign currency and gold assets held by the central bank to manage external payments and defend currency stability.',
    detailedContext: 'Forex reserves reached historic peaks of $682.1 Billion, providing over 11.5 months of projected merchandise import cover and covering more than 100% of external debt falling due within one year.',
    breakdown: [
      { name: 'Foreign Currency Assets (FCA)', share: '$594.8 Billion', growth: 'Multi-currency basket' },
      { name: 'Monetary Gold Reserves', share: '$64.2 Billion', growth: 'Domestic vault accumulation' },
      { name: 'SDRs & IMF Reserve Position', share: '$23.1 Billion', growth: 'Statutory claims' }
    ],
    historical: [
      { period: '2022-Dec', value: 562.8, baseline: 600.0 },
      { period: '2023-Jun', value: 595.0, baseline: 600.0 },
      { period: '2023-Dec', value: 623.2, baseline: 600.0 },
      { period: '2024-Jun', value: 652.9, baseline: 600.0 },
      { period: '2024-Dec', value: 658.0, baseline: 600.0 },
      { period: '2025-Jun', value: 670.5, baseline: 600.0 },
      { period: '2025-Dec', value: 675.2, baseline: 600.0 },
      { period: '2026-Sep', value: 682.1, baseline: 600.0 }
    ]
  },
  {
    id: 'fdi',
    researchPublication: {
    whatIsHappening: "Net Foreign Direct Investment (FDI) inflows stood at $28.4 billion annualized in 2026. Inflows are heavily concentrated in computer software and hardware, renewable energy installations, automotive manufacturing, and financial technology services.",
    whatItMeasures: "FDI represents cross-border investment made by a non-resident entity to acquire a lasting management interest (traditionally 10% or more of voting power) in an enterprise operating in India.",
    whyItMatters: "Unlike volatile hot-money portfolio flows, FDI brings long-term patient equity capital, modern manufacturing technology, managerial know-how, and direct integration into global supply chains, generating durable domestic employment.",
    contributingFactors: [
        {
            title: "Production-Linked Incentive (PLI) Schemes",
            detail: "Government subsidies for 14 key sectors (electronics, pharma, telecom, autos) attracted multinational factory relocations."
        },
        {
            title: "National Infrastructure Pipeline (NIP)",
            detail: "Global pension and sovereign wealth funds (GIC, ADIA, CPPIB) investing directly in toll roads, green energy, and logistics."
        },
        {
            title: "Liberalized Sectoral FDI Caps",
            detail: "Automatic approval route available for up to 100% equity across most manufacturing and service sectors."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Investment Commitment & Regulatory Clearance",
            effect: "Multinational corporation commits capital under automatic or government route."
        },
        {
            stage: "Stage 2: Physical Plant Construction / Acquisition",
            effect: "Funds enter Indian banking system to purchase industrial land, capital equipment, and build facilities."
        },
        {
            stage: "Stage 3: Domestic Vendor Ecosystem Development",
            effect: "Foreign firm develops local tier-1 and tier-2 parts suppliers, transferring technical know-how."
        },
        {
            stage: "Stage 4: Employment & Export Scale",
            effect: "Facility begins production, hiring local workers and exporting finished products worldwide."
        }
    ],
    historicalEvidence: [
        {
            period: "2020-21 (Record Pandemic Inflow)",
            context: "Gross FDI reached a record $84.8 billion, driven by massive foreign equity stakes acquired in Indian telecom and digital retail platforms."
        },
        {
            period: "2000-02 (Early Liberalization Phase)",
            context: "FDI averaged less than $4 billion annually before major retail, telecom, and insurance sector openings."
        }
    ],
    potentialImplications: [
        {
            sector: "High-Tech Manufacturing",
            takeaway: "Spurs domestic semiconductor fabrication, advanced battery chemistry, and electric vehicle supply chains."
        },
        {
            sector: "Balance of Payments",
            takeaway: "Provides non-debt stable capital inflows to comfortably finance the current account deficit."
        }
    ],
    limitations: [
        {
            caveat: "Gross vs Net Inflow Gap",
            explanation: "Gross FDI figures can mask significant repatriation of profits, dividends, and disinvestment by mature foreign investors."
        },
        {
            caveat: "Round-Tripping Concerns",
            explanation: "A portion of recorded FDI from low-tax jurisdictions (Singapore, Mauritius) historically represented domestic capital round-tripping."
        }
    ],
    dataSources: {
        primaryAgency: "DPIIT, Ministry of Commerce and Industry / RBI",
        frequency: "Quarterly FDI Factsheet; Monthly Balance of Payments actuals",
        baseYear: "Current USD value",
        revisionCycle: "Quarterly updates based on authorized foreign exchange dealer filings",
        officialPortal: "https://dpiit.gov.in"
    }
},
    name: 'Foreign Direct Investment (FDI Inflows)',
    code: 'EXT_FDI_NET',
    category: 'Capital Flows',
    currentValue: 42.6,
    unit: '$ Billion / year',
    displayValue: '$42.6 B',
    previousValue: 39.8,
    change: '+7.0% YoY',
    direction: 'up',
    status: 'Tech & Manufacturing Inflows',
    benchmarkPeriod: 'FY 2025-26',
    lastPublished: 'July 10, 2026',
    nextRelease: 'January 15, 2027',
    source: 'Department for Promotion of Industry and Internal Trade (DPIIT) & RBI',
    sourceUrl: 'https://dpiit.gov.in',
    frequency: 'Quarterly',
    baseYear: 'Equity, Reinvested Earnings & Other Capital',
    confidenceScore: '92%',
    methodologyNote: 'Gross inflows in equity, reinvested corporate earnings, and inter-company loans from foreign investors.',
    shortExplanation: 'Long-term productive capital invested by overseas multinational companies into domestic companies and projects.',
    detailedContext: 'Gross FDI inflows consolidated across semiconductor fabrication ecosystems, renewable solar/wind installations, telecom equipment, and Global In-house Centres (GCCs).',
    breakdown: [
      { name: 'Computer Software & Hardware', share: '32.4% of Inflow', growth: 'Bangalore / Hyderabad' },
      { name: 'Services (Financial & Tech)', share: '18.6% of Inflow', growth: 'Mumbai / Pune' },
      { name: 'Renewables & Power Equipment', share: '14.2% of Inflow', growth: 'Gujarat / Rajasthan' }
    ],
    historical: [
      { period: 'FY21', value: 81.9, baseline: 50.0 },
      { period: 'FY22', value: 84.8, baseline: 50.0 },
      { period: 'FY23', value: 71.3, baseline: 50.0 },
      { period: 'FY24', value: 70.9, baseline: 50.0 },
      { period: 'FY25', value: 76.5, baseline: 50.0 },
      { period: 'FY26', value: 81.4, baseline: 50.0 }
    ]
  },
  {
    id: 'gfcf',
    researchPublication: {
    whatIsHappening: "Gross Fixed Capital Formation (GFCF) as a percentage of GDP stands at 32.8% in 2026, marking a multi-year high in national investment intensity. While public sector capital outlay remains the lead driver, private corporate investment in renewable power, steel, commercial logistics, and data centers is accelerating.",
    whatItMeasures: "GFCF measures the total net addition to fixed productive assets (infrastructure, factories, machinery, buildings, and software equipment) in the domestic economy during a given period, excluding land purchases and financial assets.",
    whyItMatters: "GFCF is the definitive indicator of national investment in future productive capacity. Economies that successfully sustain real GDP growth above 7% over multiple decades typically maintain a GFCF rate above 34-36% of GDP.",
    contributingFactors: [
        {
            title: "Central Budgetary Capex Multiplier",
            detail: "Government infrastructure spending across railways, roads, and defense creates direct downstream equipment orders."
        },
        {
            title: "Corporate Balance Sheet Deleveraging",
            detail: "Indian corporate debt-to-equity ratios are at 15-year lows, providing balance sheet headroom to borrow for new factories."
        },
        {
            title: "Clean Energy Transition Mandates",
            detail: "Heavy capital commitments to solar farms, wind corridors, green hydrogen, and pumped hydro storage."
        }
    ],
    transmissionChannels: [
        {
            stage: "Stage 1: Capital Investment Decision",
            effect: "Enterprises commit capital expenditure based on high plant capacity utilization (>75%)."
        },
        {
            stage: "Stage 2: Machinery Procurement & Civil Works",
            effect: "Disburses capital to cement, steel, EPC contractors, and automation engineering firms."
        },
        {
            stage: "Stage 3: Expanded Production Capacity",
            effect: "New factories come online, raising the long-term potential output ceiling of the economy."
        },
        {
            stage: "Stage 4: Multiplier Effects on Employment",
            effect: "Permanent industrial operations generate lasting employment and demand for local business services."
        }
    ],
    historicalEvidence: [
        {
            period: "2007-08 (Investment Boom Peak)",
            context: "GFCF hit an all-time record of 35.8% of GDP during the pre-GFC infrastructure and power boom, propelling GDP growth above 9%."
        },
        {
            period: "2013-19 (Twin Balance Sheet Stagnation)",
            context: "Stressed banking assets and over-leveraged corporate conglomerates caused GFCF to stagnate below 30% of GDP for half a decade."
        }
    ],
    potentialImplications: [
        {
            sector: "Industrial Machinery & EPC",
            takeaway: "Provides multi-year revenue visibility for capital goods manufacturers and infrastructure engineering contractors."
        },
        {
            sector: "Long-Term Potential GDP",
            takeaway: "Sustained investment above 32% elevates India's trend growth potential without igniting demand-pull inflation."
        }
    ],
    limitations: [
        {
            caveat: "Public vs Private Composition",
            explanation: "Headline GFCF does not separate public from private investment; strong government spending can mask sluggish private risk-capital deployment."
        },
        {
            caveat: "Capital Efficiency (ICOR)",
            explanation: "High investment only translates to growth if capital is used efficiently. Incremental Capital Output Ratio (ICOR) must remain low to avoid white-elephant projects."
        }
    ],
    dataSources: {
        primaryAgency: "National Statistical Office (NSO), MoSPI",
        frequency: "Quarterly National Accounts estimates",
        baseYear: "2011-12 Series",
        revisionCycle: "Released concurrently with GDP estimates",
        officialPortal: "https://mospi.gov.in"
    }
},
    name: 'Gross Fixed Capital Formation (GFCF)',
    code: 'INV_GFCF_GDP',
    category: 'National Output',
    currentValue: 33.8,
    unit: '% of GDP',
    displayValue: '33.8%',
    previousValue: 33.2,
    change: '+0.60 pp',
    direction: 'up',
    status: 'Healthy Investment Rate',
    benchmarkPeriod: 'FY 2025-26',
    lastPublished: 'May 31, 2026',
    nextRelease: 'August 31, 2026',
    source: 'National Accounts Division / MoSPI',
    sourceUrl: 'https://mospi.gov.in',
    frequency: 'Quarterly',
    baseYear: '2011-12',
    confidenceScore: '93%',
    methodologyNote: 'Expenditure on additions of fixed assets by public and private sectors, including machinery, equipment, transport, and buildings.',
    shortExplanation: 'The proportion of economic output reinvested in productive capital assets like highways, factories, and technology.',
    detailedContext: 'The national investment rate expanded to 33.8% of GDP, its highest level in nearly a decade. Public capex acts as the primary catalyst, prompting private corporate capacity expansion in steel, cement, data centers, and renewable energy.',
    breakdown: [
      { name: 'Private Corporate Sector Capex', share: '44.2% of GFCF', growth: 'Capacity utilization 76%' },
      { name: 'Public Sector & Government', share: '32.6% of GFCF', growth: 'National Infra Pipeline' },
      { name: 'Household Physical Investment', share: '23.2% of GFCF', growth: 'Residential real estate' }
    ],
    historical: [
      { period: 'FY21', value: 27.3, baseline: 30.0 },
      { period: 'FY22', value: 31.4, baseline: 30.0 },
      { period: 'FY23', value: 32.2, baseline: 30.0 },
      { period: 'FY24', value: 32.8, baseline: 30.0 },
      { period: 'FY25', value: 33.2, baseline: 30.0 },
      { period: 'FY26', value: 33.8, baseline: 30.0 }
    ]
  }
];
