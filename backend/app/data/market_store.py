"""
Financial Markets Canonical Instrument Definitions & Epistemic Provenance Catalog.
Stores qualitative economic metadata, methodology specifications, and licensing boundaries.
Never stores hardcoded spot prices, fake daily changes, or wall-clock synthetic timestamps.
"""

MARKET_DISCLAIMER = (
    "Financial market series integrate verifiable open-attribution institutional feeds "
    "(ECB Daily Reference via Frankfurter, U.S. EIA & OECD via St. Louis FRED). "
    "Exchange-restricted feeds (NSE, BSE, MCX, FTSE) require commercial redistribution licenses "
    "and are explicitly marked SOURCE UNAVAILABLE without synthetic substitution."
)

# Structural instrument metadata only — prices, changes, 52W ranges, and timestamps come solely from live providers or stay None.
MARKET_INSTRUMENTS_CATALOG = {
    "nifty50": {
        "id": "nifty50",
        "name": "NIFTY 50",
        "ticker": "^NSEI",
        "category": "Equities",
        "unit": "Points",
        "source_id": "NSE_INDEX_FEED",
        "data_source": "National Stock Exchange of India (NSE)",
        "rate_type": "Authorized Exchange Benchmark Equity Index (Commercial License Required)",
        "frequency": "Continuous Intraday / EOD Close (IST)",
        "license_status": "COMMERCIAL_LICENSE_REQUIRED",
        "access_requirement": "Requires an authorized NSE India Market Data / Index License agreement & API credentials (NSE_EQUITY_INDICES_BHAVCOPY).",
        "macro_link": "Reflects earnings expectations across 50 large-cap Indian enterprises across 13 sectors; sensitive to domestic liquidity, corporate ROE, and foreign portfolio flows.",
        "valuation": {"volume": "Unavailable without NSE feed", "turnover": "Unavailable without NSE feed"},
        "layer2": {
            "what_is_happening": "Live market price and valuation multiples are currently unavailable because an authorized NSE India market-data license is not configured in this environment.",
            "what_it_measures": "Free-float market-capitalisation weighted aggregate performance of 50 major liquid equities listed on the National Stock Exchange of India.",
            "why_it_matters": "Serves as India's primary institutional equity benchmark for corporate valuation, household equity wealth effects, and FPI/DII capital allocation.",
            "contributing_factors": [
                "Corporate earnings revisions and sectoral margin trajectories",
                "Domestic institutional investor (DII) / mutual fund inflows vs FPI flows",
                "RBI monetary liquidity stance and sovereign bond yield differentials",
                "Global equity risk appetite and crude oil input costs"
            ],
            "transmission_channels": [
                "Cost of equity changes influence primary corporate capital raising (IPOs/QIPs)",
                "Household portfolio wealth effects influence discretionary consumption",
                "Banking index co-movements affect institutional capital buffers"
            ],
            "historical_evidence": [
                "2008 Global Financial Crisis: sharp drawdown followed by post-stimulus liquidity recovery",
                "2020 Pandemic Shock: acute contraction followed by rapid monetary/fiscal rebound",
                "2022-2023 Global Rate Tightening: Indian equities supported by domestic SIP inflows"
            ],
            "potential_implications": [
                "Requires authorized EOD / real-time NSE feed before computing live P/E or Equity Risk Premium",
                "Evaluate long-horizon macro corporate conditions alongside verified macro indicators"
            ]
        },
        "layer3": {
            "data_sources": ["National Stock Exchange of India (NSE India) — License Required"],
            "data_frequency": "Continuous tick (09:15 - 15:30 IST), EOD official settlement",
            "historical_coverage": "November 1995 to present (requires NSE historical data subscription)",
            "methodology": "Free-float market capitalisation weighted methodology with semi-annual reconstitution.",
            "statistical_limitations": [
                "Automated unauthenticated scraping of NSE India endpoints violates exchange terms of service and is disabled",
                "Real-time & EOD price/PE figures are withheld as SOURCE UNAVAILABLE until commercial licensing is provided"
            ],
            "model_specifications": "Capitalization-Weighted Index: I_t = (sum(P_i,t * Q_i,t * F_i,t) / Base Market Cap) * Base Index Value",
            "uncertainty_and_reliability": "Official NSE clearing-house data requires commercial vendor licensing.",
            "epistemic_status": "SOURCE UNAVAILABLE (Commercial License Required — no synthetic demo fallback)."
        }
    },
    "sensex": {
        "id": "sensex",
        "name": "BSE SENSEX",
        "ticker": "^BSESN",
        "category": "Equities",
        "unit": "Points",
        "source_id": "BSE_INDEX_FEED",
        "data_source": "Bombay Stock Exchange (BSE / Asia Index Pvt Ltd)",
        "rate_type": "Authorized Exchange Benchmark Equity Index (Commercial License Required)",
        "frequency": "Continuous Intraday / EOD Close (IST)",
        "license_status": "COMMERCIAL_LICENSE_REQUIRED",
        "access_requirement": "Requires an authorized BSE India / Asia Index Data Redistribution license & API key (BSE_SENSEX_ARCHIVES).",
        "macro_link": "Tracks 30 large liquid Indian blue-chip companies across key industrial sectors listed on BSE.",
        "valuation": {"volume": "Unavailable without BSE feed", "turnover": "Unavailable without BSE feed"},
        "layer2": {
            "what_is_happening": "Live market price and valuation metrics are unavailable until an authorized BSE / Asia Index redistribution license is connected.",
            "what_it_measures": "Free-float market-weighted index of 30 major financially established companies listed on BSE.",
            "why_it_matters": "India's longest-running equity benchmark (base 1978-79 = 100), reflecting long-term corporate capitalization and industrial credit cycles.",
            "contributing_factors": [
                "Banking and financial sector profitability and asset quality",
                "Public infrastructure capex and industrial earnings growth",
                "Global commodity price shifts and foreign capital flows"
            ],
            "transmission_channels": [
                "Equity capitalization changes affect corporate financing flexibility",
                "Institutional pension & mutual fund valuations respond to benchmark returns"
            ],
            "historical_evidence": [
                "1991 Economic Liberalisation: initiated multi-decade structural equity deepening",
                "2000-2001 Tech Cycle & 2008 GFC: reflected sharp valuation compression and recovery"
            ],
            "potential_implications": [
                "No price or change values are displayed without verified exchange authorization"
            ]
        },
        "layer3": {
            "data_sources": ["BSE India Limited / Asia Index Pvt. Ltd. — License Required"],
            "data_frequency": "Continuous tick (09:15 - 15:30 IST), EOD close",
            "historical_coverage": "April 1, 1979 to present (Base 1978-79 = 100)",
            "methodology": "Free-float market capitalisation index of 30 constituent securities.",
            "statistical_limitations": [
                "BSE SENSEX feed redistribution requires a commercial license agreement; excluded from automated unauthenticated fetching"
            ],
            "uncertainty_and_reliability": "Official BSE settlement data unavailable without licensed feed.",
            "epistemic_status": "SOURCE UNAVAILABLE (Commercial License Required)."
        }
    },
    "banknifty": {
        "id": "banknifty",
        "name": "NIFTY Bank",
        "ticker": "^NSEBANK",
        "category": "Equities",
        "unit": "Points",
        "source_id": "NSE_BANK_INDEX_FEED",
        "data_source": "National Stock Exchange of India (NSE)",
        "rate_type": "Authorized Sectoral Equity Index (Commercial License Required)",
        "frequency": "Continuous Intraday / EOD Close (IST)",
        "license_status": "COMMERCIAL_LICENSE_REQUIRED",
        "access_requirement": "Requires an authorized NSE India Market Data / Index License agreement (NSE_EQUITY_INDICES_BHAVCOPY).",
        "macro_link": "Direct equity market gauge of Indian scheduled commercial banks, sensitive to RBI monetary transmission, credit growth, and asset quality.",
        "valuation": {"volume": "Unavailable without NSE feed", "turnover": "Unavailable without NSE feed"},
        "layer2": {
            "what_is_happening": "Live NIFTY Bank values are currently unavailable because NSE Index licensing is not configured.",
            "what_it_measures": "Market performance of the 12 most liquid and large capitalised Indian banking institutions.",
            "why_it_matters": "Commercial banks intermediate the majority of formal credit in India; banking equity health closely reflects credit cycle expectations.",
            "contributing_factors": [
                "RBI Policy Repo Rate stance and banking system liquidity",
                "Scheduled commercial bank credit vs deposit growth spreads",
                "Gross and net non-performing asset (GNPA/NNPA) provisions"
            ],
            "transmission_channels": [
                "Bank capital adequacy influences loan underwriting capacity",
                "Net interest margin (NIM) expectations reprice sensitivity to policy rate changes"
            ],
            "historical_evidence": [
                "2015-2018 Asset Quality Review (AQR): sector repricing around balance-sheet provisioning",
                "2020 Pandemic Moratorium: acute stress followed by liquidity stabilization"
            ],
            "potential_implications": [
                "Real-time and EOD index values withheld honestly pending NSE feed license"
            ]
        },
        "layer3": {
            "data_sources": ["NSE India — License Required"],
            "data_frequency": "Continuous tick (09:15 - 15:30 IST)",
            "historical_coverage": "January 2000 to present (Base Jan 1, 2000 = 1000)",
            "methodology": "Free-float market capitalisation index with constituent weight caps.",
            "statistical_limitations": [
                "Subject to NSE commercial data redistribution restrictions"
            ],
            "uncertainty_and_reliability": "Commercial NSE index license required.",
            "epistemic_status": "SOURCE UNAVAILABLE (Commercial License Required)."
        }
    },
    "usdinr": {
        "id": "usdinr",
        "name": "USD / INR Exchange Rate",
        "ticker": "USDINR",
        "category": "Currencies",
        "unit": "₹ per USD",
        "source_id": "ECB_FRANKFURTER",
        "data_source": "European Central Bank (ECB via Frankfurter Open API)",
        "rate_type": "Official Daily Reference Cross-Rate (ECB EUR-base Fix)",
        "frequency": "Daily (ECB Business Days ~16:00 CET)",
        "license_status": "OPEN_ATTRIBUTION",
        "access_requirement": None,
        "macro_link": "Governs the Rupee cost of imported energy and capital goods, export price competitiveness, and external debt servicing.",
        "valuation": {},
        "layer2": {
            "what_is_happening": "Tracks verifiable daily USD/INR exchange rate movements from European Central Bank (ECB) official reference cross-rates, independently cross-checked against commercial mid-market indicative snapshots.",
            "what_it_measures": "Units of Indian Rupees per 1 United States Dollar derived from official ECB daily reference rates (distinct from RBI/FBIL 13:30 IST onshore reference fix and interbank spot quotes).",
            "why_it_matters": "Determines external terms of trade, imported inflation pass-through, and foreign capital flow sensitivity.",
            "contributing_factors": [
                "Broad US Dollar strength (DXY) and Federal Reserve rate path",
                "Crude oil import invoice pressure and merchandise trade deficit",
                "RBI FX reserve management and spot/forward liquidity operations",
                "Foreign Portfolio Investment (FPI) and services/remittance inflows"
            ],
            "transmission_channels": [
                "Rupee depreciation raises landed USD-invoiced energy, fertilizer, and electronics costs",
                "Affects IT & pharma exporter realizations in INR terms",
                "RBI dollar interventions impact domestic rupee liquidity"
            ],
            "historical_evidence": [
                "2013 Taper Tantrum: rapid Rupee depreciation stabilized via FCNR(B) swap window",
                "2022 Global Monetary Tightening: gradual depreciation moderated by FX reserve buffer"
            ],
            "potential_implications": [
                "Evaluate long-run FX levels separately from intraday onshore interbank spreads; never conflate ECB cross-rates with FBIL onshore settlement fixes"
            ]
        },
        "layer3": {
            "data_sources": [
                "European Central Bank (ECB) Daily Euro Reference Cross-Rates via Frankfurter API (CC0 / Open)",
                "ExchangeRate-API Commercial Mid-Market Indicative Feed (Secondary Comparison)",
                "Note: RBI / FBIL 13:30 IST Onshore Fix requires RBI DBIE / FBIL institutional clearance"
            ],
            "data_frequency": "Daily official fix per ECB TARGET business day (~16:00 CET)",
            "historical_coverage": "Daily official series retrieved dynamically over trailing 5-year window",
            "methodology": "Cross-rate calculated from official daily ECB EUR/INR and EUR/USD reference fixings; distinct from RBI/FBIL polled interbank fix.",
            "statistical_limitations": [
                "ECB daily reference fix reflects a ~16:00 CET cross-rate snapshot rather than 24-hour continuous spot or 13:30 IST onshore FBIL fix",
                "Weekends and TARGET bank holidays carry no official fixings and remain absent rather than interpolated"
            ],
            "uncertainty_and_reliability": "Verified official ECB daily cross-rate data.",
            "epistemic_status": "VERIFIED OPEN REFERENCE RATE (Rate-type explicitly classified)."
        }
    },
    "gsec10y": {
        "id": "gsec10y",
        "name": "10-Year Indian Government Bond Yield",
        "ticker": "INDIRLTLT01STM",
        "category": "Sovereign Debt",
        "unit": "% p.a.",
        "source_id": "FRED_OECD_INDIRLTLT01STM",
        "data_source": "OECD Main Economic Indicators via St. Louis FRED",
        "rate_type": "Official Monthly 10Y Government Bond Benchmark Yield",
        "frequency": "Monthly",
        "license_status": "OPEN_ATTRIBUTION",
        "access_requirement": "Live intraday/daily secondary yields require institutional CCIL / RBI NDS-OM access.",
        "macro_link": "Sovereign benchmark long-term interest rate governing Union Budget borrowing costs, corporate bond spreads, and long-duration financial discounting.",
        "valuation": {},
        "layer2": {
            "what_is_happening": "Displays the latest verified official OECD Monthly Long-Term (10-Year) Government Bond Yield series from St. Louis FRED. Because FRED/OECD publishes monthly (not daily CCIL NDS-OM order book), freshness is explicitly flagged as HISTORICAL DATA with exact observation month.",
            "what_it_measures": "Benchmark monthly 10-year Government of India sovereign bond yield (% per annum) compiled under OECD Main Economic Indicators.",
            "why_it_matters": "Anchors the long end of India's risk-free yield curve, shaping sovereign debt-servicing capacity and long-term corporate capital expenditure cost.",
            "contributing_factors": [
                "Central and state gross market borrowing programmes",
                "Headline CPI inflation path relative to RBI's 4% target",
                "RBI open market operations (OMO) and systemic liquidity conditions",
                "Foreign debt index flows under Fully Accessible Route (FAR)"
            ],
            "transmission_channels": [
                "Sovereign yield shifts reprice AAA corporate debentures and State Development Loans",
                "Banks mark-to-market treasury valuations respond inversely to yield moves"
            ],
            "historical_evidence": [
                "2020 Pandemic Response: RBI G-SAP liquidity operations compressed sovereign yields",
                "2022-2023 Rate Cycle: tightening lifted sovereign and short-end yields"
            ],
            "potential_implications": [
                "Do not interpret a monthly historical OECD observation as today's live CCIL secondary market trade"
            ]
        },
        "layer3": {
            "data_sources": [
                "OECD Main Economic Indicators via Federal Reserve Bank of St. Louis (FRED: INDIRLTLT01STM)",
                "Note: Real-time daily benchmark requires CCIL / RBI NDS-OM access"
            ],
            "data_frequency": "Monthly benchmark yield (lagged official macro series)",
            "historical_coverage": "5-year monthly trajectory retrieved directly from FRED",
            "methodology": "OECD standardized monthly long-term (10-year) sovereign bond yield.",
            "statistical_limitations": [
                "Monthly frequency only: intraday, 1D, and 1W trajectories are withheld rather than interpolated from monthly figures",
                "Publication lags current daily trading by 1–2 months"
            ],
            "uncertainty_and_reliability": "Verified official OECD/FRED monthly yield series.",
            "epistemic_status": "HISTORICAL DATA (Monthly Official Benchmark — live daily CCIL access not configured)."
        }
    },
    "gold": {
        "id": "gold",
        "name": "Gold (MCX)",
        "ticker": "GOLD=MCX",
        "category": "Commodities",
        "unit": "₹ per 10g",
        "source_id": "MCX_MARKET_FEED",
        "data_source": "Multi Commodity Exchange of India (MCX)",
        "rate_type": "Authorized Commodity Exchange Futures Quote (License Required)",
        "frequency": "Continuous Futures Trading (IST)",
        "license_status": "COMMERCIAL_LICENSE_REQUIRED",
        "access_requirement": "Requires an authorized MCX India Market Data Redistribution license / vendor API key.",
        "macro_link": "Major Indian household store of value, gold-loan collateral base, and second-largest merchandise import component affecting trade balance.",
        "valuation": {"volume": "Unavailable without MCX feed", "turnover": "Unavailable without MCX feed"},
        "layer2": {
            "what_is_happening": "Live domestic MCX Gold (₹ per 10g) pricing is withheld as SOURCE UNAVAILABLE because an authorized MCX market-data license or vendor API key is not configured.",
            "what_it_measures": "Domestic futures and spot settlement price per 10 grams of 99.5% purity gold in India, incorporating global bullion rates, USD/INR conversion, import duty, and GST.",
            "why_it_matters": "Impacts India's merchandise import bill and serves as collateral across bank and NBFC gold loan portfolios.",
            "contributing_factors": [
                "International USD bullion spot price & US real yields",
                "USD/INR exchange rate movement",
                "Domestic customs tariff and GST regime"
            ],
            "transmission_channels": [
                "Higher import volumes widen India's monthly merchandise trade deficit",
                "Bullion valuation shifts alter rural and household gold-loan collateral headroom"
            ],
            "historical_evidence": [
                "2013 CAD Episode: tighter gold import curbs reduced bullion import pressure",
                "2020 Pandemic Liquidity Shock: gold-backed credit demand expanded rapidly"
            ],
            "potential_implications": [
                "International London USD/oz prices are never silently relabeled as domestic MCX INR/10g quotes"
            ]
        },
        "layer3": {
            "data_sources": ["Multi Commodity Exchange of India (MCX) — Commercial License Required"],
            "data_frequency": "Continuous exchange futures trading (09:00 - 23:30 IST)",
            "historical_coverage": "Requires authorized MCX historical/real-time vendor feed",
            "methodology": "MCX front-month contract per 10g including domestic tariff/tax basis.",
            "statistical_limitations": [
                "Commercial MCX redistribution license required; no synthetic or foreign USD substitution performed"
            ],
            "uncertainty_and_reliability": "Commercial exchange license required.",
            "epistemic_status": "SOURCE UNAVAILABLE (Commercial License Required)."
        }
    },
    "crude": {
        "id": "crude",
        "name": "Brent Crude Oil",
        "ticker": "DCOILBRENTEU",
        "category": "Commodities",
        "unit": "USD per barrel",
        "source_id": "FRED_EIA_DCOILBRENTEU",
        "data_source": "U.S. Energy Information Administration (EIA) via FRED",
        "rate_type": "Official Europe Brent Spot Price FOB (USD/bbl)",
        "frequency": "Daily Spot Settlement (Weekly EIA Release)",
        "license_status": "PUBLIC_DOMAIN",
        "access_requirement": None,
        "macro_link": "Critical external macro driver: India imports ~85% of crude oil requirements, linking Brent prices directly to merchandise trade deficits, INR demand, and energy CPI.",
        "valuation": {},
        "layer2": {
            "what_is_happening": "Tracks official U.S. Energy Information Administration (EIA) Europe Brent Spot FOB daily settlements via St. Louis FRED, reflecting weekly-released physical spot pricing rather than delayed retail estimates.",
            "what_it_measures": "Daily spot FOB price (USD per barrel) of North Sea light sweet Brent crude published by U.S. EIA.",
            "why_it_matters": "External crude oil price swings materially affect India's oil import bill, Current Account Deficit (CAD), WPI fuel/chemical input costs, and headline inflation pass-through.",
            "contributing_factors": [
                "OPEC+ supply quota decisions and spare global capacity",
                "Global industrial throughput and non-OPEC production",
                "Maritime chokepoint risk premia and freight rates"
            ],
            "transmission_channels": [
                "Higher USD crude prices widen oil import invoices in INR terms",
                "Passes into ATF, industrial diesel/naphtha, petrochemical inputs, and transport costs"
            ],
            "historical_evidence": [
                "2008 Oil Spike: surged above $140/bbl expanding fiscal fuel subsidies",
                "2014-2016 Oil Fall: narrowed India's twin deficits and enabled excise revenue mobilization"
            ],
            "potential_implications": [
                "Monitor exact observation settlement date carefully because U.S. EIA publishes daily series with a weekly reporting lag"
            ]
        },
        "layer3": {
            "data_sources": ["U.S. Energy Information Administration (EIA) via Federal Reserve Bank of St. Louis (FRED: DCOILBRENTEU)"],
            "data_frequency": "Daily Spot FOB (published in weekly U.S. EIA releases)",
            "historical_coverage": "Trailing 5-year daily spot series retrieved from FRED",
            "methodology": "Physical Europe Brent Dated FOB spot settlement in USD per barrel.",
            "statistical_limitations": [
                "U.S. EIA series typically lags live ICE continuous futures by 1–7 days due to official weekly compilation",
                "Indian refinery basket is a blend of sour Oman/Dubai and sweet Brent grades, differing slightly from pure Brent"
            ],
            "uncertainty_and_reliability": "Verified official U.S. Government EIA public domain statistics.",
            "epistemic_status": "VERIFIED OFFICIAL SPOT SERIES (Explicitly timestamped with EIA settlement lag)."
        }
    }
}

TRANSMISSION_CHANNELS = [
    {
        "id": "rate_transmission",
        "title": "RBI Policy Rates → Bond Yields → Borrowing Costs",
        "chain_summary": "Policy rate changes propagate along the sovereign yield curve to alter commercial lending rates and corporate investment.",
        "trigger_asset": "10Y Sovereign Benchmark Yield",
        "target_variable": "Bank Lending Rates (MCLR/EBLR) & Corporate Capex",
        "stages": [
            {"stage": "1. Policy Action", "detail": "RBI Monetary Policy Committee (MPC) sets the benchmark Repo Rate and systemic liquidity stance."},
            {"stage": "2. Money Market & G-Sec", "detail": "Call money, T-Bills, and G-Sec yields reprice to reflect expected policy trajectory."},
            {"stage": "3. Commercial Banks", "detail": "Scheduled banks recalibrate External Benchmark (EBLR) and MCLR lending schedules."},
            {"stage": "4. Real Economy Capex", "detail": "Debt-servicing hurdle rates influence private corporate capacity expansion."}
        ],
        "mechanism_type": "Established Economic Mechanism",
        "theoretical_foundation": "Monetary Economics Interest Rate Channel (Keynesian / Neo-Wicksellian cost-of-capital transmission).",
        "empirical_caveats": "Pass-through is frequently asymmetric between tightening and easing cycles due to deposit repricing lags.",
        "key_indicators": ["Policy Repo Rate", "10-Year G-Sec Yield (OECD/FRED)", "MCLR", "Non-Food Credit Growth"]
    },
    {
        "id": "oil_transmission",
        "title": "Crude Oil Prices → Import Bill → Inflation",
        "chain_summary": "International crude price shifts move India's oil import invoice and domestic transport/input inflation.",
        "trigger_asset": "Brent Crude Oil (EIA FOB Spot)",
        "target_variable": "Headline CPI / WPI Inflation & Merchandise Trade Deficit",
        "stages": [
            {"stage": "1. Global Price Shift", "detail": "Global supply balances, OPEC+ quotas, and geopolitical risk move Brent FOB spot prices."},
            {"stage": "2. Dollar Outflow", "detail": "Oil refiners and OMCs increase USD demand to settle crude import cargoes."},
            {"stage": "3. Industrial & Fuel Inputs", "detail": "Pass-through into diesel, ATF, bitumen, polymers, and petrochemical feedstocks."},
            {"stage": "4. Freight & Food Logistics", "detail": "Commercial freight cost adjustments feed indirectly into consumer retail distribution margins."}
        ],
        "mechanism_type": "Established Economic Mechanism",
        "theoretical_foundation": "Supply-Side Cost-Push Pass-Through & Balance of Payments Identity.",
        "empirical_caveats": "Central excise duty cushions, OMC margin absorption, and discounted sour-crude sourcing dampen retail pass-through.",
        "key_indicators": ["Brent Crude FOB (FRED/EIA)", "Merchandise Trade Balance", "Fuel & Light CPI"]
    },
    {
        "id": "currency_transmission",
        "title": "USD/INR Depreciation → Import Costs → Current Account Pressures",
        "chain_summary": "Exchange rate moves alter landed INR prices of energy/intermediate imports and export realizations.",
        "trigger_asset": "USD / INR Official Reference Cross-Rate",
        "target_variable": "Current Account Deficit (CAD) & Imported Inflation",
        "stages": [
            {"stage": "1. External FX Pressure", "detail": "Broad USD index swings and US rate expectations shift EM currency pairs."},
            {"stage": "2. Landed INR Invoice", "detail": "USD-priced crude, edible oil, fertilizer, and electronics import bills translate into higher INR outlays."},
            {"stage": "3. Trade & Services Offset", "detail": "IT/BPM services exports and inward remittances cushion merchandise import expansion."},
            {"stage": "4. FX Reserve Smoothing", "detail": "RBI spot and forward intervention tools moderate disorderly volatility."}
        ],
        "mechanism_type": "Established Economic Mechanism",
        "theoretical_foundation": "Purchasing Power Parity (PPP) & Marshall-Lerner External Balance Sensitivity.",
        "empirical_caveats": "Strong net services exports and remittances offset merchandise deficits across cycles.",
        "key_indicators": ["USD/INR (ECB Reference)", "Merchandise Trade Balance", "CAD (% GDP)", "Total FX Reserves"]
    },
    {
        "id": "bond_transmission",
        "title": "Government Bond Yields → Sovereign Borrowing Costs",
        "chain_summary": "Secondary sovereign yield benchmarks influence the coupon cost of fresh Union & State government debt issuances.",
        "trigger_asset": "10-Year Benchmark G-Sec Yield",
        "target_variable": "Budget Interest Payments & Fiscal Space",
        "stages": [
            {"stage": "1. Secondary Market Pricing", "detail": "Inflation outlook, fiscal deficit expectations, and institutional demand set benchmark bond yields."},
            {"stage": "2. Primary Auction Cutoffs", "detail": "Weekly sovereign bond auctions clear near prevailing secondary yield curves."},
            {"stage": "3. Weighted Debt Roll-Over", "detail": "Gradually adjusts the average interest cost of maturing central/state securities."},
            {"stage": "4. Fiscal Flexibility", "detail": "Lower sovereign servicing pressure expands fiscal room for public capital investment."}
        ],
        "mechanism_type": "Established Economic Mechanism",
        "theoretical_foundation": "Sovereign Debt Sustainability Framework (Domar g − r condition).",
        "empirical_caveats": "Because average debt maturity exceeds a decade, secondary yield shifts affect aggregate interest outlays gradually.",
        "key_indicators": ["10Y G-Sec Yield", "Gross Market Borrowing", "Central Debt (% GDP)", "Fiscal Deficit"]
    },
    {
        "id": "global_transmission",
        "title": "Global Interest Rates → Foreign Capital Flows → Indian Markets",
        "chain_summary": "Major central bank rate shifts alter cross-border yield differentials and portfolio capital allocation.",
        "trigger_asset": "US & Global Equity/Rate Benchmarks",
        "target_variable": "FPI Portfolio Flows & Valuation Multiples",
        "stages": [
            {"stage": "1. Global Benchmark Shift", "detail": "US Treasury yields and global equity multiples reprice worldwide discount rates."},
            {"stage": "2. Rate Differential", "detail": "India-US real and nominal spread changes adjust carry trade and foreign debt incentives."},
            {"stage": "3. FPI Flow Swings", "detail": "Foreign portfolio investors rebalance equity and sovereign FAR bond holdings."},
            {"stage": "4. Domestic Absorption", "detail": "Domestic mutual fund and institutional flows cushion foreign flow reversals."}
        ],
        "mechanism_type": "Established Economic Mechanism",
        "theoretical_foundation": "Mundell-Fleming Trilemma & International Capital Asset Pricing Model (ICAPM).",
        "empirical_caveats": "Structural growth in domestic household financial savings reduces external capital-flight vulnerability.",
        "key_indicators": ["S&P 500 (FRED)", "USD/INR Reference", "10Y Sovereign Yield", "FDI/FPI Flows"]
    }
]

MARKET_INTELLIGENCE = [
    {
        "category": "Equity Markets",
        "title": "Corporate Profitability, Domestic Financialization & Capital Allocation",
        "primary_instruments": ["NIFTY 50 (License Required)", "BSE SENSEX (License Required)", "NIFTY Bank (License Required)"],
        "macro_relevance": "Domestic equity indices reflect expectations of corporate profit growth and capital formation. Automated real-time/EOD quotes require commercial NSE/BSE market-data licensing.",
        "current_regime": "Live NSE/BSE index quotes are intentionally withheld until authorized exchange credentials are configured; qualitative structural coverage remains grounded.",
        "key_risks": [
            "Valuation multiple compression if earnings growth slows relative to sovereign yields",
            "Global monetary tightening cycles triggering temporary FPI outflows",
            "Input-cost volatility in energy and industrial metals"
        ],
        "policy_sensitivity": "Sensitive to RBI systemic liquidity, corporate tax predictability, and capital market regulations."
    },
    {
        "category": "Currency Markets",
        "title": "External Sector Stability, FX Reference Rates & Rupee Resilience",
        "primary_instruments": ["USD / INR (ECB Reference)", "Commercial Mid-Market Cross-Check"],
        "macro_relevance": "Exchange rates determine import affordability and external competitiveness. Verified daily ECB reference cross-rates provide transparent public tracking distinct from RBI/FBIL onshore settlement fixes.",
        "current_regime": "Monitored via daily European Central Bank reference series (Frankfurter) alongside independent mid-market snapshots.",
        "key_risks": [
            "Broad US Dollar appreciation on hawkish US monetary surprises",
            "Crude oil price spikes swelling the monthly merchandise trade deficit",
            "Volatile portfolio debt or equity outflows"
        ],
        "policy_sensitivity": "Directly influenced by RBI FX reserve intervention strategies and global interest rate differentials."
    },
    {
        "category": "Government Bonds",
        "title": "Sovereign Debt Issuance, Term Structure & Long-Term Benchmarks",
        "primary_instruments": ["10-Year Indian Gov Bond Yield (OECD/FRED Historical Monthly)"],
        "macro_relevance": "Long-term sovereign bond yields anchor economy-wide borrowing costs. Monthly OECD MEI yields provide verified historical context while daily CCIL NDS-OM order books require institutional access.",
        "current_regime": "Historical monthly yield curve series verified via St. Louis FRED; never conflated with real-time intraday CCIL trades.",
        "key_risks": [
            "Elevated fiscal borrowing schedules testing institutional absorption capacity",
            "Food-driven CPI volatility delaying monetary accommodation",
            "Global sovereign bond yield spillovers"
        ],
        "policy_sensitivity": "Sensitive to Union fiscal deficit targets, RBI liquidity operations (VRR/OMO), and inflation expectations."
    },
    {
        "category": "Commodities",
        "title": "Global Energy Vulnerability vs Regulated Domestic Precious Metals",
        "primary_instruments": ["Brent Crude Oil (U.S. EIA / FRED Spot)", "Gold (MCX — License Required)"],
        "macro_relevance": "India's high crude import dependence makes global oil benchmarks critical macro inputs, whereas domestic MCX gold pricing includes local tariffs/taxes and requires an MCX license.",
        "current_regime": "Brent Crude FOB Spot tracked via official U.S. EIA public data (FRED); domestic MCX Gold withheld pending commercial MCX licensing.",
        "key_risks": [
            "Geopolitical disruptions across Middle East & maritime shipping corridors",
            "OPEC+ voluntary production cuts tightening physical crude balances",
            "Currency depreciation compounding INR-denominated energy bills"
        ],
        "policy_sensitivity": "Buffered by strategic petroleum reserves, excise duty policy, and gold customs tariff calibration."
    },
    {
        "category": "Interest Rates",
        "title": "Monetary Policy Transmission, Interbank Liquidity & Yield Spreads",
        "primary_instruments": ["10Y Sovereign Benchmark (OECD/FRED)", "Commercial Lending Rate (WDI Macro)"],
        "macro_relevance": "Interest rates balance price stability (4% CPI target) against investment and credit expansion across the real economy.",
        "current_regime": "Monetary benchmarks monitored across verified long-run macro and sovereign bond series.",
        "key_risks": [
            "Sticky supply-side food inflation constraining rate flexibility",
            "Deposit mobilization competition raising commercial bank funding costs",
            "Divergent global central bank rate paths"
        ],
        "policy_sensitivity": "Governed by the statutory RBI Monetary Policy Committee (MPC) framework."
    }
]
