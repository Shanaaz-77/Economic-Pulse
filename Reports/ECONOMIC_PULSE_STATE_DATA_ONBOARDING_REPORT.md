# Economic Pulse — Official State-Level Data Onboarding & Coverage Report

**Repository:** `C:\Users\Sasi-Arc\Downloads\Economic-Pulse-Git` (`feature/official-economic-datasets`)  
**Report Date:** December 7, 2026  
**Database:** PostgreSQL (`economic_pulse` live, `economic_pulse_test` verified via pytest)  

---

## 1. Executive Summary & Root Cause Resolution

Previously, the Regional Analysis dashboard displayed `"Official data currently unavailable for Telangana."` because:

1. Only **5 states** (`IN-AP`, `IN-TG`, `IN-TN`, `IN-KA`, `IN-MH`) were seeded in `core.geographic_regions`, with **zero state-level official indicators or observations** ingested into PostgreSQL.
2. `EconomicAnalysisService.analyze_regional` and the frontend mapped any state with `observation_count == 0` identically to `"AWAITING_OFFICIAL_DATA"` / `"Official data currently unavailable"`, conflating:
   - official statistics that exist in published government sources but were not yet ingested,
   - staged/quarantined rows awaiting validation, and
   - genuinely unavailable historical/territorial periods.

This update resolves the limitation cleanly **without altering or inventing any economic data**:

- Registered **all 28 Indian States and 10 Union Territory boundaries/entities** (38 sub-national records with LGD codes, ISO-3166-2:IN codes, and reorganization `valid_from` dates) plus unit `INR_PCAP`.
- Onboarded **8 verified sub-national official series** from **Economic Survey 2025-26 Statistical Appendix** (published January 29, 2026; primary sources: **Directorates of Economics & Statistics of respective State Governments** and **MoSPI / NSO PLFS**) through the full **`RAW → STAGING → VALIDATED → ANALYTICS`** pipeline.
- Implemented explicit **4-tier coverage classification** across backend APIs and the interactive India Regional Atlas (`RegionalAnalysisPage.jsx` + `IndiaStateMap.jsx`) while preserving the existing Survey of India boundaries, sage/forest-olive palette, golden selection border, and smooth transitions.

---

## 2. Official Source Investigation & Licensing Governance

| Official Source | Scope Examined | Accessibility & Legal Status Verified | Platform Classification / Action |
|---|---|---|---|
| **Ministry of Finance / State DES & MoSPI via Economic Survey 2025-26 Statistical Appendix** (`https://www.indiabudget.gov.in/economicsurvey/doc/stat/`) | Tables `1.10A`, `1.10B`, `1.11A`, `1.11B`, `8.9A`, `8.10`, `8.11`, `8.12` (NSDP, Per-Capita NSDP, Real GSDP Growth, Quarterly PLFS LFPR/WPR/UR) | Clean `HTTP 200` PDF downloads; public Terms of Use allow attribution-based official statistical integration (`OPEN_ATTRIBUTION`). | **Integrated** via `GOI_ES_STATE_INCOME_APPENDIX` (`MOSPI`) & `GOI_ES_STATE_PLFS_APPENDIX` (`PLFS_MOSPI`) |
| **RBI Handbook of Statistics on Indian States** (`https://www.rbi.org.in/...` `Nov 30, 2026` edition, Tables `19T`–`25T+`) | State GSDP Current/Constant Levels, NSDP Constant Prices, Sectoral GSVA (Agri/Industry/Services) | `rbidocs.rbi.org.in` enforces Akamai anti-bot protection (`window["bobcmn"]`); `RBI DBIE` carries `NON_COMMERCIAL_ONLY` legal review flag. | **Respected bot/licensing gate — Not scraped.** Classified as `OFFICIAL_EXISTS_AWAITING_INGESTION` |
| **MoSPI e-Sankhyiki API** (`https://api.mospi.gov.in/api/nas/`) | State NAS accounts (`2011-12` & Feb 2026 `2022-23` rebasing) & PLFS portal | Open under `GODL-India`, requires verified NAS query parameters / JWT session credentials. | Classified as `OFFICIAL_EXISTS_AWAITING_INGESTION` |
| **State DES Portals** (`ecostat.telangana.gov.in`, `data.telangana.gov.in`, `des.ap.gov.in`) | Telangana & AP state abstracts and district domestic product | `ecostat.telangana.gov.in` DNS unreachable; `des.ap.gov.in` PDFs carry `PERMISSION_REQUIRED`. | Preserved under `OFFICIAL_EXISTS_AWAITING_INGESTION` / legal review |

---

## 3. Integrated Official Datasets & Metadata Registry

All integrated observations carry recorded source URLs, publication date (`2026-01-29`), series cutoff (`As on 01.08.2025` for Tables `1.10A–8.9A`), units, base years, and immutable raw SHA-256 checksums under `backend/data_raw/`.

| Indicator Code | Official Series Name | Table | Primary Attribution | Base Year / Price Basis | Unit | Coverage & Frequency |
|---|---|---|---|---|---|---|
| `IN_STATE_NSDP_CURRENT_INR` | Net State Domestic Product at Current Prices | `tab1.10a.pdf` | State DES / MoSPI (via MoF ES) | `2011-12` / `current` | `INR_CRORE` (`INR Cr`) | 34 States & UTs, FY `2016-17`–`2024-25` (`A`) |
| `IN_STATE_NSDP_GROWTH_PCT` | Growth of NSDP at Current Prices | `tab1.10b.pdf` | State DES / MoSPI (via MoF ES) | `2011-12` / `rate_pct` | `PCT_YOY` (`% YoY`) | 34 States & UTs, FY `2016-17`–`2024-25` (`A`) |
| `IN_STATE_PC_NSDP_CURRENT_INR` | Per Capita NSDP at Current Prices | `tab1.11a.pdf` | State DES / MoSPI (via MoF ES) | `2011-12` / `current` | `INR_PCAP` (`INR/cap`) | 34 States & UTs, FY `2016-17`–`2024-25` (`A`) |
| `IN_STATE_PC_NSDP_GROWTH_PCT` | Growth of Per Capita NSDP at Current Prices | `tab1.11b.pdf` | State DES / MoSPI (via MoF ES) | `2011-12` / `rate_pct` | `PCT_YOY` (`% YoY`) | 34 States & UTs, FY `2016-17`–`2024-25` (`A`) |
| `IN_STATE_GSDP_CONST_GROWTH_PCT` | Real GSDP Growth (Selected Major States) | `tab8.9a.pdf` | MoSPI / NSO (via MoF ES) | `2011-12` / `rate_pct` | `PCT_YOY` (`% YoY`) | 20 Major States, FY `2023-24`–`2024-25` (`A`) |
| `IN_STATE_PLFS_LFPR_CWS_PCT` | State LFPR (Age 15+, CWS) | `tab8.10.pdf` | MoSPI NSO PLFS | Current Weekly Status (`rate_pct`) | `PCT` (`%`) | 22 States/UTs + All-India, `2025-26 Q1–Q2` (`Q`) |
| `IN_STATE_PLFS_WPR_CWS_PCT` | State WPR (Age 15+, CWS) | `tab8.11.pdf` | MoSPI NSO PLFS | Current Weekly Status (`rate_pct`) | `PCT` (`%`) | 22 States/UTs + All-India, `2025-26 Q1–Q2` (`Q`) |
| `IN_STATE_PLFS_UR_CWS_PCT` | State Unemployment Rate (Age 15+, CWS) | `tab8.12.pdf` | MoSPI NSO PLFS | Current Weekly Status (`rate_pct`) | `PCT` (`%`) | 22 States/UTs + All-India, `2025-26 Q1–Q2` (`Q`) |

---

## 4. Live PostgreSQL Pipeline Execution Results (`RAW → STAGING → VALIDATED → ANALYTICS`)

Executed via `backend/scripts/run_state_economic_etl.py`:

- **Total Staged Observations (`staging.staging_observations`):** `1,376`
- **Total Core Observations (`core.economic_observations`):** `1,302`
  - **Valid non-missing sub-national state/UT observations:** `1,259`
  - **Valid non-missing All-India (`IND`) PLFS observations:** `6`
  - **Official `NA` cells preserved as `is_missing=True` (`NULL`):** `37` (never replaced with zero)
- **Quarantined Rows (`dq_state='QUARANTINED'`, `AWAITING_VALIDATION`):** `74` (genuine FY `2020-21` COVID-19 macroeconomic contractions and sharp pre-pandemic shifts flagged by `DQ_STATISTICAL_OUTLIER` MAD `z > 4.0`, preserved in staging rather than silently bypassed or dropped)
- **Analytics Snapshots Refreshed (`analytics.analytics_indicator_snapshots`):** `259` segments

### Verified Spotlight: Telangana (`IN-TG`, LGD Code `36`, Valid From `2014-06-02`)

- **Core Non-Missing Observations Loaded:** `39` (`2016-17` to `2024-25` NSDP & Per-Capita NSDP; `2025-26 Q1–Q2` Quarterly PLFS)
- **Latest Values Displayed:**
  - NSDP (Current Prices, 2011-12 Base, `2024-25`): **`₹1,487,039 Cr`** (`+12.01% YoY`)
  - Per-Capita NSDP (Current Prices, 2011-12 Base, `2024-25`): **`₹387,623`** (`+11.48% YoY`)
  - PLFS (`2025-26 Q2`, Age 15+ CWS): LFPR **`51.4%`**, WPR **`46.8%`**, UR **`8.9%`**
- **Quarantined (`AWAITING_VALIDATION`):** `3` rows for FY `2020-21` (`NSDP ₹850,421/848,736` COVID check / `-1.76%` NSDP growth / `-2.42%` PC-NSDP growth).
- **Domains Honestly Classified as `OFFICIAL_EXISTS_AWAITING_INGESTION`:** Real GSDP Constant Growth (excluded from the 20-state Table `8.9A`), GSDP Nominal Levels & Sectoral GVA (RBI HBS `21T–25T` / MoSPI NAS), and `2022-23` Rebased State Accounts.

### Historical Breaks & Base-Year Safeguards Enforced

- **Andhra Pradesh & Telangana (June 2, 2014 bifurcation):** Both regions carry `valid_from = 2014-06-02`; Economic Survey state tables begin post-bifurcation (`2016-17`+); pre-2014 standalone Telangana series is marked `GENUINELY_UNAVAILABLE`.
- **Jammu & Kashmir (`IN-JK`) & Ladakh (`IN-LA`) (October 31, 2019 reorganization):** `IN-LA` enforces `valid_from = 2019-10-31` and integrates `2022-23` & `2023-24` NSDP/Per-Capita NSDP (`₹5,609 Cr`, `₹7,295 Cr`, `₹186,970`, `₹242,360`) with `2024-25 NA` preserved as `is_missing=True`, while pre-2019 standalone Ladakh data is marked `GENUINELY_UNAVAILABLE`. J&K pre-`2019-20` estimates include erstwhile Ladakh as footnoted in `ES_2025_26`.
- **Dadra & Nagar Haveli (`IN-DN`), Daman & Diu (`IN-DD`), Combined UT (`IN-DH`), Lakshadweep (`IN-LD`):** Survey boundaries preserved; merged polygons `IN-DN`/`IN-DD` and omitted `IN-LD` report `GENUINELY_UNAVAILABLE` rather than synthetic padding; merged `IN-DH` (`valid_from = 2020-01-26`) reports `OFFICIAL_EXISTS_AWAITING_INGESTION`.
- **Base-Year Isolation:** Methodology codes bind strictly to `base_year="2011-12"` (`current` or `rate_pct`) so `compare_series` rejects cross-base (`2011-12` vs `2022-23`) or cross-price-basis (`current` INR vs `% YoY` growth) mixing.

---

## 5. Sub-National 4-Tier Coverage Summary (38 Registered Entities)

Across `GET /api/v1/economy/regional`:
- `INTEGRATED_OFFICIAL_DATA`: **`34`** entities (28 States + 6 UTs: `IN-AN`, `IN-CH`, `IN-DL`, `IN-JK`, `IN-LA`, `IN-PY`)
- `OFFICIAL_EXISTS_AWAITING_INGESTION`: **`1`** state-level entity (`IN-DH`) — plus domain-level pending feeds (`GSDP Levels`, `Sectoral GVA`, `2022-23 NAS`) across all states
- `AWAITING_VALIDATION`: Dynamically surfaced via `quarantined_count` / `quarantined_periods` (`74` COVID-era rows across states)
- `GENUINELY_UNAVAILABLE`: **`3`** boundary entities (`IN-DN`, `IN-DD`, `IN-LD`) plus pre-formation periods and official `NA` cells

---

## 6. Verification Results

- **Backend Automated Tests (`pytest -q` against `economic_pulse_test`):** **77 passed, 0 failed** (`tests/test_state_economic_data.py` + full Phases 1–9 regression suite).
- **Frontend Production Build (`npm run build`):** **Passed** (`vite build` succeeded cleanly).
- **Live API Check (`GET http://127.0.0.1:8000/api/v1/economy/regional?region_code=IN-TG`):** Returned `HTTP 200`, `status: AVAILABLE`, `39` verified Telangana observations, `3` quarantined COVID rows, and all 6 domain classifications.
- **Live UI Check (`http://127.0.0.1:3000/#regional`):** Verified sage/forest-olive choropleth map highlighting Telangana (`#3F4A30` fill with `#C5A059` gold border), 7 verified Telangana indicator cards, COVID `AWAITING_VALIDATION` banner, 6-row domain coverage classification matrix, `8-Hop Official Observation Lineage` provenance modal with SHA-256 verification, and compatibility-guarded multi-state comparison chart (`IN-TG`, `IN-AP`, `IN-KA`, `IN-MH`, `IN-TN`, 0 console/network errors).

---

## 7. Key Files Added or Updated

- [canonical_dimensions_catalog.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/data/canonical_dimensions_catalog.py)
- [dimension_seed_service.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/services/dimension_seed_service.py)
- [economic_survey_pdf.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/pipelines/parsers/economic_survey_pdf.py)
- [formats.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/pipelines/connectors/formats.py)
- [factory.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/pipelines/factory.py)
- [staging.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/pipelines/staging.py)
- [economic_analysis_service.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/services/economic_analysis_service.py)
- [economy.py schema](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/schemas/economy.py)
- [economy.py endpoint](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/endpoints/economy.py)
- [run_state_economic_etl.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/scripts/run_state_economic_etl.py)
- [test_state_economic_data.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/tests/test_state_economic_data.py)
- [IndiaStateMap.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/maps/IndiaStateMap.jsx)
- [RegionalAnalysisPage.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/pages/RegionalAnalysis/RegionalAnalysisPage.jsx)
