# Economic Pulse — Local Versioned Raw Data Archive

This directory stores immutable original payloads and binary files downloaded from official statistical institutions (`XLSX`, `CSV`, `PDF`, `NetCDF`, `XML`, `JSON` extracts) referenced by `raw.raw_dataset_records.raw_blob_uri`.

## Rules
1. **Kept Outside Git:** All subdirectories and downloaded archives inside `backend/data_raw/` are ignored by `.gitignore`. Never commit raw datasets or binary archives.
2. **Versioned & Immutable Layout (Never Overwrite):**
   `backend/data_raw/<INSTITUTION_CODE>/<DATASET_CODE>/<YYYY-MM-DD>/<SHA256_PREFIX>_<ORIGINAL_FILENAME>`
3. **Sidecar Provenance Manifest:** Each stored binary archive is accompanied by `<SHA256_PREFIX>_<ORIGINAL_FILENAME>.meta.json` recording `dataset_code`, `source_url`, `retrieved_at` (UTC ISO-8601), `http_status`, `content_type`, `byte_size`, and full `payload_sha256`.
4. **No Datasets Downloaded Yet:** Populated strictly during authorized Phase 5+ ETL ingestion runs.
