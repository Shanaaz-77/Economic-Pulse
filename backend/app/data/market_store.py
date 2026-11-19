"""
Financial Markets Benchmark Data Store.
Provides structured institutional datasets for Indian macro-financial indicators,
historical trajectory series across 8 standard timeframes, transmission pipelines,
and data provenance audit metadata.
"""

from datetime import datetime, timezone

DEMO_DISCLAIMER = "DEMO DATA — Replace with validated official data in production."
CURRENT_ISO = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

MARKET_INSTRUMENTS_DATA = {
    "nifty50": {
        "id": "nifty50",
        "name": "NIFTY 50",
        "ticker": "^NSEI",
        "category": "Equities",
        "current_price": 24850.50,
        "unit": "Points",
        "change_points": 152.80,
        "change_percent": 0.62,
        "direction": "up",
        "last_updated": CURRENT_ISO,
        "data_source": "National Stock Exchange of India (NSE)",
        "data_status": "DEMO DATA",
        "data_status_label": DEMO_DISCLAIMER,
        "macro_link": "Reflects earnings growth across 50 mega-cap Indian enterprises across 13 sectors. Highly responsive to domestic credit expansion, corporate ROE, and foreign portfolio flows.",
        "valuation": {
            "pe_ratio": 22.8,
            "pb_ratio": 3.9,
            "dividend_yield": 1.22,
            "high_52w": 26277.35,
            "low_52w": 18837.85,
            "volume": "342.5 M shares",
            "turnover": "₹38,450 Cr"
        },
        "layer2": {
            "what_is_happening": "The NIFTY 50 index is consolidating near record highs, buoyed by sustained domestic retail SIP capital (₹24,500 Cr/month) offsetting intermittent foreign institutional portfolio (FII) profit booking.",
            "what_it_measures": "Market capitalisation-weighted aggregate performance of India's 50 largest, most liquid corporate entities, covering ~60% of total free-float market capitalisation on NSE.",
            "why_it_matters": "Serves as the principal barometer of Indian economic dynamism, household equity wealth accumulation, corporate enterprise valuation, and systemic market sentiment.",
            "contributing_factors": [
                "Corporate profit margin resilience amidst raw material disinflation",
                "Strong domestic institutional investor (DII) and mutual fund inflows",
                "Monetary liquidity conditions governed by RBI stance",
                "Global emerging market risk appetite and US Treasury yield differentials"
            ],
            "transmission_channels": [
                "Lower cost of equity facilitates primary market corporate IPOs and capex funding",
                "Household wealth effect stimulates premium consumer discretionary consumption",
                "Banking sector market cap gains expand loan underwriting collateral confidence"
            ],
            "historical_evidence": [
                "2008 Global Financial Crisis: 60% drawdown followed by 2-year liquidity rebound",
                "2020 Pandemic Shock: Rapid 38% contraction recovered within 6 months via fiscal and monetary stimulus",
                "2022-2023 Global Rate Shock: Indian equities demonstrated relative decoupling from EM peers"
            ],
            "potential_implications": [
                "Elevated valuation multiples (P/E > 22x) compress forward earnings yield gap against 10Y G-Sec",
                "Sensitivity to rural consumption demand revival and monsoon distribution",
                "Corporate earnings upgrade cycle required to justify premium multiples"
            ]
        },
        "layer3": {
            "data_sources": ["National Stock Exchange (NSE India)", "BSE India", "MoSPI Corporate Database"],
            "data_frequency": "Continuous tick (09:15 - 15:30 IST), EOD official settlement",
            "historical_coverage": "November 1995 to present (Base date: November 3, 1995 = 1000)",
            "methodology": "Free-float market capitalisation weighted methodology with semi-annual reconstitution (March & September).",
            "statistical_limitations": [
                "Heavy weighting of top 5 entities (Reliance, HDFC Bank, ICICI Bank, Infosys, TCS) accounts for ~38% of weight",
                "Corporate earnings revisions lag quarterly release schedules by 45-60 days",
                "Index return excludes reinvested dividends unless total return index (TRI) is evaluated"
            ],
            "model_specifications": "Capitalization-Weighted Index: I_t = (sum(P_i,t * Q_i,t * F_i,t) / Base Market Cap) * Base Index Value",
            "uncertainty_and_reliability": "Official closing price verified by NSE clearing house; synthetic intraday series in demo environment.",
            "epistemic_status": "Illustrative institutional benchmark; replace with real-time websocket/EOD feed in production."
        }
    },
    "sensex": {
        "id": "sensex",
        "name": "BSE SENSEX",
        "ticker": "^BSESN",
        "category": "Equities",
        "current_price": 81420.10,
        "unit": "Points",
        "change_points": 445.60,
        "change_percent": 0.55,
        "direction": "up",
        "last_updated": CURRENT_ISO,
        "data_source": "Bombay Stock Exchange (BSE)",
        "data_status": "DEMO DATA",
        "data_status_label": DEMO_DISCLAIMER,
        "macro_link": "Represents 30 financially sound blue-chip firms across key industrial sectors. Closely tracks corporate tax collection growth and domestic industrial credit.",
        "valuation": {
            "pe_ratio": 23.4,
            "pb_ratio": 4.1,
            "dividend_yield": 1.15,
            "high_52w": 85978.25,
            "low_52w": 63583.07,
            "volume": "28.4 M shares",
            "turnover": "₹7,120 Cr"
        },
        "layer2": {
            "what_is_happening": "Trading stably in the 81,000–85,000 band, reflecting solid earnings growth in private banking, telecommunications, and industrial capital goods.",
            "what_it_measures": "Free-float market-weighted index of 30 of the largest and most well-capitalised companies listed on the BSE.",
            "why_it_matters": "The oldest and most cited stock benchmark in India (since 1979), acting as the historical mirror of Indian industrialization and market liberalisation.",
            "contributing_factors": [
                "Banking sector profitability with gross non-performing assets at 12-year lows (2.8%)",
                "Public infrastructure capex execution under central budget allocations",
                "Global crude price moderation improving downstream industrial margins"
            ],
            "transmission_channels": [
                "Sustained equity capitalization expands enterprise debt capacity",
                "Retirement pension corpus valuation (EPFO, NPS) expands with index performance",
                "Foreign direct investment (FDI) sentiment positively reinforced by stable equity markets"
            ],
            "historical_evidence": [
                "1991 Economic Reforms: Initiated long-term multi-decade structural bull market",
                "2000 Dotcom Deflation: Tech heavy index readjusted within 18 months",
                "Demonetization 2016: Initial cash-shock drop fully absorbed within 1 quarter"
            ],
            "potential_implications": [
                "Valuation premium compared to MSCI Emerging Markets Index implies vulnerability to unexpected earnings misses",
                "Concentration in private lenders means interest rate cycle shifts trigger index volatility"
            ]
        },
        "layer3": {
            "data_sources": ["BSE India Limited", "S&P Dow Jones Indices LLC"],
            "data_frequency": "Continuous tick (09:15 - 15:30 IST)",
            "historical_coverage": "April 1, 1979 to present (Base year 1978-79 = 100)",
            "methodology": "Free-float market capitalisation index with strict liquidity and sector representation screening.",
            "statistical_limitations": [
                "Only 30 components creates sector omission (e.g., metals and real estate underrepresented)",
                "Price-weighted vs market-weighted comparison disparities"
            ],
            "uncertainty_and_reliability": "Official closing benchmark verified by BSE clearing houses.",
            "epistemic_status": "Illustrative benchmark in demo mode."
        }
    },
    "banknifty": {
        "id": "banknifty",
        "name": "NIFTY Bank",
        "ticker": "^NSEBANK",
        "category": "Equities",
        "current_price": 51240.80,
        "unit": "Points",
        "change_points": 312.40,
        "change_percent": 0.61,
        "direction": "up",
        "last_updated": CURRENT_ISO,
        "data_source": "National Stock Exchange of India (NSE)",
        "data_status": "DEMO DATA",
        "data_status_label": DEMO_DISCLAIMER,
        "macro_link": "Direct transmission channel of RBI monetary policy into credit aggregates. Captures banking liquidity, net interest margins (NIM), and credit risk provisioning.",
        "valuation": {
            "pe_ratio": 16.4,
            "pb_ratio": 2.3,
            "dividend_yield": 1.05,
            "high_52w": 54467.35,
            "low_52w": 42105.40,
            "volume": "168.2 M shares",
            "turnover": "₹18,200 Cr"
        },
        "layer2": {
            "what_is_happening": "Bank NIFTY remains strong on healthy credit growth (+15.2% YoY), though net interest margins face mild pressure from deposit competition.",
            "what_it_measures": "Performance of the 12 most liquid and large Indian banking institutions (both private and public sector lenders).",
            "why_it_matters": "The banking system intermediates over 70% of commercial credit in India; financial sector health is a prerequisite for sovereign macroeconomic stability.",
            "contributing_factors": [
                "RBI policy repo rate stability at 6.50%",
                "Multi-decade low gross non-performing asset (GNPA) ratio across scheduled commercial banks",
                "Rapid digitization of retail lending and UPI merchant rails"
            ],
            "transmission_channels": [
                "Lending rate adjustments alter corporate borrowing appetite and retail EMI payments",
                "Bank solvency buffers insulate commercial liquidity from external contagion"
            ],
            "historical_evidence": [
                "2015-2018 Asset Quality Review (AQR): Deep provisioning cleaned bad loans, positioning banks for current cycle",
                "2020 Moratorium: Effective RBI liquidity windows averted systemic non-performing loan spikes"
            ],
            "potential_implications": [
                "Deposit growth lag behind credit growth forces banks to tap wholesale certificates of deposit",
                "Tightening unsecured consumer credit risk weights by RBI moderates personal loan expansion"
            ]
        },
        "layer3": {
            "data_sources": ["NSE India", "RBI DBIE Scheduled Commercial Banks Profile"],
            "data_frequency": "Continuous tick (09:15 - 15:30 IST)",
            "historical_coverage": "January 2000 to present (Base date: Jan 1, 2000 = 1000)",
            "methodology": "Free-float market capitalisation index with single stock weight capped at 33% and top 3 stocks capped at 62%.",
            "statistical_limitations": [
                "Top 3 lenders constitute ~60% of total index weight",
                "Sensitive to regulatory macroprudential announcements by RBI"
            ],
            "uncertainty_and_reliability": "Calculated by NSE Index services; demo benchmark in this deployment.",
            "epistemic_status": "Illustrative benchmark."
        }
    },
    "usdinr": {
        "id": "usdinr",
        "name": "USD / INR Exchange Rate",
        "ticker": "USDINR=X",
        "category": "Currencies",
        "current_price": 83.82,
        "unit": "₹ per USD",
        "change_points": -0.03,
        "change_percent": -0.04,
        "direction": "up",
        "last_updated": CURRENT_ISO,
        "data_source": "Reserve Bank of India (RBI Reference Rate) / FBIL",
        "data_status": "DEMO DATA",
        "data_status_label": DEMO_DISCLAIMER,
        "macro_link": "Key external sector variable. Governs landed prices of imported energy and capital goods, export price competitiveness, and external commercial debt servicing.",
        "valuation": {
            "high_52w": 84.12,
            "low_52w": 82.80,
            "volume": "$12.4 B Daily Spot Avg",
            "turnover": "₹1,04,000 Cr"
        },
        "layer2": {
            "what_is_happening": "USD/INR is trading within a historically narrow range near 83.80–84.10, shielded by RBI FX market interventions and record foreign exchange reserves of $682 Billion.",
            "what_it_measures": "The exchange value of one United States Dollar expressed in Indian Rupees in the interbank foreign exchange market.",
            "why_it_matters": "Determines the purchasing power of the Rupee in global commerce; rapid depreciation triggers imported inflation and increases the cost of external debt repayment.",
            "contributing_factors": [
                "US Dollar Index (DXY) strength and Federal Reserve interest rate trajectory",
                "India merchandise trade balance and services export earnings ($340B+ annual run-rate)",
                "Foreign Portfolio Investment (FPI) equity and debt flow swings",
                "Global crude oil purchase invoices settled in USD"
            ],
            "transmission_channels": [
                "Rupee depreciation increases domestic fuel prices and industrial input costs",
                "Depreciation boosts profit margins of IT services and pharmaceutical exporters",
                "RBI open market interventions impact domestic banking system rupee liquidity"
            ],
            "historical_evidence": [
                "2013 Fragile Five crisis: Rupee fell 28% in 4 months, prompting RBI FCNR(B) deposit swap scheme",
                "2022 US Fed rate tightening: Orderly depreciation managed through $100B FX reserve deployment"
            ],
            "potential_implications": [
                "Persistent rupee stability suppresses currency volatility risk premia for foreign investors",
                "Real Effective Exchange Rate (REER) overvaluation could erode export competitiveness"
            ]
        },
        "layer3": {
            "data_sources": ["Financial Benchmarks India Pvt Ltd (FBIL)", "Reserve Bank of India", "CCIL"],
            "data_frequency": "Daily 13:30 IST reference rate fix; 09:00 - 17:00 IST interbank trading",
            "historical_coverage": "1973 to present (Post-Bretton Woods floating regime)",
            "methodology": "Volume-weighted average rate polled from major contributing commercial banks between 11:30 and 12:30 IST.",
            "statistical_limitations": [
                "Non-deliverable forward (NDF) offshore markets in Singapore/London can diverge from onshore spot",
                "RBI intervention activity causes realized volatility to stay below implied volatility"
            ],
            "uncertainty_and_reliability": "Official FBIL reference rate.",
            "epistemic_status": "Illustrative benchmark in demo mode."
        }
    },
    "gsec10y": {
        "id": "gsec10y",
        "name": "10-Year Indian Government Bond Yield",
        "ticker": "IN10YT=RR",
        "category": "Sovereign Debt",
        "current_price": 6.86,
        "unit": "% p.a.",
        "change_points": -0.03,
        "change_percent": -0.43,
        "direction": "down",
        "last_updated": CURRENT_ISO,
        "data_source": "Clearing Corporation of India (CCIL) / RBI NDS-OM",
        "data_status": "DEMO DATA",
        "data_status_label": DEMO_DISCLAIMER,
        "macro_link": "Sovereign benchmark risk-free rate ($R_f$). Directly dictates sovereign borrowing cost for the Union Budget, corporate bond spreads, and commercial bank long-term lending rates.",
        "valuation": {
            "yield_to_maturity": 6.86,
            "coupon": "7.10% (GS 2036)",
            "maturity_date": "June 15, 2036",
            "high_52w": 7.38,
            "low_52w": 6.82,
            "volume": "₹42,800 Cr Daily Avg"
        },
        "layer2": {
            "what_is_happening": "The 10-year G-Sec yield has softened to 6.86%, driven by fiscal consolidation commitments (fiscal deficit target of 4.9% of GDP) and steady foreign inflows from JP Morgan GBI-EM index inclusion.",
            "what_it_measures": "The annualized yield-to-maturity of the benchmark Government of India sovereign bond maturing in 10 years.",
            "why_it_matters": "Forms the pricing baseline for every rupee-denominated loan, corporate debenture, state development loan (SDL), and mortgage across India.",
            "contributing_factors": [
                "Government gross market borrowing programme (~₹14.01 Lakh Cr for FY25)",
                "RBI liquidity absorption/infusion via VRR/VRRR auctions",
                "Domestic inflation trajectory relative to RBI 4.0% headline target",
                "FPI debt investment in Fully Accessible Route (FAR) sovereign papers"
            ],
            "transmission_channels": [
                "Lower G-Sec yields lower corporate bond coupon rates, stimulating private corporate capex",
                "Yield curve shifts affect treasury mark-to-market profits of commercial banks",
                "Lower sovereign yields reduce national debt-servicing expense in future Union budgets"
            ],
            "historical_evidence": [
                "2008 GFC: RBI cut repo by 425 bps, plunging 10Y yield from 9.3% to 5.2%",
                "2020 Pandemic: G-SAP bond purchasing programme anchored yields below 6.00%"
            ],
            "potential_implications": [
                "Flattening yield curve indicates market confidence in long-term inflation containment",
                "Continued FPI index demand provides durable financing for sovereign fiscal deficit"
            ]
        },
        "layer3": {
            "data_sources": ["RBI Negotiated Dealing System - Order Matching (NDS-OM)", "CCIL", "FIMMDA"],
            "data_frequency": "Continuous order-driven secondary market (09:00 - 17:00 IST)",
            "historical_coverage": "2000 to present",
            "methodology": "FIMMDA Semi-Annual Compounded Yield to Maturity calculation on the designated current benchmark security.",
            "statistical_limitations": [
                "Liquidity concentrates heavily in the single 10-year benchmark paper; off-the-run bonds exhibit liquidity discounts",
                "Subject to periodic security roll-over when a new benchmark bond is auctioned"
            ],
            "uncertainty_and_reliability": "Official CCIL settlement data.",
            "epistemic_status": "Illustrative benchmark."
        }
    },
    "gold": {
        "id": "gold",
        "name": "Gold (MCX)",
        "ticker": "GOLD=MCX",
        "category": "Commodities",
        "current_price": 75400.00,
        "unit": "₹ per 10g",
        "change_points": 220.00,
        "change_percent": 0.29,
        "direction": "up",
        "last_updated": CURRENT_ISO,
        "data_source": "Multi Commodity Exchange of India (MCX)",
        "data_status": "DEMO DATA",
        "data_status_label": DEMO_DISCLAIMER,
        "macro_link": "Crucial household asset in India (~25,000 tonnes privately held). Major component of merchandise import bill; serves as gold loan credit collateral for rural liquidity.",
        "valuation": {
            "high_52w": 76850.00,
            "low_52w": 59400.00,
            "volume": "14,200 contracts daily",
            "turnover": "₹10,700 Cr"
        },
        "layer2": {
            "what_is_happening": "Gold trades firmly above ₹75,000/10g supported by central bank reserve buying globally, geopolitical safe-haven bids, and lowered domestic import customs duty (cut from 15% to 6%).",
            "what_it_measures": "Domestic spot and futures price of standard 99.5% pure gold bullion delivered at MCX vaults in India.",
            "why_it_matters": "Gold is India's second-largest import item after crude oil. In rural and semi-urban India, gold jewelry serves as the primary unorganized store of savings and collateral for emergency credit.",
            "contributing_factors": [
                "Global spot gold prices in USD (COMEX benchmark)",
                "USD/INR exchange rate and customs import tariffs",
                "Global real interest rates: lower US real yields increase the appeal of non-yielding gold",
                "Seasonal festive (Diwali) and wedding jewellery consumption demand"
            ],
            "transmission_channels": [
                "High gold prices expand household net worth and gold-loan borrowing limits via NBFCs",
                "Spikes in gold imports widen India's merchandise trade deficit, pressuring current account",
                "Duty reduction structurally redirected unofficial grey-market imports into legitimate customs channels"
            ],
            "historical_evidence": [
                "2013 CAD crisis: India imposed 10% duty and 80:20 rule to suppress gold import volume",
                "2020 Pandemic: Gold loans grew 65% YoY as MSMEs leveraged family gold for working capital"
            ],
            "potential_implications": [
                "Sustained gold imports at elevated prices could swell the quarterly trade deficit",
                "Strong collateral buffer protects retail non-banking financial company (NBFC) balance sheets"
            ]
        },
        "layer3": {
            "data_sources": ["Multi Commodity Exchange of India (MCX)", "World Gold Council", "RBI"],
            "data_frequency": "Continuous futures trading (09:00 - 23:30/23:55 IST)",
            "historical_coverage": "2003 (MCX inception) to present",
            "methodology": "MCX futures continuous front-month contract price per 10 grams, ex-Ahmedabad/Mumbai vaults.",
            "statistical_limitations": [
                "Domestic price includes landed customs tariffs, agriculture infrastructure cess, and 3% local GST",
                "Domestic premium/discount fluctuates based on physical dealer liquidity"
            ],
            "uncertainty_and_reliability": "Official exchange settlement price.",
            "epistemic_status": "Illustrative benchmark in demo mode."
        }
    },
    "crude": {
        "id": "crude",
        "name": "Brent Crude Oil",
        "ticker": "BZ=F",
        "category": "Commodities",
        "current_price": 74.20,
        "unit": "USD per barrel",
        "change_points": 0.88,
        "change_percent": 1.20,
        "direction": "up",
        "last_updated": CURRENT_ISO,
        "data_source": "Intercontinental Exchange (ICE) / Ministry of Petroleum (PPAC)",
        "data_status": "DEMO DATA",
        "data_status_label": DEMO_DISCLAIMER,
        "macro_link": "The single most critical external vulnerability for India. India imports ~85% of its crude oil needs; oil price shifts ripple into trade deficits, fiscal subsidies, and transport CPI.",
        "valuation": {
            "high_52w": 92.40,
            "low_52w": 68.60,
            "volume": "1.2 M contracts daily",
            "turnover": "Global Benchmark"
        },
        "layer2": {
            "what_is_happening": "Brent crude is trading around $74/bbl as sluggish global manufacturing demand offsets OPEC+ voluntary supply curtailments and Middle East geopolitical risk premiums.",
            "what_it_measures": "Global international price benchmark for light sweet North Sea crude oil, benchmark for two-thirds of international crude contracts.",
            "why_it_matters": "A $10/bbl change in crude prices shifts India's annual import bill by ~$12.5 Billion, widens the Current Account Deficit by ~0.35% of GDP, and impacts headline inflation by 30-40 bps.",
            "contributing_factors": [
                "OPEC+ production quotas and spare production capacity",
                "United States shale oil production rates (record 13.4M bpd)",
                "Chinese industrial demand and global electric vehicle adoption rate",
                "Discounts on Urals crude negotiated by Indian public and private refiners"
            ],
            "transmission_channels": [
                "Direct pass-through into domestic petrol, diesel, and ATF retail rates",
                "Input cost inflation for fertilizers, synthetic textiles, paints, and plastics",
                "External trade balance expansion triggers Rupee depreciation pressure"
            ],
            "historical_evidence": [
                "2008 Oil Spike ($147/bbl): Ballooned Indian oil bonds and fiscal deficit",
                "2014-2016 Oil Crash ($28/bbl): Transformed India's twin deficits and allowed government to hike central excise duty"
            ],
            "potential_implications": [
                "Crude below $75/bbl provides breathing room for RBI monetary policy easing",
                "Refining margins of domestic state-run OMCs (IOCL, BPCL, HPCL) remain profitable"
            ]
        },
        "layer3": {
            "data_sources": ["Intercontinental Exchange (ICE)", "Petroleum Planning & Analysis Cell (PPAC, GoI)"],
            "data_frequency": "Continuous electronic trading (24-hour global trading)",
            "historical_coverage": "1988 to present",
            "methodology": "ICE Brent Futures front-month closing settlement.",
            "statistical_limitations": [
                "The actual Indian Crude Basket (sour Oman/Dubai blend + sweet Brent) trades at a slight discount to pure Brent",
                "Freight, shipping insurance, and refinery yield spreads can alter actual landed refinery cost"
            ],
            "uncertainty_and_reliability": "Official global benchmark price.",
            "epistemic_status": "Illustrative benchmark in demo mode."
        }
    }
}

GLOBAL_BENCHMARKS = [
    {"name": "S&P 500 (US)", "value": "5,720.40", "change": "+0.45%", "region": "United States", "pe": "26.4"},
    {"name": "NASDAQ 100 (US)", "value": "19,880.20", "change": "+0.58%", "region": "United States", "pe": "31.2"},
    {"name": "FTSE 100 (UK)", "value": "8,280.10", "change": "+0.18%", "region": "Europe", "pe": "14.1"},
    {"name": "Nikkei 225 (Japan)", "value": "38,620.50", "change": "+1.10%", "region": "Asia-Pacific", "pe": "21.0"}
]

TRANSMISSION_CHANNELS = [
    {
        "id": "rate_transmission",
        "title": "RBI Policy Rates → Bond Yields → Borrowing Costs",
        "chain_summary": "Policy repo rate changes propagate along the yield curve to alter lending rates and investment.",
        "trigger_asset": "RBI Policy Repo Rate (6.50%)",
        "target_variable": "Bank Lending Rates (MCLR/EBLR) & Corporate Capex",
        "stages": [
            {"stage": "1. Policy Action", "detail": "RBI Monetary Policy Committee (MPC) sets the benchmark Repo Rate and systemic liquidity stance."},
            {"stage": "2. Money Market & G-Sec", "detail": "Call money, 91D T-Bill, and G-Sec yields adjust immediately to the expected interest path."},
            {"stage": "3. Commercial Banks", "detail": "Banks recalibrate Marginal Cost of Funds Based Lending Rate (MCLR) and External Benchmark Lending Rate (EBLR)."},
            {"stage": "4. Real Economy Capex", "detail": "Corporate borrowing costs alter internal rate of return (IRR) hurdle rates, accelerating or delaying capital expansion."}
        ],
        "mechanism_type": "Established Economic Mechanism",
        "theoretical_foundation": "Monetary Economics Interest Rate Channel (Keynesian and Neo-Wicksellian monetary transmission through real cost of capital).",
        "empirical_caveats": "Transmission is asymmetric: lending rates adjust faster during rate hike cycles than rate cutting cycles due to rigid term deposit rates.",
        "key_indicators": ["Policy Repo Rate", "10-Year G-Sec", "MCLR", "Non-Food Bank Credit YoY"]
    },
    {
        "id": "oil_transmission",
        "title": "Crude Oil Prices → Import Bill → Inflation",
        "chain_summary": "Global oil spikes expand India's trade deficit and pass through into transport and manufacturing CPI.",
        "trigger_asset": "Brent Crude Oil ($74.20/bbl)",
        "target_variable": "Headline CPI Inflation & Trade Deficit",
        "stages": [
            {"stage": "1. Global Price Shift", "detail": "OPEC+ decisions or geopolitical conflict moves international crude benchmarks."},
            {"stage": "2. Dollar Outflow", "detail": "Oil marketing companies purchase dollars to pay foreign refiners, widening the monthly merchandise trade deficit."},
            {"stage": "3. Domestic Fuel & Inputs", "detail": "Direct pass-through into transport fuels, bitumen, polymers, and synthetic chemical inputs."},
            {"stage": "4. Second-Round Pass-Through", "detail": "Logistics and freight rate hikes push up vegetable, food item, and industrial goods prices in CPI."}
        ],
        "mechanism_type": "Established Economic Mechanism",
        "theoretical_foundation": "Supply-Side Cost-Push Inflation & Balance of Payments Accounting Identity (X - M).",
        "empirical_caveats": "Government excise duty adjustments and strategic petroleum reserves can temporarily cushion consumer retail price transmission.",
        "key_indicators": ["Brent Crude", "Oil Import Bill", "Fuel & Light CPI", "Headline CPI"]
    },
    {
        "id": "currency_transmission",
        "title": "USD/INR Depreciation → Import Costs → Current Account Pressures",
        "chain_summary": "Weaker rupee elevates landed import costs, swelling the current account deficit (CAD).",
        "trigger_asset": "USD / INR (83.82)",
        "target_variable": "Current Account Deficit (CAD) & Imported Inflation",
        "stages": [
            {"stage": "1. External Dollar Strength", "detail": "Higher US Treasury yields strengthen the Dollar Index (DXY) against emerging market currencies."},
            {"stage": "2. Landed Cost Escalation", "detail": "Dollar-denominated imports of crude, edible oils, fertilizer, and electronics cost more in Rupee terms."},
            {"stage": "3. Trade Deficit Expansion", "detail": "Merchandise import bill expands faster than export value, increasing net foreign exchange demand."},
            {"stage": "4. Macro Stabilization", "detail": "RBI steps in with spot and forward market dollar sales to contain speculative excess volatility."}
        ],
        "mechanism_type": "Established Economic Mechanism",
        "theoretical_foundation": "Purchasing Power Parity (PPP) & Marshall-Lerner Condition in foreign trade elasticity.",
        "empirical_caveats": "High services exports ($340B) and steady remittances ($125B) partially offset merchandise trade deficits, softening CAD pressure.",
        "key_indicators": ["USD/INR", "Merchandise Trade Deficit", "CAD as % of GDP", "RBI FX Reserves"]
    },
    {
        "id": "bond_transmission",
        "title": "Government Bond Yields → Sovereign Borrowing Costs",
        "chain_summary": "Secondary market yield shifts dictate the coupon cost of fresh sovereign debt issuances.",
        "trigger_asset": "10-Year Benchmark G-Sec (6.86%)",
        "target_variable": "Union Budget Interest Payments & Fiscal Flexibility",
        "stages": [
            {"stage": "1. Market Yield Pricing", "detail": "Auction demand and FPI debt flows determine secondary market 10-year G-Sec yield."},
            {"stage": "2. Primary Auction Cutoff", "detail": "RBI accepts competitive bids at or near prevailing secondary yield levels for new tranches."},
            {"stage": "3. Debt Servicing Burden", "detail": "Interest payments consume a significant share of central revenue receipts (currently ~24% of budget)."},
            {"stage": "4. Fiscal Space Impact", "detail": "Every 10 bps drop in average borrowing cost saves thousands of crores in public interest expenses over time."}
        ],
        "mechanism_type": "Established Economic Mechanism",
        "theoretical_foundation": "Sovereign Debt Sustainability Framework (Domar Debt Condition: g - r > 0).",
        "empirical_caveats": "Weighted average maturity of Indian sovereign debt is ~12.5 years, meaning secondary yield shifts affect fresh issuances gradually.",
        "key_indicators": ["10Y G-Sec Yield", "Gross Market Borrowing", "Interest Payments / Revenue", "Fiscal Deficit"]
    },
    {
        "id": "global_transmission",
        "title": "Global Interest Rates → Foreign Capital Flows → Indian Markets",
        "chain_summary": "Federal Reserve policy shifts alter cross-border portfolio allocation between US assets and Indian equities.",
        "trigger_asset": "US Federal Funds Rate & 10Y US Treasury",
        "target_variable": "Foreign Portfolio Investment (FPI) & Equity Valuation Multiples",
        "stages": [
            {"stage": "1. Fed Rate Policy", "detail": "US Fed adjusts policy rate; 10Y US Treasury yield rises or falls, altering the global risk-free rate."},
            {"stage": "2. Interest Rate Differential", "detail": "The spread between Indian and US yields widens or narrows, adjusting the carry trade appeal."},
            {"stage": "3. FPI Inflow/Outflow", "detail": "Global hedge funds and sovereign funds reallocate capital across emerging and developed markets."},
            {"stage": "4. Index Multiple Adjustment", "detail": "FPI selling exerts pressure on mega-cap NIFTY heavyweights; domestic DIIs absorb liquidity."}
        ],
        "mechanism_type": "Established Economic Mechanism & Empirical Correlation",
        "theoretical_foundation": "Mundell-Fleming Trilemma & International Capital Asset Pricing Model (ICAPM).",
        "empirical_caveats": "Strong domestic mutual fund SIP inflows (₹24,500 Cr/month) have significantly reduced Indian market vulnerability to foreign pullouts.",
        "key_indicators": ["US 10Y Yield", "FPI Net Inflows", "NIFTY 50 Valuation", "USD/INR"]
    }
]

MARKET_INTELLIGENCE = [
    {
        "category": "Equity Markets",
        "title": "Corporate Profitability, Retail Financialization & Enterprise Capex",
        "primary_instruments": ["NIFTY 50", "BSE SENSEX", "NIFTY Bank"],
        "macro_relevance": "Equities aggregate expectations of corporate earnings, private investment cycles, and consumer spending. Over the past decade, Indian equity markets have transformed from foreign-dominated trading into deeply domestic retail-investor supported capital pools.",
        "current_regime": "Structural expansion supported by financialization of household savings, steady corporate return on equity (ROE ~15%), and infrastructure capital expenditure by public sector.",
        "key_risks": [
            "High valuation multiples compared to historical 10-year medians",
            "Slowdown in mass rural consumption impacting fast-moving consumer goods (FMCG)",
            "Global geopolitical disruptions affecting export-heavy IT and chemical segments"
        ],
        "policy_sensitivity": "High sensitivity to RBI systemic liquidity, corporate tax policy, and capital gains tax structure."
    },
    {
        "category": "Currency Markets",
        "title": "External Sector Stability, FX Reserves & Rupee Anchoring",
        "primary_instruments": ["USD / INR", "EUR / INR", "GBP / INR"],
        "macro_relevance": "Exchange rates dictate the terms of trade, import bill affordability, and external financial stability. A predictable, low-volatility currency regime encourages foreign direct investment and prevents unhedged corporate debt distress.",
        "current_regime": "Managed stability anchored by RBI active two-way market presence and record foreign exchange reserves exceeding $680 Billion.",
        "key_risks": [
            "Broad-based US Dollar Index (DXY) strength on delayed US rate cuts",
            "Sharp increase in global crude oil and liquefied natural gas (LNG) prices",
            "Merchandise trade deficit widening during seasonal festive import surges"
        ],
        "policy_sensitivity": "Directly influenced by RBI forward book interventions, offshore NDF operations, and bilateral local-currency trade settlement agreements."
    },
    {
        "category": "Government Bonds",
        "title": "Sovereign Debt Issuance, Yield Curve Dynamics & Term Premia",
        "primary_instruments": ["10-Year Benchmark G-Sec", "5-Year G-Sec", "91-Day T-Bill"],
        "macro_relevance": "The sovereign yield curve forms the fundamental discount benchmark for all capital allocation in India. Low and predictable yields lower public debt servicing costs, creating fiscal space for capital infrastructure.",
        "current_regime": "Constructive softening driven by central government fiscal discipline (deficit trending towards 4.5% of GDP by FY26) and global bond index inclusion inflows.",
        "key_risks": [
            "Supply digestion pressure from substantial annual central and state market borrowing",
            "Inflation resurgence driven by climate-induced food price shocks",
            "US Treasury yield volatility spilling into emerging market local sovereign debt"
        ],
        "policy_sensitivity": "Exquisitely sensitive to RBI liquidity operations (OPE/OMR, VRR/VRRR), statutory liquidity ratio (SLR) requirements, and Union Budget borrowing calendars."
    },
    {
        "category": "Commodities",
        "title": "Energy Security, Metal Input Costs & Precious Metal Collateral",
        "primary_instruments": ["Brent Crude Oil", "Gold (MCX)", "Silver", "Natural Gas"],
        "macro_relevance": "As a major net commodity importer, global energy and raw material price shifts determine India's terms of trade, wholesale producer price inflation (WPI), and household savings allocations.",
        "current_regime": "Brent crude range-bound near $70-$80/bbl providing macroeconomic stability; gold at record highs post-customs duty reduction.",
        "key_risks": [
            "Middle East supply route disruptions and shipping insurance surges",
            "Chinese stimulus package triggering base metals (copper, aluminum) inflation",
            "Monsoon volatility impacting agricultural commodity spot prices"
        ],
        "policy_sensitivity": "Regulated via central import customs tariffs, windfall taxes on domestic oil producers, and retail fuel price price-smoothing policies."
    },
    {
        "category": "Interest Rates",
        "title": "Monetary Policy Transmission, Interbank Liquidity & Credit Spreads",
        "primary_instruments": ["Policy Repo Rate", "Marginal Standing Facility (MSF)", "TREPS / Call Rate"],
        "macro_relevance": "Interest rates represent the price of money across time. They balance the trade-off between price stability (4% CPI inflation target) and economic expansion (7%+ real GDP growth).",
        "current_regime": "Policy repo rate held at 6.50% with an actively managed liquidity stance ensuring overnight interbank rates trade near the repo anchor.",
        "key_risks": [
            "Sticky food inflation preventing timely transition to monetary policy easing",
            "Deposit rate competition among commercial banks raising blended cost of funds",
            "Global central bank divergence complicating domestic interest rate policy"
        ],
        "policy_sensitivity": "Determined by the six-member RBI Monetary Policy Committee (MPC) with statutory mandate under the RBI Act."
    }
]
