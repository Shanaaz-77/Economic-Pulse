# Economic Pulse — Evidence Room Intelligence Overhaul Report

**Repository:** `C:\Users\Sasi-Arc\Downloads\Economic-Pulse-Git`  
**Branch:** `feature/official-economic-datasets`  
**Module:** Evidence Room (`#evidence`, `EvidenceRoomPage.jsx`, `ClaimVerificationService`, `/api/v1/economy/claims*`)

---

## 1. Original Defects & Root Causes Identified (Part 1 Audit)

1. **Narrow Parsing & Naive Claim Taxonomy:**  
   `ClaimVerificationService._parse_claim_intent` previously recognized only `6` indicator keyword families and `4` transition patterns (`continuous_increase`, `continuous_decrease`, `net_increase`, `net_decrease`), returning `"UNVERIFIED"` for Debt, Tax Revenue, Exports, Imports, Current Account, FX (`USD/INR`), Unemployment, Labour Force, and Subnational State NSDP/GSDP series, while lacking support for comparative, threshold, growth/recovery, distributional, causal-attribution, and global ranking claims.
2. **Parser Precedence & Currency-vs-Country Collisions (Caught During Live Audit):**  
   - Checking generic `"gdp" in lower` before specific `"as a share of GDP"` series (`debt`, `tax revenue`, `exports`, `imports`) misclassified fiscal/external claims as `WB_GDP_CURRENT_USD`.
   - Matching `\bus\b` inside `"US dollar"` misclassified `"The Indian rupee depreciated against the US dollar"` as a cross-country comparison against `USA`.
   - Matching `"state"` in `"United States"` misclassified `"United States GDP growth"` as `IN_STATE_GSDP_CONST_GROWTH_PCT`.
   - Mapping `"labour force participation"` to `WB_LABOR_FORCE_TOTAL` (`PERSONS`) risked conflating headcount with participation rate (`%`).
3. **Omitted Calendar Gaps & Staging Quarantine Blind Spots:**  
   Selecting `valid_pts[-years:]` stripped out omitted/quarantined calendar years (such as `2020 = -5.78%` quarantined in `staging.staging_observations` for `WB_GDP_GROWTH_PCT` and `2019–2021` `NULL`s in `WB_TAX_REVENUE_PCT_GDP`), allowing uninterrupted-trend claims to overlook missing periods.
4. **Missing Statistical Safeguards & Provenance Surface:**  
   Lacked explicit checks blocking Nominal vs Real GDP comparisons, incompatible base years/frequencies, causal claims without econometric identification, and ranking claims lacking multi-country universe coverage, as well as observation-level raw URL / SHA-256 / historical revision counts and percentage-point (`pp`) vs `%` change separation.
5. **Minimal Curated Library & Non-Interactive UI:**  
   `DEFAULT_CURATED_CLAIMS` held only `4` claims, and `EvidenceRoomPage.jsx` lacked data visualizations, a traceable observation table with 8-hop `ProvenanceModal` inspection, interactive geography/year exploration controls, and Draft->Invalidate->Re-Evaluate state discipline.

---

## 2. Architecture & Files Changed

### Backend (`backend/`)
- **`app/services/claim_verification_service.py`**
  - Implemented 9 claim categories (`directional`, `continuous_trend`, `comparative`, `threshold`, `growth_magnitude`, `fiscal`, `distributional`, `causal`, `ranking`, plus `ambiguous`) and all 7 explicit `verification_outcome` values (`SUPPORTED`, `CONTRADICTED`, `PARTIALLY_SUPPORTED`, `MIXED_EVIDENCE`, `INSUFFICIENT_EVIDENCE`, `NOT_VERIFIABLE`, `CAUSAL_CLAIM_REQUIRES_IDENTIFICATION`) while preserving PostgreSQL `analytics.evidence_claims.verdict_status` constraint compatibility.
  - Enforced strict compatibility guards (Nominal vs Real GDP, Monthly vs Annual unaggregated mixes, mismatched base years/units, causal identification block, global ranking peer-universe block, annual calendar-gap synthesis, `staging.staging_observations` quarantine surfacing, and historical `is_latest_for_period=False` revision counts).
  - Expanded `DEFAULT_CURATED_CLAIMS` to **33** domain-categorized candidate claims evaluated directly against PostgreSQL.
- **`app/schemas/economy.py` & `app/api/v1/endpoints/economy.py`**
  - Extended `PublicClaimEvidencePoint` and `PublicClaimVerificationResponse` with parsed interpretation, transition summary metrics, `period_rows`, `comparison_series`, `distribution_rows`, `chart_type`, `conclusions_supported`, `conclusions_not_supported`, `compatibility_checks`, `clarification_prompt`, and `provenance_summary`.
  - Updated `GET /api/v1/economy/claims`, `GET /api/v1/economy/claims/evaluate`, and `GET /api/v1/economy/claims/{claim_id}` to support optional `region_code`, `start_year`, `end_year`, and `years` parameters with validation (`400`/`422`).
- **`tests/test_evidence_room.py`**
  - Added automated suite testing all 16 scenarios: overall increase/decrease, continuous increase, intervening decline, missing calendar gaps, contradicting evidence, threshold band, cross-country comparative, incompatible base years, incompatible frequencies, nominal vs real block, causal block, ranking block, ambiguous clarification prompt, full raw SHA-256 provenance, and historical data revisions.

### Frontend (`frontend/src/`)
- **`services/economyService.js`**: Extended `evaluateClaim` and `getClaimDetail` to forward geography/period query overrides and `AbortSignal`.
- **New Modular Components (`frontend/src/components/evidence/`)**:
  - `ClaimSearchAndFiltersBar.jsx` (Section A: custom claim bar, Quick Examples, Geography Scope, Historical Period Override, Evaluate/Re-Evaluate & Clear buttons, Draft->Invalidate->Re-Evaluate guard)
  - `ClaimVerdictAndInterpretationPanel.jsx` (Section B & Interpretation: 7 verification outcomes, parsed metadata cards, net/transition/missing/quarantined counts, Supported vs Cannot-Be-Drawn conclusions)
  - `ClaimEvidenceChartPanel.jsx` (Section D: Recharts `trend`, `continuous` delta bars + level, `threshold` target ceiling/band `ReferenceLine`s, `comparative` multi-series line chart, and `distributional` state dispersion bar chart with `connectNulls={false}`)
  - `ClaimObservationsTablePanel.jsx` (Section C & E: Supporting vs Contradicting panels + Period | Value | Change | Assessment | Source | Inspect Lineage table wired to `ProvenanceModal`)
  - `ClaimMethodologyAndProvenancePanel.jsx` (Section F & G: Statistical compatibility checks, limitations, revision history, vintage metadata, raw URLs, and SHA-256 fingerprints)
- **`pages/EvidenceRoom/EvidenceRoomPage.jsx`**: Orchestrates the 33-claim domain-filterable catalog, interactive evaluation workspace, Official Data Governance Registry table, and `ProvenanceModal`.

---

## 3. All 33 Curated Claims & Observed Availability (`GET /api/v1/economy/claims`)

Verified live against `http://127.0.0.1:8000/api/v1/economy/claims` (`CURATED CLAIMS COUNT=33`):

| Claim Code | Domain | Verified Outcome | Indicator | Span | Notes / Gaps |
|---|---|---|---|---|---|
| `IND_REAL_GDP_INCREASED_5Y` | GDP & Economic Growth | `SUPPORTED` | `WB_GDP_CONSTANT_2015_USD` | `2021..2025` | `4/4` transitions aligned |
| `IND_GDP_GROWTH_CONTINUOUSLY_POSITIVE_5Y` | GDP & Economic Growth | `PARTIALLY_SUPPORTED` | `WB_GDP_GROWTH_PCT` | `2019..2025` | Flags `2020 (-5.78%)` quarantined in staging |
| `IND_GDP_PER_CAPITA_INCREASED_5Y` | GDP & Economic Growth | `SUPPORTED` | `WB_GDP_PER_CAPITA_CURRENT_USD` | `2021..2025` | `4/4` transitions aligned |
| `IND_NOMINAL_GDP_INCREASED_5Y` | GDP & Economic Growth | `SUPPORTED` | `WB_GDP_CURRENT_USD` | `2021..2025` | `4/4` transitions aligned |
| `IND_GDP_GROWTH_DECLINED_2020` | GDP & Economic Growth | `INSUFFICIENT_EVIDENCE` | `WB_GDP_GROWTH_PCT` | `2019..2020` | Only `2019` in Core; `2020 (-5.78%)` quarantined in staging |
| `IND_GROWTH_RECOVERED_COVID` | GDP & Economic Growth | `PARTIALLY_SUPPORTED` | `WB_GDP_GROWTH_PCT` | `2018..2025` | Post-2020 positive rebound verified; flags 2020 quarantine |
| `IND_POPULATION_CONTINUOUS_5Y` | GDP & Economic Growth | `SUPPORTED` | `WB_POPULATION_TOTAL` | `2021..2025` | `4/4` monotonic rises |
| `IND_INFLATION_CONTINUOUS_5Y` | Inflation & Cost of Living | `CONTRADICTED` | `WB_INFLATION_CPI_PCT` | `2021..2025` | `1` rise vs `3` declines (`-2.73 pp`) |
| `IND_INFLATION_EXCEEDED_RBI_6PCT` | Inflation & Cost of Living | `PARTIALLY_SUPPORTED` | `WB_INFLATION_CPI_PCT` | `2020..2025` | `2` periods >6% (`2020`, `2022`), `4` periods <=6% |
| `IND_FOOD_VS_HEADLINE_INFLATION` | Inflation & Cost of Living | `INSUFFICIENT_EVIDENCE` | `None` | `N/A` | MoSPI CFPI food index awaits e-Sankhyiki portal access |
| `IND_INFLATION_DECLINED_LATEST` | Inflation & Cost of Living | `SUPPORTED` | `WB_INFLATION_CPI_PCT` | `2022..2025` | `3/3` transitions declined |
| `IND_INFLATION_WITHIN_RBI_BAND` | Inflation & Cost of Living | `PARTIALLY_SUPPORTED` | `WB_INFLATION_CPI_PCT` | `2018..2025` | `6` inside `[2%, 6%]`, `2` outside |
| `IND_UNEMPLOYMENT_DECLINED_ILO` | Employment | `PARTIALLY_SUPPORTED` | `WB_UNEMPLOYMENT_ILO_PCT` | `2014..2018` | `2` declines vs `2` increases; ILO ends `2018` |
| `IND_LFPR_INCREASED` | Employment | `INSUFFICIENT_EVIDENCE` | `None` | `N/A` | National LFPR % un-ingested (`WB_LABOR_FORCE_TOTAL` is headcount) |
| `IND_GENDER_LFPR_TRENDS` | Employment | `INSUFFICIENT_EVIDENCE` | `None` | `N/A` | Male/Female PLFS disaggregation absent |
| `IND_URBAN_RURAL_UNEMPLOYMENT` | Employment | `INSUFFICIENT_EVIDENCE` | `None` | `N/A` | Rural/Urban unemployment disaggregation absent |
| `IND_GOVT_DEBT_INCREASED_PCT_GDP` | Fiscal Economy | `MIXED_EVIDENCE` | `WB_CENTRAL_GOVT_DEBT_PCT_GDP` | `2014..2018` | `1` increase vs `3` decreases; WDI ends `2018` |
| `IND_FISCAL_DEFICIT_DECLINED` | Fiscal Economy | `INSUFFICIENT_EVIDENCE` | `None` | `N/A` | CGA Fiscal Deficit (% GDP) awaits institutional ingestion |
| `IND_TAX_REVENUE_IMPROVED` | Fiscal Economy | `MIXED_EVIDENCE` | `WB_TAX_REVENUE_PCT_GDP` | `2014..2022` | `4` aligned, `4` diverged, `3` missing years (`2019–2021`) |
| `IND_INTEREST_PAYMENTS_REVENUE` | Fiscal Economy | `INSUFFICIENT_EVIDENCE` | `None` | `N/A` | CGA / RBI interest-to-revenue series un-ingested |
| `IND_CURRENT_ACCOUNT_IMPROVED` | External Sector | `PARTIALLY_SUPPORTED` | `WB_CURRENT_ACCOUNT_PCT_GDP` | `2021..2025` | `3` aligned, `1` diverged |
| `IND_EXPORTS_INCREASED_5Y` | External Sector | `PARTIALLY_SUPPORTED` | `WB_EXPORTS_PCT_GDP` | `2021..2025` | `2` rises, `2` declines |
| `IND_IMPORTS_INCREASED_5Y` | External Sector | `MIXED_EVIDENCE` | `WB_IMPORTS_PCT_GDP` | `2021..2025` | `2` rises, `2` declines |
| `IND_RUPEE_DEPRECIATED_5Y` | External Sector | `SUPPORTED` | `WB_FX_INR_PER_USD` | `2021..2025` | `4/4` periods moved higher in `INR/USD` |
| `IND_CRUDE_OIL_CAUSED_IMPORT_BILL` | External Sector | `CAUSAL_CLAIM_REQUIRES_IDENTIFICATION` | `WB_IMPORTS_PCT_GDP` | `N/A` | Enforces non-causal identification safeguard |
| `IND_STATE_INCOME_DISPARITIES_WIDENED` | Social & Regional | `PARTIALLY_SUPPORTED` | `IN_STATE_PC_NSDP_CURRENT_INR` | `2016-17..2023-24` | Cross-state spread `+₹180,634` (`6` widened, `1` narrowed) |
| `IND_STATES_DIFFERENT_GROWTH` | Social & Regional | `SUPPORTED` | `IN_STATE_GSDP_CONST_GROWTH_PCT` | `2023-24..2024-25` | Cross-state real GSDP growth spread verified |
| `IND_STATE_POPULATION_VARIATION` | Social & Regional | `INSUFFICIENT_EVIDENCE` | `None` | `N/A` | State-level population series un-ingested |
| `IND_GDP_GROWTH_EXCEEDED_WORLD` | Global Comparisons | `INSUFFICIENT_EVIDENCE` | `WB_GDP_GROWTH_PCT` | `N/A` | `WLD` GDP growth absent in Core PostgreSQL |
| `IND_GDP_GROWTH_EXCEEDED_USA` | Global Comparisons | `SUPPORTED` | `WB_GDP_GROWTH_PCT` | `2021..2025` | `IND > USA` in `5/5` overlapping years |
| `IND_GDP_PER_CAPITA_BELOW_USA` | Global Comparisons | `INSUFFICIENT_EVIDENCE` | `WB_GDP_PER_CAPITA_CURRENT_USD` | `N/A` | `USA` GDP per capita un-ingested |
| `IND_INFLATION_DIFFERED_USA` | Global Comparisons | `PARTIALLY_SUPPORTED` | `WB_INFLATION_CPI_PCT` | `2019..2024` | `IND > USA` in `5/6` years (2022 USA exceeded IND) |
| `IND_THIRD_LARGEST_ECONOMY_RANK` | Global Comparisons | `NOT_VERIFIABLE` | `WB_GDP_CURRENT_USD` | `N/A` | Multi-country universe & PPP basis required |

---

## 4. Verification & Test Results

- **Full Backend Pytest Suite (`economic_pulse_test`):**  
  `& '.venv\Scripts\python.exe' -m pytest -q` → **`87 passed, 12 warnings in 180.03s`** (0 failed, 0 skipped), including all new tests in `tests/test_evidence_room.py` and existing `tests/test_intelligence_engines.py` / `tests/test_economy_api.py`.
- **Frontend Production Build:**  
  `npm run build` in `frontend/` → **exited with code `0`** (`2432` modules transformed in `17.16s`).
- **Live Browser Verification (`http://127.0.0.1:3000/#evidence`):**
  - Verified all `33` curated claims and `7`-domain filter (`All Domains` through `Global Comparisons`).
  - Verified visual charts (`continuous`, `threshold` with ReferenceLines, `distributional` state bars, `comparative` dual-line), `CAUSAL_CLAIM_REQUIRES_IDENTIFICATION`, `NOT_VERIFIABLE`, and `INSUFFICIENT_EVIDENCE` clarification prompts.
  - Clicked **Inspect** on `2022` `WB_INFLATION_CPI_PCT` → confirmed `8-Hop Official Observation Lineage` (`ProvenanceModal`) displayed source URL, SHA-256 checksum (`2d4ade48...`), `WB_2026-11-11 (Actual)`, and `DQ_ALL_CHECKS [INFO / PASSED]`.
  - Verified custom claim input, `Start Yr`/`End Yr` (`2018–2024`), Geography Scope override (`IND` → `USA`), Draft->Invalidate->Re-Evaluate workflow, **Clear** reset, cross-route regression checks (`#home`, `#indicators`, `#markets`, `#regional`, `#relationships`, `#evidence`), **0 uncaught console errors**, and **0 HTTP 4xx/5xx API failures**.

---

## 5. Remaining Data Blockers (Honest Gaps)
- Direct domestic series not yet ingested via open programmatic feeds — MoSPI CFPI Food Inflation, MoSPI National/Gender/Sectoral PLFS (`%`), CGA Fiscal Deficit & Interest Payments, `WLD` GDP growth, `USA` GDP per capita, multi-country nominal/PPP GDP ranking tables, and State population series — are explicitly surfaced as `INSUFFICIENT_EVIDENCE` or `NOT_VERIFIABLE` rather than approximated or hardcoded.
