# Economic Pulse — Phase 2: Official Economic Data Source Catalog

**Document Date:** December 5, 2026  
**Repository:** `https://github.com/Shanaaz-77/Economic-Pulse.git`  
**Active Branch:** `feature/official-economic-datasets` (verified clean relative to tracked files; `main` untouched)  
**Scope:** Research-only verification of **18** official statistical institutions (**14** Indian national/subnational institutions and **4** international organizations) and **30** priority official datasets spanning P0 macroeconomic, P1 sectoral/regional, and P2 granular/climate/market indicators.  
**Verification Standard:** Strictly grounded in official institutional portals, press releases, API documentation, and published terms of use. Unverified sub-paths, reference periods, and ambiguous commercial redistribution rights are explicitly flagged as `Not verified` / `Requires legal review`.

---

## 1. Executive Summary

To replace all **32 mock/hardcoded data occurrences** identified in Phase 1 ([ECONOMIC_PULSE_TECHNICAL_AUDIT.md](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/ECONOMIC_PULSE_TECHNICAL_AUDIT.md)), Economic Pulse can source authentic Indian and global macroeconomic statistics from **18 official institutions**.

### Key Summary Metrics
| Metric | Verified Count | Breakdown |
|---|---:|---|
| **Institutions Investigated** | **18** | 14 Indian institutions + 4 International organizations |
| **Canonical Official Datasets Identified** | **30** | **12** P0 (Essential) · **10** P1 (Important) · **8** P2 (Advanced) |
| **Verified Public / Registered API Sources** | **8** | MoSPI e-Sankhyiki (`api.mospi.gov.in`), OGD `data.gov.in` (Agmarknet & CPCB), IMD API (`api.imd.gov.in`), World Bank (`api.worldbank.org/v2`), IMF (`api.imf.org/external/sdmx/3.0` & legacy JSON), OECD (`sdmx.oecd.org/public/rest`), WTO (`apiportal.wto.org`), CEA (`cea.nic.in` JSON data services — exact paths require portal verification) |
| **Direct Bulk / Table Downloadable Datasets (CSV/XLSX/JSON/NetCDF/SDMX)** | **26** | Via REST/SDMX APIs, DBIE XLSX/CSV exports, eaindustry XLSX, CGA `.xlsx`/`.htm`, TradeStat, SEBI Annexures, NPP Excel, IMD NetCDF/binary |
| **Sources Requiring PDF / HTML Extraction or Manual Portal Workflow** | **4** | Andhra Pradesh DES Statistical Abstract/Socio-Economic Survey (primarily PDF), Union Budget / Economic Survey tables (PDF alongside OGD CSV), CGA detailed `DATAyyzz.htm` / Accounts at a Glance (HTML/PDF + summary `.xlsx`), SEBI Handbook of Statistics legacy tables (PDF + Annexure `.xlsx`) |
| **Sources with Unresolved / Restricted Licensing for Public Web App Redistribution** | **9** | **Restricted without explicit license/permission (5):** NSE, BSE (commercial vendor agreement required), IMD Pune (`imdpune.gov.in` explicit "should not be reproduced anywhere without prior permission"), IMF (bulk/commercial redistribution outside fair use requires permission), WTO (commercial integration requires prior written permission). **Requires legal review for public commercial/unrestricted app redistribution (4):** RBI DBIE (permits research/non-commercial with courtesy citation; commercial display/mirroring restricted unless via GODL on `data.gov.in`), SEBI & CGA (free reproduction subject to prior permission / non-misleading attribution), AP DES (open research use with attribution; formal commercial portal T&C unclear). |

### Critical Discovery: Major 2025–2026 Indian Base-Year & Survey Overhauls
Any ETL pipeline built in Phase 3 **must** account for verified structural breaks introduced across 2025–2026:
- **GDP / National Accounts (MoSPI):** Base year shifted from **2011–12** to **2022–23** on **February 27, 2026** (double deflation in manufacturing, MCA/GST/ASUSE/SUT integration; latest verified release: **Q2 FY 2026–27**, released November 30, 2026).
- **CPI Retail Inflation (MoSPI):** Base year shifted from **2012=100** to **2024=100** on **February 12, 2026** (358 items, HCES 2023–24 weights, rural housing rent included; latest verified release: **October 2026**).
- **IIP Industrial Production (MoSPI):** Base year shifted to **2022–23** on **June 1, 2026** (latest verified release: **October 2026**).
- **WPI Wholesale Inflation (DPIIT / `eaindustry.nic.in`):** Migrated across **2011–12** and **2022–23** base series with linking factors.
- **PLFS Employment Survey (MoSPI):** Revamped effective **January 2025** to emit **monthly all-India rural + urban CWS estimates**, expanded rural+urban quarterly bulletins, and transitioned from July–June agricultural year to **January–December calendar year**.

---

## 2. Indian Official Data Sources

Domain availability matrix across all **14** Indian institutions (`Available` = verified primary/official publisher in our search results; `Indirect / Secondary` = mirrors/aggregates another primary agency):

| # | Institution | Official Portal(s) | GDP/GVA | Inflation | Employment | Fiscal | Trade | Agri | IIP / Core | Banking | Markets | State / Regional | Weather / Energy / Env |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **MoSPI / e-Sankhyiki** | `esankhyiki.mospi.gov.in`, `mospi.gov.in`, `api.mospi.gov.in` | **Yes** | **Yes (CPI)** | **Yes (PLFS)** | — | — | Indirect | **Yes (IIP, ASI)** | — | — | **Yes** | Energy Stats / Env |
| 2 | **Reserve Bank of India (RBI / DBIE)** | `data.rbi.org.in`, `dbie.rbi.org.in`, `rbi.org.in` | Indirect | Indirect | — | **Yes (Debt, Fin)** | **Yes (BoP, FX, CAD)** | Indirect | Indirect | **Yes (Credit, M3, Repo)** | **Yes (G-Sec, FX, Call)** | **Yes (HBS States)** | — |
| 3 | **Ministry of Finance (MoF)** | `indiabudget.gov.in`, `finmin.nic.in` | Eco Survey | Eco Survey | — | **Yes (BE/RE, Debt)** | — | — | — | — | — | — | — |
| 4 | **Controller General of Accounts (CGA)** | `cga.nic.in` | — | — | — | **Yes (Monthly Accounts)** | — | — | — | — | — | — | — |
| 5 | **Ministry of Commerce & Industry (TradeStat & DPIIT)** | `tradestat.commerce.gov.in`, `eaindustry.nic.in`, `commerce.gov.in` | — | **Yes (WPI, PPI)** | — | — | **Yes (DGCI&S)** | Trade | **Yes (8 Core / ICI)** | — | — | — | — |
| 6 | **Ministry of Agriculture / Agmarknet / DES / UPAg** | `agmarknet.gov.in`, `desagri.gov.in`, `upag.gov.in`, `api.data.gov.in` | — | Food mandi prices | — | — | — | **Yes (APY, Mandi, MSP)** | — | — | Spot Mandi | **Yes (State/Mandi)** | — |
| 7 | **Periodic Labour Force Survey (PLFS — MoSPI)** | `mospi.gov.in`, `esankhyiki.mospi.gov.in`, `microdata.gov.in` | — | — | **Yes (LFPR, WPR, UR)** | — | — | — | — | — | — | **Yes (State/Urban/Rural)** | — |
| 8 | **SEBI** | `sebi.gov.in` | — | — | — | — | — | — | — | — | **Yes (FPI, MF, AUC)** | — | — |
| 9 | **NSE (National Stock Exchange)** | `nseindia.com` | — | — | — | — | — | — | — | — | **Yes (NIFTY, FII/DII, Eq)** | — | — |
| 10 | **BSE (Bombay Stock Exchange)** | `bseindia.com` | — | — | — | — | — | — | — | — | **Yes (SENSEX, Eq)** | — | — |
| 11 | **Andhra Pradesh DES** | `des.ap.gov.in` | **Yes (AP GSDP)** | — | — | — | — | **Yes (AP)** | — | — | — | **Yes (AP State/District)** | — |
| 12 | **India Meteorological Dept (IMD)** | `api.imd.gov.in`, `imdpune.gov.in`, `mausam.imd.gov.in` | — | — | — | — | — | Monsoon proxy | — | — | — | **Yes (District/Grid)** | **Yes (Rainfall/Temp)** |
| 13 | **Ministry of Power / CEA / NPP** | `npp.gov.in`, `cea.nic.in`, `powermin.gov.in` | — | — | — | — | — | — | **Yes (Power Gen)** | — | — | **Yes (State/Region)** | **Yes (Capacity/Gen)** |
| 14 | **Central Pollution Control Board (CPCB)** | `cpcb.nic.in`, `app.cpcbccr.com`, `api.data.gov.in` | — | — | — | — | — | — | — | — | — | **Yes (City/Station)** | **Yes (AQI/PM2.5)** |

*(Note: Official datasets mirrored via `data.gov.in` / Open Government Data Platform India cover Agmarknet, CPCB, MoF/CGA fiscal CSVs, and CEA/MoP capacity tables under standardized OGD Resource IDs.)*

---

## 3. International Data Sources

| # | Institution | Official Portal & Developer Hub | Verified API Base URL / Standard | Key Macroeconomic & Comparative Coverage | Formats |
|---|---|---|---|---|---|
| 15 | **World Bank** | `data.worldbank.org`, `api.worldbank.org/v2` | REST v2: `https://api.worldbank.org/v2` (no API key required) | ~16,000 indicators across 45+ DBs (WDI: GDP per capita, Tax-to-GDP, FDI inflows, Gross Capital Formation, Gini inequality) | JSON (`?format=json`), XML (default) |
| 16 | **International Monetary Fund (IMF)** | `data.imf.org`, `sdmxcentral.imf.org` | SDMX 3.0: `https://api.imf.org/external/sdmx/3.0`; SDMX Central v2: `https://sdmxcentral.imf.org/sdmx/v2/`; Legacy JSON: `http://dataservices.imf.org/REST/SDMX_JSON.svc` | WEO (World Economic Outlook growth/CPI projections), IFS (International Financial Statistics), BoP, cross-country macro | SDMX-JSON, SDMX-XML |
| 17 | **OECD** | `data-explorer.oecd.org`, `sdmx.oecd.org` | SDMX REST: `https://sdmx.oecd.org/public/rest` (`/data/{flowRef}/{key}`; Swagger at `https://sdmx.oecd.org/public/swagger/index.html`) | Quarterly/Annual National Accounts, CPI, Composite Leading Indicators (CLI), employment/productivity peers (legacy `data.oecd.org` retired/superseded) | SDMX-JSON, XML, CSV (`Accept` header) |
| 18 | **World Trade Organization (WTO)** | `stats.wto.org`, `apiportal.wto.org` | WTO Timeseries API via `https://apiportal.wto.org/` (free API subscription key required) | Merchandise trade, Commercial Services trade (HS/partner/region), Applied/Bound/Preferential Tariffs, NTMs | JSON, CSV |

---

## 4. Indicator-to-Source Mapping (All 16 Verification Fields)

Every planned indicator in Economic Pulse (covering all 16 macro indicators in `indicatorsData.js`, financial markets, regional GSDP, sectoral/P1, and advanced/P2 layers) is mapped below with all **16** required verification attributes. Priority definitions follow Section 10 (`P0`, `P1`, `P2`).

### 4.1 P0 — Essential Macroeconomic, Fiscal, Labour, Trade & Monetary Datasets (12 Datasets)

| # | Indicator Name (1) | Publishing Institution (2) | Official Dataset Name (3) | Official Source URL (4) & Verified API Endpoint (5) | Download Format (6) & Historical Avail. (7) | Frequency (8) & Latest Verified Period (9) | Unit (10) & Geography (11) | Base Year & Methodology (12) | Revision Policy (13) | Access Req. (14) & Licensing / Redistribution (15) | Known Limitations (16) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **1** | **Real & Nominal GDP Growth / GVA / GFCF** | MoSPI (NSO) | National Accounts Statistics (`NAS`) via e-Sankhyiki | URL: `https://esankhyiki.mospi.gov.in` · API: `https://api.mospi.gov.in` (`base_year` filter) | JSON API, XLSX, PDF (`mospi.gov.in`) · Multi-decade (`2011-12` & `2022-23` series) | Quarterly & Annual · **Q2 FY 2026–27** (released Nov 30, 2026) | % YoY, `₹ Crore` · National (India) | **2022–23** (launched Feb 27, 2026); double deflation, MCA/GST/ASUSE/SUT, Proportional Denton benchmarking | Advance (Jan/Feb) -> Provisional (PE) -> Annual & Base-year revisions | Signup + 15-min JWT (`/api/login`); unauth Swagger capped at 10 rows · **GODL-India** (attribution required) | `403` CORS blocks browser calls; `2011-12` vs `2022-23` splicing break |
| **2** | **CPI Retail Inflation (Headline & Food/Core)** | MoSPI (NSO) | Consumer Price Index (`CPI`) — Rural, Urban, Combined | URL: `https://esankhyiki.mospi.gov.in` · API: `https://api.mospi.gov.in/api/getCPIIndex`, `/api/getItemIndex` | JSON API, XLSX, PDF · Historical `2012=100` & `2024=100` series | Monthly · **October 2026** (released mid-Nov 2026) | Index & % YoY · All-India & States/UTs (R/U/C) | **2024=100** (launched Feb 12, 2026); 358 items (50 services), HCES 2023–24 weights, COICOP-2018 | Provisional monthly release followed by final next month | Server-side JWT (`15m` TTL) · **GODL-India** | Old `2012=100` vs new `2024=100` weights/items not directly additive without linking factor |
| **3** | **Wholesale Price Index (WPI Inflation)** | Ministry of Commerce & Industry (DPIIT — Office of Economic Adviser) | Wholesale Price Index (`WPI`) Series | URL: `https://eaindustry.nic.in` · API: **No public REST API verified** (e-Sankhyiki indexes metadata) | XLSX/CSV/PDF downloads + linking factors · Legacy (`2004-05`, `2011-12`) to `2022-23` | Monthly · **Not verified** | Index & % YoY · All-India wholesale | **2022–23** (with linking factors to `2011–12`); Primary/Fuel/Mfg baskets; excludes services | Provisional monthly -> Finalized after 2 months | Open web download · **NIC/GOI Copyright** (free reproduction with attribution, no misleading use) | No official public REST API verified; excludes services unlike CPI |
| **4** | **Unemployment Rate, LFPR & WPR** | MoSPI (NSO) | Periodic Labour Force Survey (`PLFS`) | URL: `https://mospi.gov.in`, `https://microdata.gov.in` · API: `https://api.mospi.gov.in` (`PLFS`) | JSON API, STATA/SPSS/CSV microdata, PDF bulletins · 2017–18 onward (revamped Jan 2025) | Monthly (all-India CWS), Quarterly (R+U), Annual · **Not verified** | % of Labour Force / Population · National & State/UT | **Usual Status (`ps+ss`, 365d)** & **CWS (`7d`)**; Jan 2025 shift to Jan–Dec calendar cycle | Annual/Quarterly/Monthly official releases | `api.mospi.gov.in` JWT; `microdata.gov.in` registration · **GODL-India** (microdata subject to registration terms) | Pre-2025 Jul–Jun quarterly (Urban-only) incompatible with post-Jan 2025 monthly R+U series |
| **5** | **Central Govt Fiscal Deficit, Revenue & Capex (Monthly)** | Controller General of Accounts (CGA), MoF | Union Government Monthly Accounts | URL: `https://cga.nic.in` · API: **No official public API verified** | `.xlsx` dashboards, `.htm` (`DATAyyzz.htm`), PDF; mirrors on `data.gov.in` · Multi-year monthly FY progressive | Monthly · **Not verified** | `₹ Crore`, % of BE/RE · Central Govt (India) | Cash/accounting progressive cumulative Apr–Mar (`Fiscal = Exp - (Rev + Non-Debt Cap)`) | **Provisional & Unaudited** monthly accounts; reconciled at fiscal year close | Open portal; OGD mirrors need `data.gov.in` key · **Requires legal review** (CGA states prior permission needed for reproduction) | Cumulative YTD flows exhibit timing mismatches vs annual % of GDP |
| **6** | **Union Budget Fiscal Deficit & Public Debt** | Ministry of Finance (DEA / Budget Division) | Union Budget (*Budget at a Glance*, Receipts/Exp) & Economic Survey | URL: `https://www.indiabudget.gov.in`, `https://www.finmin.nic.in` · API: **No native Budget API** (selected OGD CSVs via `data.gov.in`) | PDF tables, XLSX/CSV on `data.gov.in` / RBI DBIE · Annual multi-year Budget & Survey series | Annual (Feb 1) + periodic Debt bulletins · **Not verified** | `₹ Crore`, % of GDP · Central / General Govt | Actuals vs Revised Estimates (`RE`) vs Budget Estimates (`BE`), Apr–Mar FY | `BE` (Year T) -> `RE` (Year T+1) -> `Actuals` (Year T+2) | Open web portal · **Requires legal review** (verify OGD vs PDF copyright terms) | Budget documents require PDF/XLSX extraction; General Govt Debt (Centre+States) lagged vs Centre-only |
| **7** | **Merchandise Exports, Imports & Trade Balance** | Ministry of Commerce & Industry (DGCI&S) | Export-Import Data Bank (`TradeStat`) / FTSPCC | URL: `https://tradestat.commerce.gov.in` · API: **No public REST API verified** (TIA portal noted) | Web queries / tabular exports · Multi-year monthly & FY | Monthly & Annual · **Not verified** | USD Million / `₹ Crore` · India by HS commodity & partner | Harmonized System (`HS`) 2/4/6/8-digit merchandise trade | Provisional monthly DGCI&S estimates -> Revised -> Final | Open web query · **Department of Commerce Copyright** (attribution required; disclaims legal sanctity; redistribution terms **Requires legal review**) | Excludes Services trade (requires RBI BoP/Services release); portal scraping fragile |
| **8** | **Index of Industrial Production (IIP)** | MoSPI (NSO) | Index of Industrial Production (`IIP`) via e-Sankhyiki | URL: `https://esankhyiki.mospi.gov.in` · API: `https://api.mospi.gov.in` (`IIP` dataset) | JSON API, XLSX, PDF · Historical `2011-12` & `2022-23` | Monthly · **October 2026** | Index & % YoY · All-India (Mining, Mfg, Electricity, Use-based) | **2022–23** (launched June 1, 2026); adds minor/rare minerals & green energy; PPI-aligned | Quick Estimate (`QE`) at T+42d -> 1st/2nd Revisions | Server-side JWT · **GODL-India** | `2011–12` vs `2022–23` rebasing creates historical discontinuity |
| **9** | **Monetary Policy Rates (Repo, SDF, MSF, Call Money)** | Reserve Bank of India (RBI — DSIM) | DBIE Financial Market & Monetary Policy Tables | URL: `https://data.rbi.org.in`, `https://rbi.org.in` · API: **No official public RBI REST API verified** | Portal export to `.xlsx`, `.csv`, PDF; community SDMX parsers · Long multi-decade | Daily / Event-driven (MPC bi-monthly) · **Not verified** | % per annum · India | Monetary Policy Committee (MPC) LAF corridor rates | Policy rates fixed on announcement; weighted call rates provisional/final | Free portal download · **Requires legal review** (RBI restricts commercial public display/mirroring without permission; research use allowed with DBIE courtesy citation) | Lacks officially documented public REST API key gateway; manual/scheduled download or legal clearance needed |
| **10** | **Foreign Exchange Reserves, USD/INR Reference & CAD / BoP** | Reserve Bank of India (RBI — DSIM) | DBIE External Sector (FX Reserves, Reference Rate, BoP, External Debt) | URL: `https://data.rbi.org.in` · API: **No official public RBI REST API verified** | `.xlsx`, `.csv`, PDF via DBIE · Multi-decade | Weekly (FX Reserves), Daily (USD/INR), Quarterly (CAD/BoP) · **Not verified** | USD Million / `INR per USD` / % of GDP · India External Sector | IMF BPM6 / RBI BoP methodology; FBIL-linked RBI reference rates | Quarterly BoP Preliminary -> Partially Revised -> Final | Free DBIE download · **Requires legal review** (same RBI DBIE copyright restrictions) | Mixed frequencies (daily/weekly/quarterly) require explicit calendar harmonization |
| **11** | **10Y G-Sec Yield & Govt Debt Time-Series** | Reserve Bank of India (RBI — DSIM) | DBIE Public Finance & Government Securities Market Tables | URL: `https://data.rbi.org.in` · API: **No official public RBI REST API verified** | `.xlsx`, `.csv`, PDF · Multi-decade | Daily/Monthly (Yields), Quarterly/Annual (Debt) · **Not verified** | % yield p.a., `₹ Crore`, % GDP · India | Benchmark sovereign yield & General/Central Govt liabilities | Regular DBIE schedule; debt reconciled across Centre & States | Free DBIE download · **Requires legal review** (RBI DBIE copyright) | Primary G-Sec benchmark rolls across new 10Y coupon issuances |
| **12** | **Cross-Country Macro Benchmarks (GDP, Tax-to-GDP, GCF, Gini, Peer Inflation)** | World Bank & IMF | WDI (`api.worldbank.org/v2`) & IMF WEO/IFS (`api.imf.org`) | WB API: `https://api.worldbank.org/v2/country/{iso}/indicator/{code}?format=json` · IMF API: `https://api.imf.org/external/sdmx/3.0` | JSON, XML (WB); SDMX-JSON/XML (IMF) · ~1960–present (WB), multi-decade + forecasts (IMF) | Annual (WB/WEO), Semi-annual WEO vintages, Quarterly (IFS) · **Not verified** | USD, % GDP, %, Index · Global & 190+ economies (incl. India) | SNA/WDI & IMF BPM/WEO harmonized methodologies | Continuous WDI updates; semi-annual Apr/Oct WEO vintages | WB: No key needed (**CC BY 4.0**). IMF: Free API (**All Rights Reserved** — commercial redistribution requires `copyright@imf.org`) | Calendar-year WB/IMF figures differ from India's Apr–Mar FY figures; must never mix silently |

---

### 4.2 P1 — Important Sectoral, Financial, Banking, Infrastructure & State Datasets (10 Datasets)

| # | Indicator Name (1) | Publishing Institution (2) | Official Dataset Name (3) | Official Source URL (4) & Verified API Endpoint (5) | Download Format (6) & Historical Avail. (7) | Frequency (8) & Latest Verified Period (9) | Unit (10) & Geography (11) | Base Year & Methodology (12) | Revision Policy (13) | Access Req. (14) & Licensing (15) | Known Limitations (16) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **13** | **FDI Inflows & External Commercial Borrowings** | RBI (DBIE) & DPIIT / World Bank | DBIE External Sector + WB `BX.KLT.DINV.CD.WD` | URL: `https://data.rbi.org.in` · WB API: `https://api.worldbank.org/v2` | `.xlsx`/`.csv` (RBI); JSON API (WB) · Multi-decade | Monthly/Quarterly (RBI); Annual (WB) · **Not verified** | USD Million / % GDP · India & Country-wise | Balance of Payments equity + reinvested earnings + other capital | Provisional monthly/quarterly BoP -> Revised | WB Open (**CC BY 4.0**); RBI DBIE (**Requires legal review**) | Gross FDI inflows vs Net FDI inflows often confused in secondary press |
| **14** | **Bank Credit Growth, Money Supply (M3) & Scheduled Bank Statements** | RBI (DBIE) | DBIE Financial Sector (Sectoral Deployment of Bank Credit, M3) | URL: `https://data.rbi.org.in` · API: **No official public RBI REST API verified** | `.xlsx`, `.csv`, PDF · Multi-decade | Fortnightly (M3/Scheduled Banks), Monthly (Sectoral Credit) · **Not verified** | `₹ Crore`, % YoY · India | Reporting Friday fortnightly banking aggregates | Provisional -> Final reporting-Friday revisions | Free DBIE download · **Requires legal review** (RBI DBIE copyright) | Merger events (e.g., HDFC Bank) create structural level jumps unless adjusted |
| **15** | **State-wise GSDP, Sectoral GVA, Infrastructure & Social Indicators** | RBI (DBIE) & MoSPI (NSO / e-Sankhyiki) | *Handbook of Statistics on Indian States* + NAS State Series | URL: `https://rbi.org.in`, `https://esankhyiki.mospi.gov.in` · API: `https://api.mospi.gov.in` (state tables); RBI `.xlsx` | `.xlsx`, `.csv`, JSON API, PDF · Multi-decade state panel | Annual · **Not verified** | `₹ Crore`, ₹ Per Capita, % · 28 States + 8 UTs | Current & Constant Prices (transitioning `2011-12` -> `2022-23` alignment) | Quick -> Provisional -> Revised State DES/NSO releases (1–2 yr lag) | MoSPI JWT (**GODL-India**); RBI HBS (**Requires legal review**) | Small UTs / delayed state releases create missing tail years |
| **16** | **Andhra Pradesh GSDP, Sectoral GVA & State Indicators** | Andhra Pradesh Directorate of Economics and Statistics | *Statistical Abstract* & *Socio-Economic Survey of Andhra Pradesh* | URL: `https://des.ap.gov.in` · API: **None** | Primarily **PDF** (spreadsheet equivalents only via MoSPI/aggregators) · Post-2014 bifurcation + earlier | Annual · **Not verified** | `₹ Crore`, ₹ Per Capita, % · Andhra Pradesh & Districts | Current & Constant prices (historically `2011-12` base) | Advance -> Revised State DES estimates | Open portal · **Requires legal review** (open research attribution; formal commercial API T&C unclear) | PDF-only primary release requires validated ETL parser; 2014 Telangana split breaks pre-2014 continuity |
| **17** | **Crop Production (APY), MSP & Wholesale Mandi Prices** | Ministry of Agriculture & Farmers Welfare (`Agmarknet`, `DES`, `UPAg`) | Daily Mandi Wholesale Prices (`data.gov.in` OGD) & Crop Production (APY) | URL: `https://agmarknet.gov.in`, `https://upag.gov.in`, `https://desagri.gov.in` · API: `https://api.data.gov.in/resource/{resource_id}?api-key=...&format=json` (Agmarknet); UPAg API gateway | JSON/CSV/XML API (`data.gov.in`); Web/portal tables · Multi-year | Daily (Mandi), Seasonal (Kharif/Rabi 1st–4th Adv. Est.) · **Not verified** | `₹/Quintal`, Tonnes, Hectares · States, Districts & APMC Mandis | Min/Max/Modal mandi arrival pricing; 4 Advance Estimates -> Final APY | Advance Estimates revised across crop cycle; Agmarknet daily corrections | Free OGD API key · **GODL-India** (on `data.gov.in`; UPAg restricted/gated to functionaries) | Agmarknet 2.0 dynamic site limits scraping; missing/noisy daily mandi entries require outlier rules |
| **18** | **Electricity Generation & Installed Capacity (All-India & State)** | Ministry of Power / Central Electricity Authority (CEA) | National Power Portal (`npp.gov.in`) & CEA Generation/Capacity Reports | URL: `https://npp.gov.in`, `https://cea.nic.in` · API: CEA developer JSON services (`cea.nic.in` — exact endpoint paths **Not verified**); OGD CSV/XLSX on `data.gov.in` | `.xlsx`, PDF, JSON/CSV (via CEA/OGD/ICED) · Multi-year monthly & daily | Daily (generation/peak), Monthly (installed capacity) · **Not verified** | MW, Million Units (`MU`), % · National, Regional Grids & States | Thermal, Hydro, Nuclear, Solar/Wind RE mix | Tentative/Daily generation -> Final CEA annual verification | Open portal · **GOI / NIC Copyright** (free reproduction with prominent attribution; non-litigation disclaimer) | CEA JSON endpoints lack verified public Swagger URL in search outputs; requires Phase 3 endpoint verification |
| **19** | **FPI / FII Net Flows, Mutual Fund Mobilization & AUC** | Securities and Exchange Board of India (SEBI) | *SEBI Handbook of Statistics* & Monthly FPI/MF Reports | URL: `https://www.sebi.gov.in` · API: **No official public REST API** | PDF + Bulletin Annexure `.xlsx` spreadsheets · Multi-decade annual & monthly | Monthly & Annual · **Not verified** | `₹ Crore`, USD Million · India Markets | Asset Under Custody (`AUC`), net equity/debt FPI, MF AUM | Revised in subsequent bulletins & annual Handbook | Open download · **Requires legal review** (SEBI copyright explicitly specifies free reproduction *"after taking proper permission"*) | Manual PDF/Excel extraction unless licensed; depository data (NSDL/CDSL) updates faster |
| **20** | **Equity Benchmark Indices (NIFTY 50, Bank NIFTY) & FII/DII Activity** | National Stock Exchange of India (NSE) | NSE Index Historical Archives, EOD Bhavcopies & FII/DII Reports | URL: `https://www.nseindia.com` · API: **No free public API for apps/redistribution** (commercial NSE Data & Analytics feeds only) | Manual CSV/ZIP EOD downloads (personal research only) · Multi-decade daily | Real-time (licensed) / Daily EOD · **Not verified** | Index Points, INR, Turnover · India Equities | Free-float market-cap weighted indices; official closing prices | Corporate actions/index rebalancing semi-annually | **Strictly Restricted** — anti-scraping enforced; public website/app display requires **commercial Market Data Agreement & fees** | **Critical Blocker for Public App:** Scraping or displaying NSE quotes/charts in Economic Pulse without vendor license violates NSE Terms of Use |
| **21** | **BSE SENSEX Benchmark & Market Turnover** | BSE Limited (Bombay Stock Exchange) | BSE Historical Index Archives & Daily Bhavcopies | URL: `https://www.bseindia.com` · API: **No free public API for apps/redistribution** (paid BSE Datafeed Operations) | Manual CSV EOD downloads · 1979–present (`SENSEX`) | Real-time (licensed) / Daily EOD · **Not verified** | Index Points, INR · India Equities | Free-float market-cap weighted index | Periodic constituent & adjustment reviews | **Strictly Restricted** — public display/redistribution requires **commercial Market Data Agreement & fees** | Same commercial redistribution restriction as NSE |
| **22** | **Global CLI & Peer Macro Indicators (CPI, GDP, Trade)** | OECD & WTO | OECD Data Explorer (`SDMX`) & WTO Timeseries (`Merchandise`/`Services`/`Tariffs`) | OECD API: `https://sdmx.oecd.org/public/rest/data/{flowRef}/{key}` · WTO API: `https://apiportal.wto.org/` | SDMX-JSON, XML, CSV (OECD); JSON/CSV (WTO) · Multi-decade | Monthly (CLI/Merchandise), Quarterly/Annual · **Not verified** | Index, %, USD Million · OECD + major economies (incl. India) | SDMX 2.1/3.0 codelists & HS trade classifications | Periodic member submissions & OECD seasonal adjustments | OECD: Free, **CC BY 4.0** (post-July 1, 2024; rate-limited). WTO: Free API key (`10/s`, `10k/hr`), **non-commercial open; commercial use requires prior written permission** | Heavy OECD `lastNObservations` queries risk throttling; WTO commercial restrictions must be reviewed |

---

### 4.3 P2 — Advanced District, Climate, Environmental & Granular Commodity Datasets (8 Datasets)

| # | Indicator Name (1) | Publishing Institution (2) | Official Dataset Name (3) | Official Source URL (4) & API Endpoint (5) | Formats (6) & Historical (7) | Frequency (8) & Latest Period (9) | Unit (10) & Geography (11) | Base Year & Methodology (12) | Revision Policy (13) | Access (14) & Licensing (15) | Limitations (16) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **23** | **District-wise & Daily Gridded Rainfall / Weather** | India Meteorological Department (IMD / IMD Pune) | IMD District Rainfall API & Historical `0.25° x 0.25°` Gridded Rainfall | URL: `https://mausam.imd.gov.in`, `https://imdpune.gov.in` · API: `https://api.imd.gov.in/api/v1/districtrainfall` | JSON REST API (`api.imd.gov.in`); NetCDF (`.nc`) & binary (`.grd`) (`imdpune.gov.in`) · **1901–present** | Daily / Real-time (API) · **Not verified** | `mm` rainfall, `%` departure from normal · Districts & `135 x 129` India grid | Spatial interpolation of station rain-gauge observations vs 1971–2020 normals | Provisional real-time -> Quality-checked IMD Pune annual archive | API portal signup required · **Restricted (`imdpune.gov.in`: *"should not be reproduced anywhere without prior permission"*)** | Commercial/public web redistribution requires explicit MoES/IMD permission |
| **24** | **Real-Time & Historical Air Quality Index (`AQI`, `PM2.5`, `PM10`, `NO2`)** | Central Pollution Control Board (CPCB) | National Air Quality (`CAAQM`) via `data.gov.in` | URL: `https://cpcb.nic.in`, `https://app.cpcbccr.com` · API: `https://api.data.gov.in/resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69` | JSON, CSV, XML (OGD API); Web report exports (`app.cpcbccr.com`) · Multi-year | Hourly / Daily updates (`last_update` field) · Live rolling | `µg/m³` / Sub-index (`min`/`max`/`avg`) · Monitoring Stations, Cities, States (`lat`/`lon`) | Continuous Ambient Air Quality Monitoring (`CAAQM`) station sub-indices | Real-time telemetry (occasional sensor dropouts/QA flags) | Free `data.gov.in` API key · **GODL-India** (via OGD) | Station coverage skewed toward urban centers; missing readings during calibration |
| **25** | **Granular Mandi Commodity Modal Prices (Tomato, Onion, Wheat, Rice)** | Ministry of Agriculture (`Agmarknet`) via OGD | Current Daily Price of Various Commodities from Various Markets | URL: `https://agmarknet.gov.in` · API: `https://api.data.gov.in/resource/{resource_id}` (exact resource ID per table) | JSON, CSV, XML (OGD API) · Multi-year daily logs | Daily · **Not verified** | `₹/Quintal` · APMC Mandis / Districts / States | Variety-wise Min, Max, and Modal auction prices | Reported daily by mandi committees; sparse weekend coverage | Free OGD API key · **GODL-India** | Resource IDs rotate or split between current-day vs historical dumps; variety names unstandardized |
| **26** | **Eight Core Industries Index (`ICI`)** | Ministry of Commerce & Industry (DPIIT — OEA) | Index of Eight Core Industries | URL: `https://eaindustry.nic.in` · API: **No public REST API verified** | XLSX / PDF · Multi-year monthly (`2011-12` / updated series) | Monthly (end-of-month for T-1) · **Not verified** | Index & % YoY · All-India (Coal, Crude, Gas, Refinery, Steel, Cement, Fert, Elec) | Represents ~40.27% weight of IIP (legacy `2011-12` framework; check `2022-23` alignment) | Monthly provisional -> Revised | Open web download · **NIC/GOI Copyright** | Leading indicator for IIP; exact 2022–23 base weights on OEA portal require Phase 3 check |
| **27** | **Microdata Household & Employment Units (District / Demographic Splits)** | MoSPI (NSO) | PLFS & HCES Unit-Level Microdata | URL: `https://microdata.gov.in` · API: **None** (portal bulk download) | CSV / STATA / SPSS + DDI XML metadata · Survey rounds (`2017–18`+) | Quarterly / Annual · **Not verified** | Unit records with survey multipliers · State/NSS Region/District (where valid) | Stratified multi-stage sampling; weighted using `MULT` multipliers | Fixed per survey round release | Portal registration required · **Microdata Terms / GODL-restricted** (re-identification prohibited) | Requires survey-weight statistical aggregation (`pandas`/R) rather than unweighted means |
| **28** | **Merchandise Trade Breakdown (Top Partners & HS Chapters)** | WTO & DGCI&S (`TradeStat`) | WTO Timeseries (`HS` / Partner) & TradeStat FTPA | WTO API: `https://apiportal.wto.org/` · TradeStat URL: `https://tradestat.commerce.gov.in` | JSON/CSV (WTO); Web tables (TradeStat) · Multi-decade (WTO), FY/Monthly (TradeStat) | Monthly/Quarterly/Annual · **Not verified** | USD Million · India & Bilateral Partners | HS classification · WTO member-reported & DGCI&S customs data | Preliminary -> Revised | WTO API key (commercial needs permission); TradeStat attribution · **Requires legal review** for commercial | Bilateral mirror discrepancies (CIF imports vs FOB exports) across partners |
| **29** | **District Domestic Product & Sub-State Sectoral Output (AP & Other States)** | AP DES & State DES Portals (via MoSPI / State Abstracts) | State *Statistical Abstracts* / District Income Tables | URL: `https://des.ap.gov.in` · API: **None** | PDF / occasional XLSX · Multi-year lagged | Annual (2–3 yr lag) · **Not verified** | `₹ Crore`, ₹ Per Capita · Districts within State | Constant & Current Prices (`2011-12` base historically) | Provisional -> Revised by State DES | Open portal · **Requires legal review** | Severe cross-state format heterogeneity and newly carved districts break continuity |
| **30** | **Annual Survey of Industries (`ASI`) Factory & Value-Added Stats** | MoSPI (NSO) | Annual Survey of Industries (`ASI`) via e-Sankhyiki & Microdata | URL: `https://esankhyiki.mospi.gov.in`, `https://mospi.gov.in` · API: `https://api.mospi.gov.in` (`ASI`) | JSON API, XLSX, CSV microdata · Multi-decade | Annual (1.5–2 yr release lag) · **Not verified** | Factories, Employment, GVA (`₹ Lakh`/`Crore`) · All-India & States (2/3/4-digit NIC) | Registered factory census/sample (NIC-2008 / updated); complements monthly IIP | Final annual release per ASI survey year | MoSPI JWT · **GODL-India** | 18–24 month publication lag makes ASI unsuitable for nowcasting without IIP/GST proxies |

---

## 5. Historical Data Availability

- **Century / Multi-Decade Archives:**
  - **IMD Pune (`imdpune.gov.in`):** `0.25° x 0.25°` daily gridded rainfall from **1901–present** (over 120 years).
  - **BSE (`SENSEX`):** Historical index series dating back to **1979**.
  - **World Bank WDI & IMF IFS:** Consistent global & Indian annual/quarterly series spanning **1960s–present**.
  - **RBI DBIE, MoSPI NAS/IIP/CPI, DPIIT WPI, SEBI HBS:** Multi-decade historical series available, *subject to base-year splices* (WPI `2004-05` -> `2011-12` -> `2022-23`; GDP `2011-12` -> `2022-23`; CPI `2012=100` -> `2024=100`).
- **Medium-Term Modern Surveys:**
  - **PLFS (`mospi.gov.in`):** Started **2017–18** (pre-2017 NSSO EUS rounds are structurally distinct; Jan 2025 PLFS redesign introduces a second structural break).
  - **CPCB CAAQM (`app.cpcbccr.com` / `data.gov.in`) & Agmarknet:** Multi-year granular daily/hourly archives (typically denser from mid-2010s onward as monitoring stations & e-NAM mandis expanded).

---

## 6. API and Download Accessibility

| Accessibility Tier | Institutions & Verified Mechanisms | Authentication & Engineering Constraints |
|---|---|---|
| **Tier 1: Programmatic REST / SDMX APIs (Ready for Automated ETL)** | 1. **World Bank** (`https://api.worldbank.org/v2?format=json`)<br>2. **OECD** (`https://sdmx.oecd.org/public/rest`)<br>3. **IMF** (`https://api.imf.org/external/sdmx/3.0`, `sdmxcentral.imf.org`, legacy `SDMX_JSON.svc`)<br>4. **MoSPI e-Sankhyiki** (`https://api.mospi.gov.in` — NAS, CPI, IIP, PLFS, ASI)<br>5. **OGD `data.gov.in`** (`https://api.data.gov.in/resource/{id}` — CPCB AQI `3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69`, Agmarknet mandi, MoF/CGA & CEA subsets)<br>6. **WTO** (`https://apiportal.wto.org/`)<br>7. **IMD** (`https://api.imd.gov.in/api/v1/districtrainfall`)<br>8. **CEA** (`cea.nic.in` JSON endpoints — *exact paths require verification*) | - World Bank & OECD require **no API keys** (OECD enforces rate limits).<br>- `data.gov.in` & WTO require **free API keys** (WTO limits: `10/sec`, `10,000/hr`, timeseries `1/sec`).<br>- MoSPI requires **signup + short-lived JWT (`~15m`)** and enforces server-side `403` CORS restrictions (must ingest from backend, not browser). Unauthenticated Swagger returns max 10 rows.<br>- IMD API requires portal developer registration. |
| **Tier 2: Direct Structured Bulk Downloads (CSV / XLSX / NetCDF / `.grd`)** | - **RBI DBIE** (`data.rbi.org.in`: `.xlsx`, `.csv`)<br>- **DPIIT OEA** (`eaindustry.nic.in`: WPI/ICI `.xlsx`/`.csv`)<br>- **NPP / CEA** (`npp.gov.in`: Excel generation & capacity sheets)<br>- **IMD Pune** (`imdpune.gov.in`: NetCDF `.nc` & binary `.grd`)<br>- **MoSPI Microdata** (`microdata.gov.in`: CSV/STATA/SPSS)<br>- **CGA Monthly Dashboard** (summary `.xlsx`) | Requires deterministic HTTP/headless fetcher with checksum validation, sheet/header normalization, and format parsers (`openpyxl`, `xarray`/`netCDF4`). |
| **Tier 3: PDF / HTML Parsing or Manual Portal Queries** | - **AP DES** (`des.ap.gov.in`: *Statistical Abstract* & *Socio-Economic Survey* PDFs)<br>- **Union Budget / Economic Survey** (`indiabudget.gov.in` PDFs alongside partial OGD CSVs)<br>- **CGA Detailed Monthly Tables** (`DATAyyzz.htm`, *Accounts at a Glance* PDF)<br>- **TradeStat** (`tradestat.commerce.gov.in` web query forms)<br>- **SEBI** (`sebi.gov.in` PDF Handbook + Bulletin Annexure `.xlsx`) | Fragile HTML layouts or multi-page PDF tables require human-verified ingestion manifests (`pdfplumber`/manual QA) and strict reconciliation checks before publishing to DB. |
| **Tier 4: Commercial Licensing Required (Do Not Scrape)** | - **NSE (`nseindia.com`) & BSE (`bseindia.com`):** Anti-scraping protection actively blocks automated scripts; commercial display/API feeds require formal vendor agreements. | **Do not scrape** in backend ETL. Require explicit Market Data Agreement or restrict to non-exchange RBI/macro series until licensed. |

---

## 7. Licensing and Usage Restrictions

| License / Governance Framework | Institutions Covered | Public Web Dashboard Display & Redistribution Permissibility | Action Required |
|---|---|---|---|
| **Creative Commons Attribution 4.0 (`CC BY 4.0`)** | **World Bank API v2**, **OECD** (content/data from July 1, 2024 onward) | **Permitted** (free commercial & non-commercial reuse, adaptation, redistribution with attribution; exclude embedded third-party assets on OECD). | Add canonical attribution metadata & citations in UI/API. |
| **Government Open Data License – India (`GODL-India`)** | Datasets hosted on **`data.gov.in`** (incl. Agmarknet OGD, CPCB OGD, OGD MoF/CGA/CEA datasets) and compliant **MoSPI / e-Sankhyiki** open releases | **Permitted** worldwide royalty-free, commercial & non-commercial reuse and derivative works with explicit source/URL/DOI attribution & no endorsement implication. | Display mandatory source + URL + `"GODL-India"` attribution; verify whether `microdata.gov.in` imposes stricter non-redistribution unit-data rules. |
| **NIC / GOI Standard Website Copyright Policy** | **DPIIT (`eaindustry.nic.in`)**, **Ministry of Power / NPP (`npp.gov.in`)**, **Commerce (`tradestat.commerce.gov.in`)** | Material may be reproduced free of charge *accurately and not in a misleading/derogatory context* with prominent attribution; **CGA** (`cga.nic.in`) & **SEBI** (`sebi.gov.in`) text states reproduction free *"after taking proper permission"*. | **Requires legal review** for CGA, SEBI, TradeStat, and AP DES before automated public redistribution; log source disclaimer. |
| **Intergovernmental "All Rights Reserved" / Non-Commercial Default** | **IMF** (`data.imf.org` / APIs), **WTO** (`stats.wto.org` / `apiportal.wto.org`) | Free for personal, academic, research, and fair-use reporting with attribution; **commercial product integration or bulk redistribution requires prior written permission** (`copyright@imf.org` / `publications@wto.org`). | **Requires legal clearance** if Economic Pulse is operated commercially or monetized. |
| **Central Bank & Meteorological Restricted Terms** | **RBI / DBIE** (`data.rbi.org.in`), **IMD Pune** (`imdpune.gov.in`) | - **RBI DBIE:** Permits download for personal/non-commercial research with *"courtesy to the Database on Indian Economy, Reserve Bank of India"*; **prohibits commercial public display or mirroring without explicit RBI permission** (contrast with RBI datasets published onto `data.gov.in` under GODL-India).<br>- **IMD Pune:** Explicitly states website data ***"should not be reproduced anywhere without prior permission"***. | **Requires formal permission / legal review** before mirroring RBI DBIE directly or publishing IMD data in public UI; prefer `data.gov.in` GODL subsets where available. |
| **Proprietary Exchange Market Data Licenses** | **NSE (`nseindia.com`)**, **BSE (`bseindia.com`)** | Manual CSV/Bhavcopy is for personal use only; **displaying live, delayed, or historical exchange market quotes/indices on a public web app strictly violates Terms of Use without a paid Vendor Agreement.** | **Do NOT ingest via scraping.** Procure NSE Data & Analytics / BSE Datafeed license (or remove live equity tickers from public deployment until licensed). |

---

## 8. Regional Data Availability

Replacing Economic Pulse's mocked `REGIONAL_DATA` (37 states/UTs + fabricated `historicalGrowth` and hardcoded national benchmarks) requires combining multiple authentic hierarchical sources:

| Geographic Granularity | Verified Official Sources | Available Regional Metrics | Gaps & Challenges |
|---|---|---|---|
| **National (All-India)** | MoSPI (NAS, CPI, IIP, PLFS), RBI DBIE, MoF/CGA, Commerce/DPIIT, CEA, WB/IMF/OECD/WTO | Full P0 macro suite + fiscal + BoP + global peers | Base-year breaks (`2011-12` vs `2022-23`, CPI `2024=100`). |
| **State & Union Territory (`28 States + 8 UTs`)** | 1. **MoSPI e-Sankhyiki & NAS State Series**<br>2. **RBI *Handbook of Statistics on Indian States***<br>3. **PLFS** (State UR, LFPR, WPR)<br>4. **MoSPI State CPI** (R/U/C)<br>5. **CEA/NPP** (State generation & capacity)<br>6. **AP DES** (`des.ap.gov.in` for Andhra Pradesh deep-dive) | State GSDP, Per Capita Income, Sectoral GVA (Agri/Ind/Services), State CPI inflation, State Unemployment/LFPR, Credit/Fiscal/Power statistics | State GSDP releases lag national GDP by 1–2 years; UTs (e.g., Ladakh, Dadra & Nagar Haveli and Daman & Diu) have boundary merges/splits and missing years. Note Phase 1 bug: UI text says `"28 Indian states"` while `regionalData.js` lists 37 regions (`national` not excluded cleanly). |
| **District Level** | - **IMD** (`api.imd.gov.in/api/v1/districtrainfall`)<br>- **Agmarknet** (Mandi/District commodity prices via `data.gov.in`)<br>- **AP DES & State DES Statistical Abstracts** (District Domestic Product — PDF)<br>- **PLFS / HCES microdata** (subject to sample precision limits) | District rainfall, mandi food prices, AP district economic abstracts | No unified nationwide real-time API exists for District GDP; district reorganizations (e.g., AP 13 -> 26 districts, Telangana, Assam, Rajasthan) require time-bound LGD (Local Government Directory) mapping tables. |
| **Station / Mandi Point Geo** | - **CPCB CAAQM** via `data.gov.in` (`latitude`/`longitude`, city, state)<br>- **Agmarknet** (APMC mandis) | Hourly/daily `PM2.5`/`PM10`/pollutants and crop modal prices | Urban/rural spatial bias; requires spatial aggregation rather than naive state averages. |

---

## 9. Data Quality Challenges & Normalization Rules

Economic Pulse **must enforce strict analytical invariants** and **never silently concatenate or mix incompatible observations**:

1. **GDP Base-Year Breaks (`2011–12` vs `2022–23`) & Rebasing:**
   - *Challenge:* MoSPI's February 27, 2026 transition from `2011–12` to `2022–23` changes methodology (double deflation, GST/MCA/SUT) and nominal/real levels.
   - *Handling Rule:* Store `base_year` and `series_id` on every observation. Never append `2022–23` base levels onto `2011–12` base levels in one continuous level chart without official back-series or explicit linking/rebasing metadata and visual regime-break markers.
2. **CPI (`2024=100`) vs WPI (`2022–23` / `2011–12`) Methodology Differences:**
   - *Challenge:* CPI (358 consumer goods + 50 services, retail prices, includes indirect taxes, rural housing rent) vs WPI (producer/wholesale goods only, excludes services, different weights).
   - *Handling Rule:* Treat CPI and WPI as distinct indicators with explicit basket metadata; display side-by-side comparison only over matching reference periods and normalized YoY `%` change (never raw index point arithmetic across different base years).
3. **Financial Year (`Apr–Mar`) vs Calendar Year (`Jan–Dec`) vs Agricultural Year (`Jul–Jun`):**
   - *Challenge:* MoSPI GDP/CGA/Budget follow Indian FY (`FY 2026–27`: Apr 2026–Mar 2027); World Bank/IMF/OECD default to Calendar Year (or FY-labeled annual mappings); PLFS shifted from **Jul–Jun** to **Jan–Dec** in January 2025!
   - *Handling Rule:* Store exact ISO `period_start_date` and `period_end_date` alongside canonical labels (`2026-Q3` vs `FY27-Q2`, `CY2025` vs `FY2025-26`). Never compare India FY GDP directly against WB/OECD CY series without matching overlapping calendar months or flagging fiscal-calendar offset.
4. **Mixed Frequencies (Daily, Weekly, Fortnightly, Monthly, Quarterly, Annual):**
   - *Challenge:* FX/G-Sec (daily), FX Reserves (weekly), M3 (fortnightly), CPI/IIP/WPI/Trade/CGA (monthly), GDP/BoP (quarterly), GSDP/WDI (annual).
   - *Handling Rule:* Preserve native frequency in DB (`raw_frequency`). Perform cross-indicator regressions, Granger/VAR tests, or correlation matrices (`RelationshipsPage`) **only after explicit, documented aggregation** (e.g., end-of-period vs period-average monthly -> quarterly) and never silently forward-fill annual values as quarterly dynamics.
5. **Revision Lifecycle (`Advance` / `Quick` / `Provisional` / `BE` / `RE` -> `Revised` -> `Final`):**
   - *Challenge:* CGA monthly fiscal data is `"Provisional & Unaudited"`; Union Budget shifts `BE` -> `RE` -> `Actuals`; GDP moves `1st AE` -> `2nd AE` -> `PE` -> `1st/2nd/3rd RE`.
   - *Handling Rule:* Implement **immutable vintage rows** `(indicator_id, region_id, reference_date, vintage_date, revision_status)` so ML backtests avoid look-ahead leakage and users can inspect historical revisions.
6. **Nominal vs Real Values:**
   - *Handling Rule:* Tag every price/output metric explicitly with `price_basis` (`constant`, `current`, `index`, `rate_pct`). Never compute real growth from nominal levels without explicit deflator metadata.
7. **Units & Currencies (`₹ Crore`, `₹ Lakh Crore`, `USD Million`, `USD Billion`, `% YoY`, `bps`, `₹/Quintal`):**
   - *Handling Rule:* Store exact source unit + normalized canonical SI/analytics unit (`unit_code` + conversion factor), keeping `USD` trade/BoP figures separate from `INR` fiscal figures unless explicitly converted using RBI USD/INR reference rate for the exact period.
8. **State & District Boundary Changes:**
   - *Handling Rule:* Key all `regions` to versioned LGD / Census / ISO codes with `valid_from` and `valid_to` dates (handling 2014 AP/Telangana bifurcation, 2019 J&K/Ladakh, 2020 UT merger, and new districts such as AP's expansion) rather than bare string matching.
9. **Missing Historical Observations:**
   - *Handling Rule:* Preserve `NULL` gaps for missing surveys/monitored stations (`is_missing = true`, `imputation_method = null` in canonical truth tables). Apply statistical imputation **only inside isolated ML feature pipelines** with explicit audit flags—never inject synthetic values into displayed official series.

---

## 10. Dataset Priority Matrix & Standard Provenance Schema

### 10.1 Prioritisation Matrix & Rationale

| Priority Tier | Included Datasets (From Section 4 IDs) | Rationale |
|---|---|---|
| **P0 — Essential (12 Datasets)** | **#1** GDP/GVA/GFCF (MoSPI NAS), **#2** CPI (MoSPI), **#3** WPI (DPIIT), **#4** PLFS Employment/LFPR/UR (MoSPI), **#5** CGA Monthly Fiscal Accounts, **#6** Union Budget & Public Debt (MoF), **#7** Merchandise Trade (TradeStat), **#8** IIP (MoSPI), **#9** Monetary Policy & Call Rates (RBI), **#10** FX Reserves, USD/INR & BoP/CAD (RBI), **#11** 10Y G-Sec Yield & Debt (RBI), **#12** Cross-Country Benchmarks (World Bank & IMF) | Forms the core macroeconomic intelligence layer of Economic Pulse (`HomePage`, `IndicatorsPage`, `ForecastsPage`, `RelationshipsPage`, `ScenariosPage`, `EvidenceRoomPage`). Every econometric model, policy simulation, and inflation/growth analysis depends directly on these 12 verified series. |
| **P1 — Important (10 Datasets)** | **#13** FDI Inflows (RBI/WB), **#14** Bank Credit & M3 (RBI), **#15** State GSDP & Regional Panels (RBI HBS + MoSPI), **#16** Andhra Pradesh GSDP & Abstracts (AP DES), **#17** Crop Production & Mandi Food Prices (Agmarknet/UPAg via OGD), **#18** Power Generation & Capacity (CEA/NPP), **#19** FPI/FII & Mutual Funds (SEBI), **#20** NSE Equities (pending license), **#21** BSE Equities (pending license), **#22** Global CLI & Peer Trade/CPI (OECD & WTO) | Unlocks the regional dashboard (`RegionalAnalysisPage`), financial transmission & investment analytics (`FinancialMarketsPage`), food-inflation supply drivers, credit-to-IIP transmission, and energy activity nowcasting. NSE/BSE are P1 due to product relevance but gated on commercial licensing. |
| **P2 — Advanced (8 Datasets)** | **#23** IMD District & Gridded Rainfall, **#24** CPCB Real-Time/Historical AQI (`PM2.5`/`PM10`), **#25** Granular Mandi Commodity Modal Prices (OGD), **#26** Eight Core Industries (`ICI`, DPIIT), **#27** PLFS/HCES Unit Microdata, **#28** Bilateral HS Trade Matrices (WTO/TradeStat), **#29** District Domestic Product (AP DES/States), **#30** Annual Survey of Industries (`ASI`, MoSPI) | Provides high-resolution climate shocks (monsoon -> CPI food), environmental/urban sustainability signals, industrial leading indicators, and district/microdata depth for Phase 5 ML feature engineering once P0/P1 pipelines are stable. |

### 10.2 Standard Observation Provenance Metadata Structure (Required on Every Row)

Every observation ingested into PostgreSQL (and serialized by `/api/v1/*`) must carry these **15 standardized provenance fields**:

| Field Name | Type / Format | Example / Constraint |
|---|---|---|
| `indicator_id` | Canonical `string` / UUID FK | `"IN_MACRO_GDP_REAL_YOY"` |
| `value` | `numeric(20, 6)` (nullable only on flagged missing) | `7.900000` |
| `unit` | Controlled vocabulary `string` | `"% YoY"`, `"INR_Crore"`, `"USD_Million"`, `"Index_2024_100"` |
| `geography` | Versioned LGD / ISO code (`string`) | `"IND"`, `"IN-AP"` (Andhra Pradesh), `"IN-MH"` |
| `reference_period` | Standardized object/label + ISO bounds (`start_date`, `end_date`) | `"FY2026-27 Q2 (2026-07-01..2026-09-30)"` |
| `frequency` | Enum (`D`, `W`, `F`, `M`, `Q`, `A`) | `"Q"` |
| `source_institution` | Canonical agency `string` | `"Ministry of Statistics and Programme Implementation (MoSPI)"` |
| `source_dataset` | Official dataset / table name `string` | `"National Accounts Statistics (NAS) via e-Sankhyiki"` |
| `original_source_url` | Verified HTTPS URL (`string`) | `"https://esankhyiki.mospi.gov.in"` |
| `publication_date` | ISO-8601 date (`YYYY-MM-DD`) | `"2026-11-30"` |
| `retrieval_date` | ISO-8601 UTC timestamp (`timestamptz`) | `"2026-12-05T12:35:00Z"` |
| `base_year` | Explicit series base year (`string`, nullable if rate/currency) | `"2022-23"` |
| `revision_status` | Enum (`Advance`, `Quick`, `Provisional`, `BE`, `RE`, `Revised`, `Final`, `Actual`) | `"Quarterly Estimate"` / `"Provisional"` |
| `data_status` | Enum (`Official_Verified`, `Licensed_Market`, `Delayed_EOD`, `Derived_Model`, `Unavailable`) | `"Official_Verified"` (replaces Phase 1 `"DEMO DATA"`) |
| `methodology_reference` | URI/citation to official methodological note | `"MoSPI NAS 2022-23 Methodology / COICOP-2018"` |

---

## 11. Recommended Initial Dataset Collection (Phase 3 Execution Plan)

Start Phase 3 ingestion with the highest-reliability, machine-readable **Tier-1 API & Open-License Wave** so the backend can replace all `indicatorsData.js`, `regionalData.js`, and `evidence` mocks rapidly while legal clearances proceed in parallel:

1. **Wave 1 — Open / Registered REST & SDMX APIs (Automated ETL First):**
   - **World Bank API v2 (`CC BY 4.0`)** & **OECD SDMX API (`CC BY 4.0`)**: Cross-country peers, Tax-to-GDP, FDI, CLI, international CPI/GDP benchmarks (`No licensing ambiguity`).
   - **MoSPI e-Sankhyiki (`api.mospi.gov.in`, `GODL-India`)**: National & State GDP/GVA/GFCF, CPI (`2024=100` + `2012=100`), IIP (`2022-23`), PLFS (LFPR, WPR, UR), and ASI.
   - **OGD `data.gov.in` (`GODL-India`)**: CPCB AQI (`3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69`), Agmarknet daily mandi prices, and available MoF/CGA & CEA CSV/JSON resources.
2. **Wave 2 — Structured Bulk File Parsers (`XLSX` / `CSV`) & Legal Clearances:**
   - Obtain formal commercial/public-display clearance (or restrict to non-commercial academic mode initially) for **RBI DBIE** (`data.rbi.org.in`: Repo, 10Y G-Sec, FX Reserves, USD/INR, BoP/CAD, Bank Credit, State HBS), **IMF**, **WTO**, **SEBI**, and **CGA**.
   - Build validated `.xlsx`/`.csv` connectors for **DPIIT (`eaindustry.nic.in` WPI & ICI)**, **NPP/CEA** generation capacity, and **RBI DBIE** tables (subject to clearance).
3. **Wave 3 — PDF / Custom Portal Parsers & Commercial Market Feeds:**
   - **AP DES** (`des.ap.gov.in` PDF Statistical Abstract), **TradeStat**, **IMD Pune** (with prior permission), and **NSE/BSE** (strictly gated behind executed Vendor Data Agreements).

---

## 12. Unverified Sources and Research Gaps

The following technical details **could not be fully verified** from public documentation without interactive account registration, credentialed API inspection, or legal counsel review, and must be checked at the start of Phase 3:

1. **Exact REST Resource IDs & Endpoint Paths Requiring Authenticated Portals:**
   - **MoSPI e-Sankhyiki (`api.mospi.gov.in`):** Exact query path signatures for `NAS`, `IIP`, and `PLFS` beyond `/api/users/usersignup`, `/api/login`, `/api/getCPIIndex`, `/api/getItemIndex`, and metadata discovery via `esankhyiki` Swagger/Python wrapper require registering an account and inspecting live OAS 3.0 YAML specs.
   - **OGD `data.gov.in` Resource IDs:** Aside from the verified CPCB AQI resource ID (`3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69`), specific active `resource_id` UUIDs for Agmarknet commodities, MoF/CGA fiscal CSVs, and CEA tables vary by release year and require live OGD catalog search with an API key.
   - **CEA (`cea.nic.in`) & UPAg (`upag.gov.in`):** Public documentation confirms CEA JSON services and UPAg ReDoc API modules exist, but exact endpoint URLs, public vs restricted institutional credentials, and payload schemas were not exposed publicly.
   - **IMD (`api.imd.gov.in`):** Base URL and `/api/v1/districtrainfall` were identified, while authentication headers, rate limits, and historical backfill depth require registered portal access.
2. **Exact Latest Reference Dates for Unverified Series:**
   - Exact latest published month/quarter as of December 2026 was directly verified for **MoSPI GDP (`Q2 FY 2026–27`)**, **MoSPI CPI (`October 2026`)**, and **MoSPI IIP (`October 2026`)**, whereas latest reference periods for WPI, PLFS monthly bulletin, CGA Monthly Accounts, RBI DBIE series, TradeStat, SEBI, NPP, and AP DES require live portal verification during Phase 3 ingestion design.
3. **Unresolved Legal / Redistribution Conditions (`Requires legal review`):**
   - **NSE & BSE:** Confirmed prohibited for public web/app redistribution without commercial vendor licenses.
   - **IMD Pune, IMF, WTO:** Explicit written permission required for external public reproduction (`imdpune.gov.in`) or commercial redistribution (IMF, WTO).
   - **RBI DBIE, SEBI, CGA, TradeStat, AP DES:** Ambiguity between non-commercial research use, prior-permission clauses (`SEBI`, `CGA`), and commercial/public web dashboard redistribution requires legal review before production public deployment.

---

## 13. Official Source References

### Indian Institutions
1. **MoSPI Main Portal:** https://www.mospi.gov.in
2. **MoSPI e-Sankhyiki Portal & API Gateway:** https://esankhyiki.mospi.gov.in | https://api.mospi.gov.in
3. **MoSPI Microdata Portal:** https://www.microdata.gov.in
4. **Reserve Bank of India (RBI) & DBIE:** https://www.rbi.org.in | https://data.rbi.org.in | https://dbie.rbi.org.in
5. **Ministry of Finance & India Budget:** https://www.finmin.nic.in | https://www.indiabudget.gov.in
6. **Controller General of Accounts (CGA):** https://cga.nic.in
7. **Ministry of Commerce & TradeStat (DGCI&S):** https://commerce.gov.in | https://tradestat.commerce.gov.in
8. **Office of the Economic Adviser (DPIIT — WPI & Core Industries):** https://eaindustry.nic.in
9. **Ministry of Agriculture (Agmarknet, DES, UPAg) & OGD India:** https://agmarknet.gov.in | https://desagri.gov.in | https://upag.gov.in | https://data.gov.in
10. **Securities and Exchange Board of India (SEBI):** https://www.sebi.gov.in
11. **National Stock Exchange of India (NSE):** https://www.nseindia.com
12. **BSE Limited (Bombay Stock Exchange):** https://www.bseindia.com
13. **Directorate of Economics and Statistics, Andhra Pradesh (AP DES):** https://des.ap.gov.in
14. **India Meteorological Department (IMD & IMD Pune):** https://mausam.imd.gov.in | https://api.imd.gov.in | https://imdpune.gov.in
15. **Ministry of Power, Central Electricity Authority (CEA) & National Power Portal (NPP):** https://powermin.gov.in | https://cea.nic.in | https://npp.gov.in
16. **Central Pollution Control Board (CPCB & CAAQM):** https://cpcb.nic.in | https://app.cpcbccr.com

### International Institutions & Standards
17. **World Bank Indicators API v2:** https://api.worldbank.org/v2 | https://data.worldbank.org
18. **International Monetary Fund (IMF Data & SDMX):** https://data.imf.org | https://api.imf.org/external/sdmx/3.0 | https://sdmxcentral.imf.org/sdmx/v2/
19. **OECD Data Explorer & SDMX REST API:** https://data-explorer.oecd.org | https://sdmx.oecd.org/public/rest
20. **World Trade Organization (WTO API Portal & Stats):** https://apiportal.wto.org | https://stats.wto.org
