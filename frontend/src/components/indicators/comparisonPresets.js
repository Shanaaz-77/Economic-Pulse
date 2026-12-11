/**
 * Shared formatting helpers and official verified comparison presets
 * for the redesigned two-indicator comparison workspace.
 */

export function formatSeriesValue(val, unitCode, unitSymbol = '') {
  if (val === null || val === undefined || Number.isNaN(Number(val))) {
    return 'Missing (NULL)';
  }
  const num = Number(val);
  if (unitCode === 'USD_BN_CURR' || unitCode === 'USD_BN_CONST_2015' || unitCode === 'USD_BN_FLOW_CURR') {
    if (Math.abs(num) >= 1000) return `$${(num / 1000).toFixed(2)}T`;
    return `$${num.toFixed(1)}B`;
  }
  if (unitCode === 'USD_PCAP_CURR' || unitCode === 'USD_PCAP_CONST_2015') {
    return `$${Math.round(num).toLocaleString()}`;
  }
  if (unitCode === 'INR_CRORE') {
    return `₹${Math.round(num).toLocaleString('en-IN')} Cr`;
  }
  if (unitCode === 'INR_PCAP') {
    return `₹${Math.round(num).toLocaleString('en-IN')}`;
  }
  if (unitCode === 'INR_PER_USD') {
    return `₹${num.toFixed(2)}/$`;
  }
  if (unitCode === 'INDEX_2010_100' || unitCode === 'INDEX_2012_100' || unitCode === 'INDEX_2024_100') {
    return num.toFixed(2);
  }
  if (unitCode === 'PCT_YOY' || unitCode === 'PCT') {
    return `${num.toFixed(2)}%`;
  }
  if (unitCode === 'PERSONS') {
    if (num >= 1e9) return `${(num / 1e9).toFixed(3)}B`;
    if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`;
    return num.toLocaleString();
  }
  return unitSymbol ? `${num.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${unitSymbol}` : num.toLocaleString();
}

export const COMPARISON_PRESETS = [
  {
    id: 'cpi-vs-gdp-growth',
    label: 'CPI Inflation vs GDP Growth',
    indicatorA: 'WB_INFLATION_CPI_PCT',
    indicatorB: 'WB_GDP_GROWTH_PCT',
    regionCode: 'IND',
    startYear: '',
    endYear: '',
    statusTag: 'Available Live',
    statusTone: 'live',
    note: null,
  },
  {
    id: 'rates-vs-credit',
    label: 'Lending Rate vs Private Credit (Proxy)',
    indicatorA: 'WB_LENDING_INTEREST_RATE_PCT',
    indicatorB: 'WB_PRIVATE_CREDIT_PCT_GDP',
    regionCode: 'IND',
    startYear: '',
    endYear: '',
    statusTag: 'Live Benchmark Proxy',
    statusTone: 'proxy',
    note: 'Uses verified Bank Lending Rate (%) & Domestic Private Credit (% GDP). Direct RBI Policy Repo Rate & Scheduled Bank Credit Growth await RBI DBIE legal clearance.',
  },
  {
    id: 'fiscal-vs-gdp-growth',
    label: 'Tax Revenue vs GDP Growth (Proxy)',
    indicatorA: 'WB_TAX_REVENUE_PCT_GDP',
    indicatorB: 'WB_GDP_GROWTH_PCT',
    regionCode: 'IND',
    startYear: '',
    endYear: '',
    statusTag: 'Live Benchmark Proxy',
    statusTone: 'proxy',
    note: 'Uses verified Central Tax Revenue (% GDP). Direct monthly Government Expenditure series awaits CGA onboarding clearance.',
  },
  {
    id: 'unemployment-vs-gdp-growth',
    label: 'Unemployment Rate vs GDP Growth',
    indicatorA: 'WB_UNEMPLOYMENT_ILO_PCT',
    indicatorB: 'WB_GDP_GROWTH_PCT',
    regionCode: 'IND',
    startYear: '',
    endYear: '',
    statusTag: 'Available Live',
    statusTone: 'live',
    note: 'Historical ILO Unemployment Rate (1991–2018 Core) paired with Annual Real GDP Growth; newer ILO spikes remain quarantined in DQ review.',
  },
  {
    id: 'food-vs-overall-cpi',
    label: 'CPI Index vs Overall CPI Inflation',
    indicatorA: 'WB_CPI_INDEX_2010',
    indicatorB: 'WB_INFLATION_CPI_PCT',
    regionCode: 'IND',
    startYear: '',
    endYear: '',
    statusTag: 'Food Sub-Index Pending',
    statusTone: 'pending',
    note: 'MoSPI Food & Beverages CPI sub-index awaits e-Sankhyiki API credentials; comparing harmonized CPI Level (2010=100) vs Headline CPI Inflation (% YoY) in the interim.',
  },
  {
    id: 'investment-vs-gdp-growth',
    label: 'Fixed Investment (GFCF) vs GDP Growth',
    indicatorA: 'WB_GFCF_PCT_GDP',
    indicatorB: 'WB_GDP_GROWTH_PCT',
    regionCode: 'IND',
    startYear: '',
    endYear: '',
    statusTag: 'Live Aggregate Proxy',
    statusTone: 'proxy',
    note: 'Uses verified Gross Fixed Capital Formation (% GDP). Institutional split between Public vs Private Investment awaits MoSPI NAS onboarding.',
  },
  {
    id: 'fx-vs-imports',
    label: 'Exchange Rate (INR/US$) vs Imports (% GDP)',
    indicatorA: 'WB_FX_INR_PER_USD',
    indicatorB: 'WB_IMPORTS_PCT_GDP',
    regionCode: 'IND',
    startYear: '',
    endYear: '',
    statusTag: 'Available Live',
    statusTone: 'live',
    note: 'Official annual INR/US$ average exchange rate paired with Imports of Goods & Services (% GDP). Direct domestic Import Price Deflator awaits MoSPI/RBI DBIE clearance.',
  },
  {
    id: 'telangana-pcnsdp-vs-growth',
    label: 'Telangana Per-Capita NSDP vs NSDP Growth',
    indicatorA: 'IN_STATE_PC_NSDP_CURRENT_INR',
    indicatorB: 'IN_STATE_NSDP_GROWTH_PCT',
    regionCode: 'IN-TG',
    startYear: '',
    endYear: '',
    statusTag: 'Live State Series',
    statusTone: 'live',
    note: 'Verified Telangana Economic Survey 2025-26 state series (FY 2016-17 to 2024-25, 2011-12 base; 2020-21 COVID shock quarantined).',
  },
];

export const LEVEL_COMPARISON_PRESETS = [
  {
    id: 'india-vs-telangana-plfs-lfpr',
    label: 'India vs Telangana & States — LFPR (15+ CWS %)',
    indicatorCode: 'IN_STATE_PLFS_LFPR_CWS_PCT',
    regionCodes: ['IND', 'IN-TG', 'IN-AP', 'IN-MH', 'IN-KA', 'IN-TN'],
    freqCode: 'Q',
    note: 'Verified MoSPI PLFS Quarterly Bulletin (Apr–Sep 2025): direct same-methodology comparison across India, Telangana, Andhra Pradesh, Maharashtra, Karnataka, and Tamil Nadu.',
  },
  {
    id: 'india-vs-telangana-plfs-ur',
    label: 'India vs Telangana & States — Unemployment Rate (%)',
    indicatorCode: 'IN_STATE_PLFS_UR_CWS_PCT',
    regionCodes: ['IND', 'IN-TG', 'IN-AP', 'IN-MH', 'IN-KA'],
    freqCode: 'Q',
    note: 'MoSPI PLFS Quarterly Current Weekly Status (Age 15+) unemployment rates comparing India directly with Telangana and peer states.',
  },
  {
    id: 'ap-vs-telangana-pc-nsdp',
    label: 'Andhra Pradesh vs Telangana — Per Capita NSDP (₹)',
    indicatorCode: 'IN_STATE_PC_NSDP_CURRENT_INR',
    regionCodes: ['IN-TG', 'IN-AP'],
    freqCode: 'A',
    note: 'Direct post-bifurcation state comparison (2016-17 to 2024-25, Current Prices, 2011-12 series). Quarantined Telangana 2020-21 remains an explicit NULL gap.',
  },
  {
    id: 'multi-state-nsdp-growth',
    label: 'Multi-State Comparison — NSDP Growth (%)',
    indicatorCode: 'IN_STATE_NSDP_GROWTH_PCT',
    regionCodes: ['IN-TG', 'IN-AP', 'IN-MH', 'IN-KA', 'IN-TN', 'IN-UP'],
    freqCode: 'A',
    note: 'Compares nominal NSDP growth trajectories across 6 major Indian states without interpolating missing or quarantined observations.',
  },
  {
    id: 'india-vs-global-gdp-growth',
    label: 'India vs World, USA & China — GDP Growth (%)',
    indicatorCode: 'WB_GDP_GROWTH_PCT',
    regionCodes: ['IND', 'WLD', 'USA', 'CHN'],
    freqCode: 'A',
    note: 'World Bank WDI constant-2015 harmonized annual real GDP growth comparison across India and global benchmarks.',
  },
  {
    id: 'india-vs-telangana-missing-guard',
    label: 'India vs Telangana — Strict No-Substitution Audit',
    indicatorCode: 'WB_GDP_GROWTH_PCT',
    regionCodes: ['IND', 'IN-TG'],
    freqCode: 'A',
    note: 'Demonstrates non-negotiable data integrity: national Real GDP Growth (IND) is never substituted for missing sub-national state accounts.',
  },
];
