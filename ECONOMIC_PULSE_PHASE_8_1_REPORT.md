# Economic Pulse — Phase 8.1 Report
## Official Indian Macroeconomic Data Expansion

**Date:** December 6, 2026  
**Branch:** `feature/official-economic-datasets`  
**Status:** Complete (with explicit source/licensing boundaries documented)

---

### 1. Summary

Phase 8.1 expanded canonical units, geographic dimensions, and open official macroeconomic indicator coverage across monetary/banking, inflation, national accounts, fiscal, employment, industrial, and external sector series while strictly enforcing licensing, TLS security, and access-control boundaries.

### 2. Live Official Source Audit & Expansion Results

1. **Expanded Verified World Bank WDI Series (`CC BY 4.0`, `api.worldbank.org/v2`):**
   - Expanded [canonical_dimensions_catalog.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/data/canonical_dimensions_catalog.py) from `6` to **30 verified multi-decade official indicators** mapped into canonical schema:
     - **Monetary, Banking & FX (`6`):** `WB_LENDING_INTEREST_RATE_PCT` (`FR.INR.LEND`), `WB_REAL_INTEREST_RATE_PCT` (`FR.INR.RINR`), `WB_BROAD_MONEY_PCT_GDP` (`FM.LBL.BMNY.GD.ZS`), `WB_PRIVATE_CREDIT_PCT_GDP` (`FS.AST.PRVT.GD.ZS`), `WB_FX_RESERVES_USD` (`FI.RES.TOTL.CD`), `WB_FX_INR_PER_USD` (`PA.NUS.FCRF`).
     - **Inflation (`3`):** `WB_INFLATION_CPI_PCT` (`FP.CPI.TOTL.ZG`), `WB_CPI_INDEX_2010` (`FP.CPI.TOTL`), `WB_GDP_DEFLATOR_PCT` (`NY.GDP.DEFL.KD.ZG`).
     - **National Accounts, GVA, Savings & Investment (`9`):** Nominal/Real GDP & Growth, Nominal & Constant 2015 GDP/Capita (`NY.GDP.PCAP.KD`), Agriculture GVA (`NV.AGR.TOTL.ZS`), Services GVA (`NV.SRV.TOTL.ZS`), Gross Fixed Capital Formation (`NE.GDI.FTOT.ZS`), Gross Savings (`NY.GNS.ICTR.ZS`).
     - **Fiscal (`2`):** Tax Revenue % GDP (`GC.TAX.TOTL.GD.ZS`), Central Govt Debt % GDP (`GC.DOD.TOTL.GD.ZS`).
     - **Employment (`2`):** Unemployment Rate ILO est. (`SL.UEM.TOTL.ZS`), Total Labor Force (`SL.TLF.TOTL.IN`).
     - **Industrial & External (`7`):** Industry GVA (`NV.IND.TOTL.ZS`), Manufacturing GVA (`NV.IND.MANF.ZS`), Manufacturing Growth (`NV.IND.MANF.KD.ZG`), Exports % GDP (`NE.EXP.GNFS.ZS`), Imports % GDP (`NE.IMP.GNFS.ZS`), Current Account Balance % GDP (`BN.CAB.XOKA.GD.ZS`), FDI Net Inflows (`BX.KLT.DINV.CD.WD`).
     - **Demographics (`1`):** Total Population (`SP.POP.TOTL`).
   - Added canonical units (`INDEX_2010_100`, `INR_PER_USD`, `USD_PCAP_CONST_2015`, `USD_FLOW_CURR`, `USD_BN_FLOW_CURR`) and updated [worldbank.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/pipelines/connectors/worldbank.py) query serialization to avoid Cloudflare HTTP 502 cache rejections on initial page retrieval.

2. **Verified Source Blockers & Remaining Restrictions (Never Bypassed):**
   - **MoSPI e-Sankhyiki (`api.mospi.gov.in`):** Endpoint responds (`HTTP 200`), awaits `MOSPI_ESANKHYIKI_EMAIL`/`MOSPI_ESANKHYIKI_PASSWORD` credentials for JWT access to monthly CPI (`2024=100`), NAS (`2022-23`), IIP, PLFS, and ASI endpoints.
   - **DPIIT Office of Economic Adviser (`eaindustry.nic.in`):** Direct automated fetch blocked by upstream TLS certificate chain issue (`CERTIFICATE_VERIFY_FAILED`); TLS verification intentionally preserved without disabling certificate checks.
   - **OGD `data.gov.in` (`api.data.gov.in`):** Timed out in probe / requires `OGD_DATA_GOV_API_KEY`.
   - **OECD SDMX (`sdmx.oecd.org`):** Returned `HTTP 403`/`406` on direct client probes.
   - **RBI DBIE, CGA, MoF Budget, DGCI&S TradeStat, SEBI, AP DES:** Preserved inactive pending legal redistribution review / PDF parser approval.
   - **NSE & BSE:** Permanently disabled (`COMMERCIAL_LICENSE_REQUIRED`).
