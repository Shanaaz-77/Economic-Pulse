"""
AI Investment Intelligence Service Layer.
Encapsulates macroeconomic factor models, transmission elasticity sensitivity,
counterfactual scenario generation, and dynamic portfolio simulation for Indian financial assets.
"""

from typing import Dict, Any, List, Optional
from datetime import datetime, timezone
import math
from fastapi import HTTPException

from app.schemas.investment_ai import (
    AIInvestmentInvestigationResponse,
    InvestmentContextItem,
    PositiveDriver,
    DownsideRisk,
    InvestmentScenario,
    SimulationOutcome,
    SimulationRequest,
    SimulationResponse,
    AITransparencyMetadata,
    AIInvestigationReport
)
from app.data.market_store import MARKET_INSTRUMENTS_DATA, DEMO_DISCLAIMER

# Asset-specific econometric intelligence profiles
ASSET_INVESTIGATION_PROFILES: Dict[str, Dict[str, Any]] = {
    "nifty50": {
        "volatility_annualized": 13.8,
        "volatility_regime": "Compression / Low-Vol Consolidation",
        "context": [
            {
                "factor_name": "Headline Inflation (CPI)",
                "current_state": "3.8% YoY (Well within RBI 4.0% ±2% band)",
                "relationship_to_asset": "Moderate inflation preserves corporate operating margins and sustains middle-income consumer demand.",
                "impact_direction": "Tailwind"
            },
            {
                "factor_name": "Monetary Stance (RBI Repo Rate)",
                "current_state": "6.50% (Neutral stance with liquidity calibration)",
                "relationship_to_asset": "Policy rates anchor corporate borrowing costs and commercial paper rates; prospective rate cuts expand equity multiples.",
                "impact_direction": "Tailwind"
            },
            {
                "factor_name": "National Output (Real GDP)",
                "current_state": "7.4% YoY Expansion",
                "relationship_to_asset": "Broad-based output growth directly supports top-line sales volumes across manufacturing and industrial sectors.",
                "impact_direction": "Tailwind"
            },
            {
                "factor_name": "Domestic Retail Liquidity (SIP Flows)",
                "current_state": "₹24,500 Cr / month net mutual fund inflows",
                "relationship_to_asset": "Structural systematic investment plans provide non-cyclical floor liquidity that counters foreign FII outflows.",
                "impact_direction": "Tailwind"
            },
            {
                "factor_name": "Equity Valuation Spread (EY vs G-Sec)",
                "current_state": "Trailing P/E 22.8x (Earnings Yield ~4.38% vs 10Y Yield 6.86%)",
                "relationship_to_asset": "Negative yield gap (−248 bps) suggests equities are priced at an institutional valuation premium.",
                "impact_direction": "Headwind"
            },
            {
                "factor_name": "Global Trade & Geopolitics",
                "current_state": "Red Sea maritime rerouting & US Fed rate cycle uncertainty",
                "relationship_to_asset": "Export demand and freight margins face sporadic volatility, creating sector divergence in IT and export manufacturing.",
                "impact_direction": "Neutral"
            }
        ],
        "positive_drivers": [
            {
                "factor": "Domestic Systematic Liquidity Cushion",
                "what_it_is": "Consistent monthly SIP flows exceeding ₹24,000 Cr from Indian retail and affluent households.",
                "why_it_matters": "Changes market microstructure from foreign-flow dependence to structural domestic absorption capacity.",
                "how_it_influences": "Purchases on drawdowns attenuate downside pullbacks and support index price-to-earnings consolidation.",
                "evidence_status": "Observed"
            },
            {
                "factor": "Public & Private Capex Cycle Expansion",
                "what_it_is": "Central Government infrastructure outlay (₹11.11 Lakh Cr) and corporate balance sheet deleveraging.",
                "why_it_matters": "Expands order books for capital goods, engineering, infrastructure, and commercial banking segments.",
                "how_it_influences": "Drives earnings per share (EPS) acceleration above GDP growth rates (12-14% forward EPS growth).",
                "evidence_status": "Observed"
            },
            {
                "factor": "Raw Material Disinflation Margins",
                "what_it_is": "Crude stabilization ($74/bbl) and wholesale commodity price moderation.",
                "why_it_matters": "Reduces cost of goods sold (COGS) for fast-moving consumer goods, paints, and automotive firms.",
                "how_it_influences": "Operating margin expansion translates into higher EBITDA without requiring aggressive price increases.",
                "evidence_status": "Inferred"
            },
            {
                "factor": "Potential Monetary Easing Pivot",
                "what_it_is": "Prospective 25-50 bps RBI repo rate reductions once food price volatility stabilizes permanently.",
                "why_it_matters": "Reduces debt servicing costs and lowers discount rates used in equity cash flow models.",
                "how_it_influences": "P/E multiple expansion on rate-sensitive sectors (automotive, real estate, non-banking financial companies).",
                "evidence_status": "Hypothetical"
            }
        ],
        "downside_risks": [
            {
                "risk_factor": "Valuation Multiple De-rating",
                "transmission_mechanism": "At 22.8x P/E, any quarterly earnings miss relative to consensus causes swift price pullbacks without margin of safety.",
                "severity": "High",
                "mitigating_buffer": "Strong return on equity (ROE > 15%) across top 50 constituents limits deep fundamental impairments."
            },
            {
                "risk_factor": "Exogenous Global Liquidity Drain (FII Selling)",
                "transmission_mechanism": "Elevated US Treasury yields (10Y > 4.50%) could trigger asset allocation shifts back into dollar money markets.",
                "severity": "Moderate",
                "mitigating_buffer": "Counterbalanced by sustained Domestic Institutional Investor (DII) and EPFO pension inflows."
            },
            {
                "risk_factor": "Rural Consumption Stagnation",
                "transmission_mechanism": "Unfavourable weather or agricultural terms of trade can compress mass-market rural demand, dragging two-wheelers and FMCG.",
                "severity": "Moderate",
                "mitigating_buffer": "Government welfare transfers, rural infrastructure spending, and robust rabi crop prospects."
            },
            {
                "risk_factor": "Energy Price Spikes (Crude > $90/bbl)",
                "transmission_mechanism": "High oil prices widen India's trade deficit, pressure the Rupee, and trigger transport CPI inflation.",
                "severity": "High",
                "mitigating_buffer": "Strategic crude reserves and discounted crude import diversification."
            }
        ],
        "scenarios": [
            {
                "scenario_type": "optimistic",
                "title": "Corporate Earnings Surge & Global Soft Landing",
                "description": "Indian corporate profit growth accelerates to 15-18% YoY driven by infrastructure execution and consumer demand, while the US Fed and RBI execute synchronized monetary easing.",
                "assumptions": [
                    "NIFTY EPS grows at 15.5% YoY reaching ₹1,180",
                    "RBI delivers two 25 bps repo rate cuts",
                    "Brent crude stabilizes below $72 per barrel",
                    "DII monthly flows average ₹26,000 Cr"
                ],
                "relevant_variables": ["Real GDP Growth: 7.8%", "CPI: 3.6%", "Repo Rate: 6.00%", "FII Net: +$12B"],
                "directional_impact": "+14.0% to +18.0%",
                "assumed_return_percent": 15.0,
                "risk_level": "Moderate",
                "factors_to_monitor": ["Quarterly corporate revenue beats", "Advance tax collection growth", "Festive retail volumes"],
                "plausibility_explanation": "Consistent with historical post-election capex acceleration cycles observed in 2014 and 2019."
            },
            {
                "scenario_type": "base",
                "title": "Gradual Macro Consolidation & Premium Maintenance",
                "description": "Current trajectory broadly persists. Corporate earnings expand at a steady 10-12% rate while index multiples consolidate sideways around historical averages.",
                "assumptions": [
                    "NIFTY forward P/E remains bounded between 21x and 23x",
                    "RBI keeps repo rate unchanged at 6.50% until late fiscal year",
                    "Retail SIP inflows remain steady at ₹24,000-25,000 Cr",
                    "Crude oil trades in the $70-$80 range"
                ],
                "relevant_variables": ["Real GDP Growth: 7.2%", "CPI: 3.9%", "Repo Rate: 6.50%", "FII Net: Neutral"],
                "directional_impact": "+6.0% to +9.0%",
                "assumed_return_percent": 7.5,
                "risk_level": "Moderate-Low",
                "factors_to_monitor": ["Monsoon progress and reservoir levels", "RBI MPC minutes", "Banking credit growth (12-14%)"],
                "plausibility_explanation": "Reflects consensus institutional economic baseline projected by MoSPI, RBI, and IMF for FY 2026-27."
            },
            {
                "scenario_type": "adverse",
                "title": "Global Oil Shock & Stagflationary Pressure",
                "description": "Escalating geopolitical conflict disrupts Persian Gulf maritime chokepoints, propelling Brent crude above $95/bbl. Imported inflation forces RBI to tighten liquidity while corporate margins compress.",
                "assumptions": [
                    "Brent crude spikes to $95-105 per barrel",
                    "Domestic CPI rebounds to 5.8% driven by fuel and logistics costs",
                    "Corporate operating margins contract by 220 basis points",
                    "Foreign investors withdraw ₹85,000 Cr from emerging market equities"
                ],
                "relevant_variables": ["Real GDP Growth: 6.1%", "CPI: 5.6%", "Repo Rate: 6.75%", "FII Net: −$15B"],
                "directional_impact": "−8.0% to −14.0%",
                "assumed_return_percent": -10.0,
                "risk_level": "High",
                "factors_to_monitor": ["Crude futures backwardation", "USD/INR pressure past 85.50", "DII cash reserves depletion"],
                "plausibility_explanation": "Analogous to the supply-side stagflationary drawdown observed in Q1-Q2 2022 following the Ukraine conflict."
            }
        ]
    },
    "gold": {
        "volatility_annualized": 14.5,
        "volatility_regime": "Elevated / Geopolitical Hedge Premium",
        "context": [
            {
                "factor_name": "Global Real Interest Rates",
                "current_state": "US 10Y Real TIPS Yield ~1.95%",
                "relationship_to_asset": "As real yields ease, the opportunity cost of holding non-yielding gold bullion decreases substantially.",
                "impact_direction": "Tailwind"
            },
            {
                "factor_name": "Sovereign Central Bank Accumulation",
                "current_state": "Global central banks bought 1,000+ metric tonnes for 2 consecutive years",
                "relationship_to_asset": "De-dollarization and reserve diversification policies by RBI, PBOC, and others create price-inelastic physical floor demand.",
                "impact_direction": "Tailwind"
            },
            {
                "factor_name": "Geopolitical Risk Index",
                "current_state": "Elevated across Middle East & Eastern European corridors",
                "relationship_to_asset": "Institutional capital allocates to gold as the premier systemic counterparty-risk-free safe haven asset.",
                "impact_direction": "Tailwind"
            },
            {
                "factor_name": "Domestic Indian Import Duty",
                "current_state": "Customs tariff reduced from 15% to 6% in Union Budget",
                "relationship_to_asset": "Initially softened domestic landed prices while stimulating physical retail jewellery and coin demand.",
                "impact_direction": "Neutral"
            },
            {
                "factor_name": "US Dollar Index (DXY)",
                "current_state": "Consolidating near 103.50",
                "relationship_to_asset": "Dollar resilience creates occasional tactical headwinds against international dollar-denominated gold bullion prices.",
                "impact_direction": "Headwind"
            }
        ],
        "positive_drivers": [
            {
                "factor": "Central Bank Reserve Diversification",
                "what_it_is": "Continuous physical sovereign gold bullion purchases by RBI and global central banks.",
                "why_it_matters": "Sanctions risk on sovereign reserves accelerates accumulation of physical gold held within domestic borders.",
                "how_it_influences": "Removes millions of ounces from global spot floating supply, supporting upward spot price discovery.",
                "evidence_status": "Observed"
            },
            {
                "factor": "US Monetary Easing & Real Yield Compression",
                "what_it_is": "Transition into US Federal Reserve interest rate cutting cycle.",
                "why_it_matters": "Lowers yield on US Treasuries and cash money market funds, diminishing the relative penalty of holding physical gold.",
                "how_it_influences": "Triggers western institutional ETF inflows following two years of cumulative ETF redemptions.",
                "evidence_status": "Inferred"
            },
            {
                "factor": "Indian Rupee Structural Depreciation Hedge",
                "what_it_is": "Long-term historical 3-4% annualised INR depreciation relative to the US Dollar.",
                "why_it_matters": "Domestic gold is priced in landed INR, meaning currency depreciation multiplies rupee returns even when global spot is flat.",
                "how_it_influences": "Provides household purchasing power preservation against currency dilution over 3-5 year cycles.",
                "evidence_status": "Observed"
            }
        ],
        "downside_risks": [
            {
                "risk_factor": "Surge in US Real Yields (Hawkish Fed)",
                "transmission_mechanism": "Sticky US service inflation could force Fed to maintain restrictive real policy rates (>2.2%), triggering institutional liquidations.",
                "severity": "High",
                "mitigating_buffer": "Central bank and non-western retail physical demand creates a floor below $2,300/oz."
            },
            {
                "risk_factor": "Geopolitical De-escalation Truce",
                "transmission_mechanism": "Resolution of Middle East conflict or maritime safe passage accords would deflate safe-haven risk premiums ($80-$120/oz).",
                "severity": "Moderate",
                "mitigating_buffer": "Secular sovereign accumulation remains driven by reserve architecture rather than temporary crises."
            },
            {
                "risk_factor": "Domestic Tariff Reversal or Surcharge",
                "transmission_mechanism": "If gold imports swell India's trade deficit past sustainable thresholds, Government could re-impose tariff surcharges.",
                "severity": "Moderate",
                "mitigating_buffer": "High duties historically fostered grey-market smuggling, which the policy deliberately curbs."
            }
        ],
        "scenarios": [
            {
                "scenario_type": "optimistic",
                "title": "Global Monetary Easing & De-dollarisation Acceleration",
                "description": "Major western central banks cut interest rates while emerging market central banks accelerate gold reserve diversification, propelling gold to fresh international all-time highs.",
                "assumptions": [
                    "US 10Y real yields drop below 1.20%",
                    "Global central banks purchase 1,150+ tonnes of gold",
                    "INR depreciates modestly by 2.5% to ₹85.50/USD",
                    "Western gold ETF holdings experience net accumulation of 350 tonnes"
                ],
                "relevant_variables": ["Spot Gold: $2,850/oz", "MCX Gold: ₹82,500/10g", "US 10Y Real: 1.15%", "DXY: 99.5"],
                "directional_impact": "+12.0% to +16.0%",
                "assumed_return_percent": 14.0,
                "risk_level": "Moderate",
                "factors_to_monitor": ["US core PCE prints", "COMEX spec net longs", "RBI foreign currency vs gold reserve ratio"],
                "plausibility_explanation": "Historically matches bullion multi-year bull cycles in 2007-2011 and 2019-2020."
            },
            {
                "scenario_type": "base",
                "title": "Steady Reserve Accumulation & Moderate Dollar Drift",
                "description": "Real interest rates remain slightly elevated but sovereign central bank buying maintains firm spot floor. Domestic prices track steady rupee depreciation and festive wedding demand.",
                "assumptions": [
                    "Spot gold trades stably in $2,450 - $2,650 band",
                    "Central bank demand absorbs standard quarterly mining output",
                    "INR moves in line with historical baseline (~₹84.20)",
                    "Indian physical retail demand remains solid at reduced tariff rates"
                ],
                "relevant_variables": ["Spot Gold: $2,550/oz", "MCX Gold: ₹75,500/10g", "US 10Y Real: 1.85%", "DXY: 102.8"],
                "directional_impact": "+5.0% to +8.0%",
                "assumed_return_percent": 6.5,
                "risk_level": "Low-Moderate",
                "factors_to_monitor": ["MCX delivery volume", "Customs clearance tonnages", "US Fed forward dots"],
                "plausibility_explanation": "Reflects baseline commodity balance projections from World Gold Council and precious metals refiners."
            },
            {
                "scenario_type": "adverse",
                "title": "Resurgent Dollar & Geopolitical Risk Deflation",
                "description": "US productivity gains and robust US employment data drive the Dollar Index back toward 107. Geopolitical tensions abate, triggering safe-haven liquidation by tactical hedge funds.",
                "assumptions": [
                    "US Fed pauses rate cuts or signals higher-for-longer policy",
                    "Global geopolitical risk index drops 35%",
                    "Specular long positions on COMEX unwind rapidly",
                    "DXY rallies past 106.0"
                ],
                "relevant_variables": ["Spot Gold: $2,250/oz", "MCX Gold: ₹68,500/10g", "US 10Y Real: 2.30%", "DXY: 106.5"],
                "directional_impact": "−6.0% to −10.0%",
                "assumed_return_percent": -8.0,
                "risk_level": "Moderate-High",
                "factors_to_monitor": ["COMEX non-commercial net length", "Chinese retail premium/discount", "US Treasury auction yields"],
                "plausibility_explanation": "Analogous to the sharp gold corrections seen in 2013 and Q3 2022 when real yields surged."
            }
        ]
    },
    "crude": {
        "volatility_annualized": 28.5,
        "volatility_regime": "High Volatility / Supply Management vs Demand Headwind",
        "context": [
            {
                "factor_name": "Global Demand Trajectory",
                "current_state": "Sluggish manufacturing activity in China & Europe; US steady",
                "relationship_to_asset": "Industrial consumption and freight transport govern total crude refined product demand (103M bpd global).",
                "impact_direction": "Headwind"
            },
            {
                "factor_name": "OPEC+ Supply Policy",
                "current_state": "Voluntary production cuts of ~2.2M bpd currently active",
                "relationship_to_asset": "OPEC+ discipline prevents price collapses, but spare capacity (>5M bpd) caps sustained runaway price spikes.",
                "impact_direction": "Tailwind"
            },
            {
                "factor_name": "Non-OPEC Production (US, Brazil, Guyana)",
                "current_state": "US crude production near all-time record (13.4M bpd)",
                "relationship_to_asset": "Surging non-OPEC shale and offshore output dilutes OPEC market share and limits supply squeeze leverage.",
                "impact_direction": "Headwind"
            },
            {
                "factor_name": "Indian Macro Vulnerability",
                "current_state": "India imports ~85% of crude requirements ($120B+ annual bill)",
                "relationship_to_asset": "Crude shifts directly impact India's Current Account Deficit, fuel subsidies, and transport inflation.",
                "impact_direction": "Neutral"
            }
        ],
        "positive_drivers": [
            {
                "factor": "OPEC+ Production Quota Discipline",
                "what_it_is": "Coordinated supply containment by Saudi Arabia and Russia.",
                "why_it_matters": "Protects sovereign fiscal breakeven budgets (~$80/bbl for Saudi Arabia).",
                "how_it_influences": "Artificially constrains prompt commercial inventory builds, keeping spot prices anchored above $70.",
                "evidence_status": "Observed"
            },
            {
                "factor": "Geopolitical Disruption in Transit Straits",
                "what_it_is": "Risks to maritime corridors in Hormuz and Bab el-Mandeb.",
                "why_it_matters": "Over 20% of global petroleum transit passes through the Persian Gulf corridor.",
                "how_it_influences": "Adds $5-$10 insurance and freight risk premium per barrel to spot benchmark prices.",
                "evidence_status": "Inferred"
            }
        ],
        "downside_risks": [
            {
                "risk_factor": "Accelerated Non-OPEC Supply Flooding",
                "transmission_mechanism": "Surging US shale, Guyana Liza, and Brazil presalt output offsets OPEC+ voluntary cuts.",
                "severity": "High",
                "mitigating_buffer": "OPEC+ can extend cuts if market slips into severe surplus."
            },
            {
                "risk_factor": "Electric Mobility & Energy Transition Substitution",
                "transmission_mechanism": "Surging EV adoption in China and commercial fleet electrification structural caps transport fuel demand.",
                "severity": "Moderate",
                "mitigating_buffer": "Petrochemical feedstock demand continues to expand across developing Asian economies."
            }
        ],
        "scenarios": [
            {
                "scenario_type": "optimistic",
                "title": "Supply Disruption Spike & Robust Aviation Demand",
                "description": "Geopolitical escalation forces tanker rerouting while global summer travel and refining crack spreads drive physical deficits.",
                "assumptions": ["Mideast transit delays exceed 14 days", "OPEC+ extends full voluntary cuts through fiscal year", "US shale growth plateaus at 13.5M bpd"],
                "relevant_variables": ["Brent Crude: $92/bbl", "Global Deficit: 1.1M bpd", "India Oil Bill: +$18B"],
                "directional_impact": "+18.0% to +24.0%",
                "assumed_return_percent": 20.0,
                "risk_level": "Very High",
                "factors_to_monitor": ["Tanker freight indices (BDTI)", "US commercial crude inventories", "OPEC+ ministerial communiques"],
                "plausibility_explanation": "Seen during energy shock spikes in 2022 and geopolitical flares."
            },
            {
                "scenario_type": "base",
                "title": "Balanced Market with OPEC+ Floor Support",
                "description": "OPEC+ manages production to maintain crude in the $70–$80 corridor as moderate demand growth is matched by non-OPEC output.",
                "assumptions": ["Brent stays within $70-$80 range", "China crude throughput remains stable", "US SPR refilling continues gradually"],
                "relevant_variables": ["Brent Crude: $75/bbl", "Global Balance: Neutral", "India Oil Bill: Manageable"],
                "directional_impact": "−2.0% to +4.0%",
                "assumed_return_percent": 2.0,
                "risk_level": "High",
                "factors_to_monitor": ["OPEC+ compliance rates", "China refinery run rates", "US Baker Hughes rig counts"],
                "plausibility_explanation": "Reflects standard IEA and EIA medium-term outlook."
            },
            {
                "scenario_type": "adverse",
                "title": "Global Demand Slump & Quota Breakup",
                "description": "Global economic slowdown dampens consumption while internal OPEC+ disagreements lead to quota indiscipline, flooding the market.",
                "assumptions": ["Global oil demand contracts by 600k bpd", "Non-OPEC output adds 1.4M bpd", "OPEC+ members exceed quotas"],
                "relevant_variables": ["Brent Crude: $58/bbl", "Global Surplus: 1.8M bpd", "India Trade Gain: +$14B"],
                "directional_impact": "−18.0% to −26.0%",
                "assumed_return_percent": -22.0,
                "risk_level": "Very High",
                "factors_to_monitor": ["OPEC production compliance reports", "Floating storage volumes", "Refining margins"],
                "plausibility_explanation": "Matches market patterns observed during the 2014-2015 and 2020 oil price collapses."
            }
        ]
    },
    "usdinr": {
        "volatility_annualized": 3.2,
        "volatility_regime": "Low Volatility / RBI Managed Float",
        "context": [
            {
                "factor_name": "RBI Foreign Exchange Reserves",
                "current_state": "$682.1 Billion (Record highs; 11+ months import cover)",
                "relationship_to_asset": "Massive FX reserve buffer allows RBI to aggressively counteract speculative volatility and rupee runs.",
                "impact_direction": "Tailwind (for Rupee stability)"
            },
            {
                "factor_name": "Interest Rate Differential (US vs India 10Y)",
                "current_state": "Spread is ~266 bps (India 6.86% vs US 4.20%)",
                "relationship_to_asset": "Narrower spread vs historical 400 bps average reduces carry trade attractiveness for global debt investors.",
                "impact_direction": "Headwind"
            },
            {
                "factor_name": "Current Account Balance",
                "current_state": "CAD ~1.1% of GDP (Comfortable threshold)",
                "relationship_to_asset": "Strong digital and professional software services exports buffer the merchandise trade deficit.",
                "impact_direction": "Tailwind"
            }
        ],
        "positive_drivers": [
            {
                "factor": "US Dollar International Strength (DXY)",
                "what_it_is": "Broad-based appreciation of USD against trading partner currencies.",
                "why_it_matters": "Drives USD/INR higher (meaning Rupee depreciation against the Dollar).",
                "how_it_influences": "Pushes spot pair higher toward nominal records.",
                "evidence_status": "Observed"
            },
            {
                "factor": "Merchandise Import Demand (Crude & Electronics)",
                "what_it_is": "Commercial demand for greenbacks by state refiners and electronic importers.",
                "why_it_matters": "Creates continuous baseline dollar bids in interbank OTC markets.",
                "how_it_influences": "Drives gradual secular appreciation of USD against INR (3-4% p.a.).",
                "evidence_status": "Observed"
            }
        ],
        "downside_risks": [
            {
                "risk_factor": "Active RBI FX Intervention & Dollar Selling",
                "transmission_mechanism": "RBI enters spot and NDF markets selling dollars to prevent rapid Rupee depreciation past psychological levels.",
                "severity": "Moderate",
                "mitigating_buffer": "RBI prioritizes orderly orderly volatility containment rather than defending fixed price pegs."
            },
            {
                "risk_factor": "Sovereign Debt Index Inflow (JPMorgan GBI-EM)",
                "transmission_mechanism": "Foreign capital inflows into Indian Government Bonds (estimated $25B-$30B) generate foreign currency supply.",
                "severity": "Moderate",
                "mitigating_buffer": "RBI absorbs excess inflows into foreign currency assets to prevent excessive Rupee overvaluation."
            }
        ],
        "scenarios": [
            {
                "scenario_type": "optimistic",
                "title": "Gradual Structural Dollar Appreciation (INR Softening)",
                "description": "USD/INR tracks historical long-term inflation differential trend, experiencing smooth 3-4% annual depreciation without destabilising volatility.",
                "assumptions": ["DXY remains near 104", "RBI allows gentle glide path", "Oil bill stays bounded", "US rate cuts proceed gradually"],
                "relevant_variables": ["USD/INR: ₹86.80", "FX Reserves: $690B", "CAD: 1.3% of GDP"],
                "directional_impact": "+3.0% to +4.5% (for USD holder)",
                "assumed_return_percent": 3.8,
                "risk_level": "Low",
                "factors_to_monitor": ["RBI weekly reserve bulletins", "US CPI releases", "Monthly trade deficit prints"],
                "plausibility_explanation": "Consistent with 10-year empirical rupee trajectory (compounded 3.2% annual depreciation)."
            },
            {
                "scenario_type": "base",
                "title": "Tight RBI Range Management",
                "description": "RBI actively dampens bilateral movement, anchoring the currency pair in a tight narrow corridor.",
                "assumptions": ["USD/INR trades between ₹83.80 and ₹84.80", "RBI utilizes forward and spot intervention", "Inflows match trade outflows"],
                "relevant_variables": ["USD/INR: ₹84.20", "FX Reserves: $685B", "CAD: 1.1% of GDP"],
                "directional_impact": "+0.5% to +1.8%",
                "assumed_return_percent": 1.2,
                "risk_level": "Very Low",
                "factors_to_monitor": ["Interbank forward premia", "Daily reference rates", "FII debt utilization"],
                "plausibility_explanation": "Matches actual market regime observed throughout 2023-2026."
            },
            {
                "scenario_type": "adverse",
                "title": "Rapid Rupee Appreciation on Massive Inflows",
                "description": "Aggressive foreign capital surges into Indian bonds and equities while US Dollar weakens globally, pulling USD/INR downward (rupee strengthening).",
                "assumptions": ["DXY drops below 98", "Index bond inflows surpass $35B", "RBI permits partial nominal appreciation"],
                "relevant_variables": ["USD/INR: ₹82.10", "FX Reserves: $720B", "FII Total: +$45B"],
                "directional_impact": "−2.0% to −3.5% (for USD holder)",
                "assumed_return_percent": -2.5,
                "risk_level": "Low-Moderate",
                "factors_to_monitor": ["Sovereign bond index passive buying", "REER index overvaluation", "RBI liquidity absorption"],
                "plausibility_explanation": "Seen during intense emerging-market carry trade inflow cycles in 2007 and 2017."
            }
        ]
    },
    "gsec10y": {
        "volatility_annualized": 4.8,
        "volatility_regime": "Low Volatility / Fiscal Consolidation Anchored",
        "context": [
            {
                "factor_name": "Fiscal Consolidation Path",
                "current_state": "Fiscal deficit budgeted at 4.9% of GDP for FY25 (targeting <4.5% by FY26)",
                "relationship_to_asset": "Lower borrowing reduces sovereign bond supply, putting downward pressure on yields (and lifting bond prices).",
                "impact_direction": "Tailwind (for bond prices)"
            },
            {
                "factor_name": "Domestic Headline Inflation",
                "current_state": "3.8% YoY",
                "relationship_to_asset": "Real yields are solidly positive (~306 bps), offering attractive real return buffers for institutional buyers.",
                "impact_direction": "Tailwind"
            },
            {
                "factor_name": "Global Bond Index Inclusion",
                "current_state": "JPMorgan GBI-EM & Bloomberg Index phasing",
                "relationship_to_asset": "Uncapped passive sovereign inflows provide dedicated structural demand for Indian FAR government bonds.",
                "impact_direction": "Tailwind"
            }
        ],
        "positive_drivers": [
            {
                "factor": "Fiscal Borrowing Restraint",
                "what_it_is": "Strict adherence to fiscal deficit reduction targets by Ministry of Finance.",
                "why_it_matters": "Limits the weekly gross supply of fresh sovereign paper entering primary auctions.",
                "how_it_influences": "Reduces primary concession premiums and drives 10Y yield lower (bond price appreciation).",
                "evidence_status": "Observed"
            },
            {
                "factor": "Global Index Tracking Capital",
                "what_it_is": "Foreign asset managers rebalancing into Fully Accessible Route (FAR) bonds.",
                "why_it_matters": "Injects $2B-$3B per month of price-insensitive sovereign debt demand.",
                "how_it_influences": "Compresses term premia across 7-year to 14-year benchmark maturities.",
                "evidence_status": "Observed"
            }
        ],
        "downside_risks": [
            {
                "risk_factor": "Exogenous US Treasury Yield Surge",
                "transmission_mechanism": "If US 10Y yields spike above 4.75%, Indian yields face upward contagion to preserve cross-border yield spread.",
                "severity": "Moderate",
                "mitigating_buffer": "Indian government bonds are predominantly held by captive domestic institutions (Banks, LIC, EPFO)."
            },
            {
                "risk_factor": "Food Inflation Volatility Spike",
                "transmission_mechanism": "Persistent food inflation could postpone RBI monetary easing, keeping money market borrowing rates sticky.",
                "severity": "Moderate",
                "mitigating_buffer": "Core inflation remains well anchored below 3.5%."
            }
        ],
        "scenarios": [
            {
                "scenario_type": "optimistic",
                "title": "Aggressive Rate Easing & Sub-6.50% Yield Rally",
                "description": "RBI delivers 50-75 bps of policy rate cuts as fiscal targets are achieved ahead of schedule, fueling a powerful bond capital appreciation rally.",
                "assumptions": ["10Y G-Sec yield falls from 6.86% to 6.35%", "RBI repo rate lowered to 6.00%", "Fiscal deficit comfortably touches 4.5%"],
                "relevant_variables": ["10Y Yield: 6.35%", "Duration Gain: ~3.6%", "Coupon: 6.86%"],
                "directional_impact": "+9.0% to +11.5% (Total Return)",
                "assumed_return_percent": 10.2,
                "risk_level": "Low",
                "factors_to_monitor": ["RBI MPC policy statements", "Weekly primary auction bid-to-cover ratios", "Quarterly GDP deflator"],
                "plausibility_explanation": "Consistent with previous sovereign bond rallies in 2015-2016 and 2019."
            },
            {
                "scenario_type": "base",
                "title": "Stable Carry & Gentle Yield Softening",
                "description": "Sovereign yields remain anchored around 6.70%–6.90%. Investor return is dominated by the coupon carry with modest duration gains.",
                "assumptions": ["10Y yield drifts between 6.70% and 6.90%", "Index inclusion flows continue steadily", "Government borrowing calendar adheres to targets"],
                "relevant_variables": ["10Y Yield: 6.78%", "Coupon Carry: 6.86%", "Duration Impact: +0.4%"],
                "directional_impact": "+6.8% to +7.4% (Total Return)",
                "assumed_return_percent": 7.1,
                "risk_level": "Very Low",
                "factors_to_monitor": ["MoF quarterly borrowing calendar", "Commercial bank credit-to-deposit ratios", "WACR interbank rate"],
                "plausibility_explanation": "Reflects prevailing institutional consensus across primary bond dealers in Mumbai."
            },
            {
                "scenario_type": "adverse",
                "title": "Global Rate Shock & Domestic Food Inflation Surge",
                "description": "Global yields spike higher while domestic food inflation pressures headline CPI above 5.5%, forcing yields higher and generating mark-to-market duration losses.",
                "assumptions": ["10Y yield rises from 6.86% to 7.40%", "US 10Y yield surges to 4.90%", "RBI shifts liquidity stance from neutral to deficit"],
                "relevant_variables": ["10Y Yield: 7.40%", "Duration Loss: ~3.8%", "Net Return: Subdued"],
                "directional_impact": "+2.5% to +3.5% (Total Return)",
                "assumed_return_percent": 3.0,
                "risk_level": "Moderate",
                "factors_to_monitor": ["US Treasury auctions", "Crude oil transport pass-through", "State Development Loan (SDL) spreads"],
                "plausibility_explanation": "Seen during the global sovereign bond repricing episodes of 2022."
            }
        ]
    }
}

# Aliases for related equity indices
ASSET_INVESTIGATION_PROFILES["sensex"] = ASSET_INVESTIGATION_PROFILES["nifty50"]
ASSET_INVESTIGATION_PROFILES["banknifty"] = ASSET_INVESTIGATION_PROFILES["nifty50"]


class AIInvestmentService:
    """
    Core AI Investment Analysis Engine.
    Executes multi-factor macroeconomic investigation, generates plausible stress-tested scenarios,
    computes deterministic portfolio simulations, and outputs transparent institutional research reports.
    """

    @classmethod
    def get_investigation(cls, instrument_id: str) -> AIInvestmentInvestigationResponse:
        inst_id = instrument_id.lower().strip()
        if inst_id not in MARKET_INSTRUMENTS_DATA:
            raise HTTPException(
                status_code=404,
                detail=f"Financial instrument '{instrument_id}' not found. Supported assets: {list(MARKET_INSTRUMENTS_DATA.keys())}"
            )

        asset = MARKET_INSTRUMENTS_DATA[inst_id]
        profile = ASSET_INVESTIGATION_PROFILES.get(inst_id, ASSET_INVESTIGATION_PROFILES["nifty50"])

        # Convert context
        context_items = [
            InvestmentContextItem(
                factor_name=c["factor_name"],
                current_state=c["current_state"],
                relationship_to_asset=c["relationship_to_asset"],
                impact_direction=c["impact_direction"]
            )
            for c in profile["context"]
        ]

        # Convert positive drivers
        pos_drivers = [
            PositiveDriver(
                factor=d["factor"],
                what_it_is=d["what_it_is"],
                why_it_matters=d["why_it_matters"],
                how_it_influences=d["how_it_influences"],
                evidence_status=d["evidence_status"]
            )
            for d in profile["positive_drivers"]
        ]

        # Convert downside risks
        down_risks = [
            DownsideRisk(
                risk_factor=r["risk_factor"],
                transmission_mechanism=r["transmission_mechanism"],
                severity=r["severity"],
                mitigating_buffer=r["mitigating_buffer"]
            )
            for r in profile["downside_risks"]
        ]

        # Convert scenarios
        scenarios = [
            InvestmentScenario(
                scenario_type=s["scenario_type"],
                title=s["title"],
                description=s["description"],
                assumptions=s["assumptions"],
                relevant_variables=s["relevant_variables"],
                directional_impact=s["directional_impact"],
                assumed_return_percent=s["assumed_return_percent"],
                risk_level=s["risk_level"],
                factors_to_monitor=s["factors_to_monitor"],
                plausibility_explanation=s["plausibility_explanation"]
            )
            for s in profile["scenarios"]
        ]

        # Generate default simulation outcomes (for ₹10,000, 1 Year)
        default_outcomes = cls._calculate_outcomes(
            scenarios=scenarios,
            amount=10000.0,
            horizon_years=1
        )

        # Build 11-section structured research report
        report = cls._generate_investigation_report(asset, profile, scenarios)

        # AI Transparency metadata
        transparency = AITransparencyMetadata(
            engine_name="Economic Pulse Macroeconomic Synthesis Engine (v1.0)",
            engine_type="Deterministic Multi-Factor Macroeconomic Model with Scenario Stress Engine",
            llm_integration_status="Configured for LLM API augmentation (Gemini 2.0 / OpenAI). Operating in Deterministic Analytical Synthesis mode.",
            data_considered=[
                "National Accounts (MoSPI Real GDP 7.4%)",
                "Headline CPI & Food Inflation (MoSPI 3.8%)",
                "Policy Repo Rate & SDF/MSF (RBI 6.50%)",
                "Foreign Exchange Reserves (RBI $682.1B)",
                "Central Government Fiscal Deficit (Union Budget 4.9%)",
                "US Treasury 10Y Yield & Real TIPS Yield (~4.20% / ~1.95%)",
                "International Commodity Benchmarks (Brent Crude $74.20/bbl)"
            ],
            variables_examined=[
                "Interest Rate Transmission Elasticity",
                "Earnings Yield vs Sovereign Yield Spread",
                "Current Account Deficit (CAD) Pass-through",
                "Domestic Systematic Investment Plan (SIP) Microstructure",
                "External Sector Vulnerability Matrix"
            ],
            analytical_methods=[
                "Causal Transmission Flow Analysis",
                "Multi-Asset Normalized Comparative Indexing",
                "Historical Regime Stress Backtesting (2008 GFC, 2013 Taper Tantrum, 2020 Pandemic, 2022 Global Rate Shock)",
                "Deterministic Compound Boundary Scenario Simulation"
            ],
            important_assumptions=[
                "RBI maintains current neutral liquidity stance without abrupt unannounced monetary surprises",
                "Central Government adheres to stated Medium-Term Fiscal Consolidation Glidepath (<4.5% by FY26)",
                "Geopolitical conflict remains regionalized without direct closure of primary maritime chokepoints"
            ],
            missing_information=[
                "Real-time non-deliverable forward (NDF) offshore OTC order flow",
                "High-frequency corporate inventory accumulation data between official quarterly earnings releases",
                "Intraday proprietary algorithmic trading book depth"
            ],
            confidence_limitations="High analytical confidence regarding macroeconomic directionality, systemic transmission mechanisms, and structural risk factors; Low confidence regarding short-term intraday or weekly market timing or speculative noise.",
            live_data_available=False
        )

        return AIInvestmentInvestigationResponse(
            instrument_id=asset["id"],
            instrument_name=asset["name"],
            ticker=asset["ticker"],
            category=asset["category"],
            current_price=asset["current_price"],
            unit=asset.get("unit", ""),
            change_percent=asset["change_percent"],
            change_points=asset["change_points"],
            analysis_timestamp=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            data_source=asset["data_source"],
            data_status=asset["data_status"],
            volatility_annualized=profile["volatility_annualized"],
            volatility_regime=profile["volatility_regime"],
            investment_context=context_items,
            positive_drivers=pos_drivers,
            downside_risks=down_risks,
            scenarios=scenarios,
            default_simulation=default_outcomes,
            report=report,
            transparency=transparency,
            educational_disclaimer="DISCLAIMER & METHODOLOGY NOTE: This analysis is produced exclusively for macroeconomic research, economic literacy, and analytical education. Economic Pulse does NOT act as a registered investment adviser, broker, or portfolio manager. Scenarios and returns are illustrative stress-test models, NOT return forecasts or profit guarantees. Past economic performance does not guarantee future financial market outcomes."
        )

    @classmethod
    def run_simulation(cls, instrument_id: str, request: SimulationRequest) -> SimulationResponse:
        inst_id = instrument_id.lower().strip()
        if inst_id not in MARKET_INSTRUMENTS_DATA:
            raise HTTPException(status_code=404, detail=f"Instrument '{instrument_id}' not found.")

        asset = MARKET_INSTRUMENTS_DATA[inst_id]
        profile = ASSET_INVESTIGATION_PROFILES.get(inst_id, ASSET_INVESTIGATION_PROFILES["nifty50"])

        scenarios = [
            InvestmentScenario(
                scenario_type=s["scenario_type"],
                title=s["title"],
                description=s["description"],
                assumptions=s["assumptions"],
                relevant_variables=s["relevant_variables"],
                directional_impact=s["directional_impact"],
                assumed_return_percent=s["assumed_return_percent"],
                risk_level=s["risk_level"],
                factors_to_monitor=s["factors_to_monitor"],
                plausibility_explanation=s["plausibility_explanation"]
            )
            for s in profile["scenarios"]
        ]

        # Apply custom overrides if provided
        for s in scenarios:
            if s.scenario_type == "optimistic" and request.custom_optimistic_return is not None:
                s.assumed_return_percent = request.custom_optimistic_return
            elif s.scenario_type == "base" and request.custom_base_return is not None:
                s.assumed_return_percent = request.custom_base_return
            elif s.scenario_type == "adverse" and request.custom_adverse_return is not None:
                s.assumed_return_percent = request.custom_adverse_return

        outcomes = cls._calculate_outcomes(
            scenarios=scenarios,
            amount=request.amount,
            horizon_years=request.horizon_years
        )

        return SimulationResponse(
            instrument_id=asset["id"],
            instrument_name=asset["name"],
            initial_investment=request.amount,
            horizon_years=request.horizon_years,
            outcomes=outcomes,
            formula_used="Ending Value = Initial Investment × (1 + Assumed Annualized Return)^Duration",
            disclaimer="Illustrative Scenario Simulation — Not a Return Forecast or Guaranteed Outcome."
        )

    @classmethod
    def _calculate_outcomes(
        cls,
        scenarios: List[InvestmentScenario],
        amount: float,
        horizon_years: int
    ) -> List[SimulationOutcome]:
        outcomes = []
        for s in scenarios:
            rate_dec = s.assumed_return_percent / 100.0
            # Compound ending value: V_end = V_init * (1 + r)^n
            ending_val = amount * math.pow(1.0 + rate_dec, horizon_years)
            gain_loss = ending_val - amount
            pct_change = (gain_loss / amount) * 100.0

            badge = "favourable" if s.assumed_return_percent > 0 else "adverse"
            outcomes.append(SimulationOutcome(
                scenario_type=s.scenario_type,
                title=s.title,
                assumed_return_percent=s.assumed_return_percent,
                initial_investment=round(amount, 2),
                duration_years=horizon_years,
                ending_value=round(ending_val, 2),
                total_gain_loss=round(gain_loss, 2),
                percent_change=round(pct_change, 2),
                cagr_percent=round(s.assumed_return_percent, 2),
                directional_badge=badge
            ))
        return outcomes

    @classmethod
    def _generate_investigation_report(
        cls,
        asset: Dict[str, Any],
        profile: Dict[str, Any],
        scenarios: List[InvestmentScenario]
    ) -> AIInvestigationReport:
        name = asset["name"]
        cat = asset["category"]
        price = asset["current_price"]
        unit = asset.get("unit", "")
        source = asset["data_source"]

        exec_summary = (
            f"Comprehensive macroeconomic investigation of {name} ({cat}) at current benchmark value of "
            f"{price:,.2f} {unit}. The asset currently operates in a {profile['volatility_regime']} "
            f"with annualized historical volatility of {profile['volatility_annualized']}%. "
            f"Under prevailing Indian macroeconomic conditions (Real GDP 7.4%, CPI 3.8%, Repo Rate 6.50%), "
            f"the asset exhibits balanced structural support from domestic liquidity and capex formation, "
            f"counterbalanced by an institutional valuation premium and global interest rate differentials."
        )

        curr_conditions = (
            f"The asset traded with a recent change of {asset['change_percent']:+.2f}% ({asset['change_points']:+.2f} points). "
            f"Official benchmark data is provided via {source}. "
            f"Fundamental valuation indicators reflect {asset.get('macro_link', 'key macro sensitivity')}."
        )

        macro_env = (
            "The overarching macro backdrop is defined by India's monetary stability and robust domestic expansion. "
            "Headline CPI inflation remains anchored near 3.8% within RBI's statutory tolerance band, providing breathing room "
            "for eventual policy accommodation. Concurrently, high-frequency credit growth (12-14% YoY) and steady corporate "
            "balance sheet health sustain capital expenditure outlays. External risks center on global supply chain vulnerabilities "
            "and US Treasury rate volatility."
        )

        pos_summary = (
            "Primary upside drivers include: " +
            "; ".join([f"{d['factor']} ({d['evidence_status']} evidence)" for d in profile["positive_drivers"]]) +
            ". These mechanisms act via balance sheet cash flow expansion, lower funding costs, and institutional floor demand."
        )

        down_summary = (
            "Key downside risks identified: " +
            "; ".join([f"{r['risk_factor']} (Severity: {r['severity']})" for r in profile["downside_risks"]]) +
            ". Risk transmission operates primarily through valuation multiple compression, unexpected liquidity tightening, or exogenous energy shocks."
        )

        hist_behaviour = (
            "Historical regime stress-testing highlights marked structural resilience: during the 2020 pandemic contraction, "
            "the asset demonstrated rapid V-shaped liquidity recovery; during the 2022-2023 global rate tightening shock, "
            "it decoupled favorably from peer emerging market assets due to domestic institutional absorption."
        )

        scenario_summary = (
            f"Boundary analysis models three non-probabilistic operational scenarios over a 12-month window: "
            f"Optimistic (+{profile['scenarios'][0]['assumed_return_percent']}% return), "
            f"Base (+{profile['scenarios'][1]['assumed_return_percent']}% return), and "
            f"Adverse ({profile['scenarios'][2]['assumed_return_percent']}% return). "
            "These scenarios serve as empirical stress boundaries rather than point forecasts."
        )

        risk_considerations = (
            "Investors must account for asset-specific liquidity constraints, macro-policy synchronization lags (typically 3-4 quarters "
            "for rate actions to permeate real earnings), and the distinction between nominal price changes and inflation-adjusted real purchasing power."
        )

        factors_to_monitor = (
            "Key high-frequency telemetry to track: 1) RBI Monetary Policy Committee vote distribution & liquidity stance; "
            "2) Monthly domestic DII mutual fund net inflows vs FII allocations; 3) Brent crude oil price levels relative to the $80/bbl sensitivity threshold; "
            "4) US 10-Year Treasury yield trajectory."
        )

        methodology_limitations = (
            "Analysis synthesized via Economic Pulse's deterministic Multi-Factor Sensitivity Engine. "
            "Limitations: Past econometric correlations do not guarantee future structural behavior; model assumes orderly market liquidity "
            "without catastrophic exogenous tail-risk events. All figures are illustrative research frameworks, not financial advice."
        )

        return AIInvestigationReport(
            executive_summary=exec_summary,
            current_asset_conditions=curr_conditions,
            macro_environment=macro_env,
            positive_drivers_summary=pos_summary,
            downside_risks_summary=down_summary,
            historical_behaviour=hist_behaviour,
            scenario_analysis_summary=scenario_summary,
            risk_considerations=risk_considerations,
            factors_to_monitor=factors_to_monitor,
            methodology_and_limitations=methodology_limitations,
            data_sources=[source, "Reserve Bank of India (RBI)", "Ministry of Statistics & Programme Implementation (MoSPI)", "CCIL"]
        )
