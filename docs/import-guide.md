# CSV import

The importer works locally and is resumable by stable `batchId + sourceRowId`.

1. Parse quoted delimiters, multiline fields, and UTF-8 text without dropping rows.
2. Preview and explicitly map transaction date, description, amount/sign, currency, account,
   category, and optional payment mode. Imported payment-mode mappings use stable payment-mode IDs;
   mode names are display labels and are not inferred.
3. Configure date format, decimal/grouping separators, and positive/negative convention.
4. Validate every row. Missing account, currency, or incompatible signs are errors, never inferred.
5. Fingerprint source values and detect candidates already posted.
6. Confirm valid rows; skipped and invalid rows remain visible in the import audit.
7. Post each batch atomically, or commit idempotent chunks with the same batch ID.

`ImportAdapter` is the bank-format extension point. It may only propose mappings; the caller still
confirms missing business fields. Native bank adapters and PDF/OFX/QIF are Phase 2/3 items.
