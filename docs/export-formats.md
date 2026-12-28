# XLSX and PDF export formats

**Status:** implemented

This document is the architecture decision for report XLSX/PDF exports. Builders must consume
the reporting package DTO, never rebuild money or balances in the mobile app.

## Library decision

The implementation dependencies are:

| Format | Library | Approved version | License | Use |
| --- | --- | --- | --- | --- |
| XLSX | SheetJS Community Edition | `xlsx@0.20.3` from the official CDN tarball | Apache-2.0 | Build a real `.xlsx` workbook with an array output; no Node-only file API |
| PDF | `pdf-lib` | `1.17.1` | MIT | Build a fixed-layout PDF in pure JavaScript |
| PDF font | `@pdf-lib/fontkit` | `1.1.1` | MIT | Embed a bundled Unicode TTF in the PDF |

The repository manifest pins the SheetJS official CDN tarball
`https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`. The stale registry alias `xlsx@0.18.5`
is not used. `pdf-lib` and `@pdf-lib/fontkit` are pinned in `@expense/import-export`.

`pdf-lib` is a pure-JavaScript package with no native module or Expo plugin. It is serialized to
`Uint8Array`, then written and shared with the existing Expo file-system and sharing APIs.
`expo-print` is rejected for the report/PDF adapter because native HTML-print engines differ across
platforms and do not give this repository a fixed coordinate layout.

Both Android and iOS use the same document bytes and layout. Web is outside this MVP. The
implementation returns `EXPORT_PLATFORM_UNSUPPORTED` for web rather than attempting a browser-only
implementation.

## Shared export contract

Every export is derived from `ExecutableReportEnvelope` from `@expense/reporting`. Any export
adapter must not accept mutable account balances or recalculate ledger totals.

The effective export request contains:

- `workspaceId`
- `kind`
- `dateRange`: `ALL_TIME`, or inclusive `CUSTOM` with `from` and `through`
- `reportingCurrency`
- `accountIds`
- `categoryIds`
- `paymentModeIds`
- `transactionTypes`
- `refundPolicy`: `ORIGINAL_DATE` or `REFUND_DATE`
- `generatedAt`: the reporting envelope timestamp, already UTC ISO
- `filterSummary`
- `schemaVersion`
- `empty`
- `summary`
- `rows`

`refundPolicy` is a required field on `ReportParameters`. The reporting service applies it
consistently and includes it in the export metadata; it must not infer a policy from the destination
account or UI state. The selected refund policy is an effective
report policy, while historical refund relationships remain immutable and can continue to carry
their persisted original/refund attribution policy. The export adapter must preserve, rather than
reinterpret, the reporting envelope result.

The export format version is `1`. The package DTO and format metadata must remain serializable and
reusable across XLSX, PDF, and future export adapters.

## Exact amount and currency semantics

Money never crosses an export adapter as a JavaScript `number` for display or arithmetic.

The source `Money` value contains:

- `amountMinor: number`, already safe-integer validated
- `currency`
- `scale`

Export columns are always separate and text:

- `Amount Minor`: canonical integer string, for example `"12345"` or `"-300"`
- `Currency`: ISO currency code
- `Scale`: decimal scale as integer string
- `Amount Display`: exact decimal string without floating-point arithmetic

The exact display conversion uses `BigInt(amountMinor)` and `scale`. For scale `2`, `12345` displays
as `"123.45"` and `-300` displays as `"-3.00"`. Scale `0` has no decimal point. If scale is `4`,
`12345` displays as `"1.2345"`. There is no rounding, scientific notation, or locale insertion.

XLSX amount cells are text cells, not Excel numeric cells. PDF amount cells are drawn as text.
The converted amount is separate from every original amount. A report row with multiple original
amounts produces one XLSX/PDF data row per original amount, repeated with the same key, label,
converted amount, and source-entry IDs.

## XLSX layout

An export produces one workbook named from the report kind, for example
`Expense-2026-01-01-2026-01-31.xlsx`. Sheet names are fixed:

1. `Metadata`
2. `Summary`
3. `Data`

### Metadata sheet

The first two columns are `Field` and `Value`. The fields occur in this exact order:

1. `Export Format Version`
2. `Report Schema Version`
3. `Report Kind`
4. `Workspace ID`
5. `Date Range`
6. `Reporting Currency`
7. `Account IDs`
8. `Category IDs`
9. `Payment Mode IDs`
10. `Transaction Types`
11. `Refund Policy`
12. `Generated At`
13. `Filter Summary`
14. `Empty`
15. `Flattened Data Row Count`

`Date Range` is `ALL_TIME` or `CUSTOM:<from>|<through>`. ID lists are pipe-separated in parameter
order. `Category IDs` lists the filter the user requested, exactly as the report received it. A parent
ID there is not expanded into its leaves in this field; the expansion is reflected in the data rows.
`Generated At` is copied verbatim. Boolean `Empty` is `true` or `false` text.

Category full paths are an optional additional field, the 16th Metadata row, present only when the
caller supplies `categoryPaths` for a `CATEGORY` report. It is appended after `Flattened Data Row
Count`, so the positions of the fields above do not change:

16. `Category Paths` (optional): a compact JSON object text mapping each category ID that appears in
    the report rows to its display path, for example `{"coffee":"Food -> Coffee","food":"Food"}`.
    Keys are sorted; IDs not present in the rows are omitted. Paths are computed by the mobile app
    with the same `categoryPath` helper the UI uses. Root categories map to their own name.

The path is descriptive metadata only. Data row `Key` values remain the ledger category IDs, and
exports never change category IDs, amounts, or source-entry IDs. The field is absent for other report
kinds and when no paths are supplied. The Data sheet header is unchanged. The PDF layout has no
Category Paths field in this version.

### Summary sheet

The header is:

`Metric | Amount Minor | Currency | Scale | Amount Display`

Summary entries are sorted by metric key, and the first row is not an extra grand-total row. The
same exact `Money` conversion rules apply.

### Data sheet

The header is:

`Row Type | Key | Label | Depth | Original Amount Minor | Original Currency | Original Scale |
Original Amount Display | Converted Amount Minor | Converted Currency | Converted Scale |
Converted Amount Display | Source Entry IDs`

- `Row Type` is `ROW` or `CHILD`.
- `Depth` is `0` for a top-level row and `1+` for nested child rows.
- `Source Entry IDs` is pipe-separated in source order.
- Rows are emitted top-level first, then children in source order.
- A row with no original amount uses empty text in original amount and display columns.
- An original amount array is flattened into one row per original amount.
- A category report parent row is a `ROW` followed by its leaf rows as `CHILD` rows at `Depth` `1`,
  in the order the reporting service returns `childRows`. Each `CHILD` row carries its leaf key and
  its own exact amount. A standalone leaf is a `ROW` with no `CHILD` rows.
- Because parent amounts already include their children, a spreadsheet total must sum only `ROW`
  rows at `Depth` `0`. Summing every row double-counts each child inside its parent.
- `Flattened Data Row Count` counts `CHILD` rows as well as `ROW` rows.

Workbook properties use `Expense Tracker` as creator and the report `generatedAt` text as
`Title` metadata only; no Excel numeric date is stored for money or generated timestamps.

## PDF layout

The PDF page size is A4 landscape: 841.89 x 595.28 points. All outer margins are 36 points.
Text uses a bundled open-license Unicode TTF (Noto Sans, SIL OFL 1.1) embedded through fontkit.
The implementation includes the font bytes in the PDF export request or fails with
`EXPORT_FONT_MISSING`; the adapter must not silently switch fonts or replace unsupported Unicode.

Page 1 contains:

1. 18-point title: report label and reporting currency.
2. 8-point metadata block, two columns: kind, workspace, date range, reporting currency, refund
   policy, generated timestamp, and filter summary.
3. 9-point `Summary` heading.
4. A summary table with columns `Metric`, `Amount Minor`, `Currency`, `Scale`, `Amount Display`.
5. 9-point `Data` heading.
6. The data table.

Subsequent pages repeat the document title and a 7-point table header. The footer on every page,
in 7-point text, is `Expense Tracker`, `Generated <generatedAt>`, and `Page <n> of <total>`.

The data table columns and widths are fixed:

`Label 150 pt | Key 70 pt | Original Minor 85 pt | Original Currency 45 pt |
Original Scale 35 pt | Converted Minor 85 pt | Converted Currency 45 pt |
Converted Scale 35 pt | Source IDs 130 pt`

The PDF has no `Row Type` or depth column and does not indent nested rows. A category parent row is
followed by its `CHILD` leaf rows as separate rows with their own keys, so a reader can tell them
apart only by key and label. Use the XLSX export for a reliable parent/child distinction.

Text wraps inside cells; it is never clipped or truncated. Row height grows with wrapped content.
Pages use a deterministic top-down row order and are broken only between rows. The PDF has no
third-party web/HTML rendering.

An empty report uses the same metadata and summary pages, but replaces the data table with
`No report data for the selected filters.`. The PDF still exports; it is not an error.

## Empty reports and source data

For an envelope whose `empty === true` or whose rows are empty:

- XLSX contains the Metadata sheet, Summary sheet, and a Data sheet containing only the header and
  one text row `No report data for the selected filters.`
- PDF contains the metadata, summary, and explicit empty-state text.
- Neither format invents a zero row or a grand total.

XLSX and PDF must show any exact zero summary values returned by the reporting service.

## Large-data limits

An export adapter applies limits before workbook or PDF allocation:

- Maximum 10,000 flattened XLSX/PDF data rows. Parent `ROW`s and their `CHILD` rows both count, so a
  category report with nested rows reaches the limit sooner than its top-level row count suggests.
- Maximum 50,000 source-entry-ID values across the envelope.
- Maximum 200 characters in a row key or label.
- Maximum 25 MiB for the final serialized XLSX or PDF.

A limit failure throws `EXPORT_LIMIT_EXCEEDED` with the exact limit name and observed count/bytes.
There is no silent truncation, row sampling, or partial export. Summary/metadata data is included
within the serialized-size limit.

If a report exceeds a limit, the mobile flow may offer a narrower date/filter retry only through an explicit
UI action. The export function itself never changes the report parameters.

## Android/iOS behavior

The package:

1. Creates a temporary file in Expo app cache storage.
2. Writes binary `Uint8Array` bytes.
3. Calls `expo-sharing.shareAsync` for the user to share or save.
4. Uses `application/pdf` and `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`.
5. Supplies iOS UTIs `com.adobe.pdf` and `com.microsoft.Excel.xlsx`.
6. Does not upload or copy report data to a cloud service.
7. Never makes the temporary export available as persistent user data beyond cache lifetime.

Android and iOS use the same `.xlsx`/`.pdf` signatures and layout. Share-sheet cancellation is
`EXPORT_SHARE_CANCELLED` and is not presented as an accounting or file-generation failure. No
cancelled share is reported as a successful export.

No print dialog is used. Export creates a file even if no printer or Files handler is available.
If sharing is unavailable, the mobile flow shows `EXPORT_SHARE_FAILED` with a retry action.

## Explicit failures

All export failures use a stable typed export error code and a user-safe message:

| Code | Trigger | User-facing action |
| --- | --- | --- |
| `EXPORT_INVALID_REPORT` | Envelope or parameter/schema invalid; unsafe minor-unit value; unknown currency scale | Do not retry; regenerate the report |
| `EXPORT_LIMIT_EXCEEDED` | Flattened row/source-ID/label limit or final-size limit exceeded | Narrow filters and retry |
| `EXPORT_FONT_MISSING` | PDF font bytes not supplied or not readable | Retry after app resources are available |
| `EXPORT_SERIALIZATION_FAILED` | XLSX/PDF library cannot create the document | Retry; report app issue if repeated |
| `EXPORT_OUTPUT_TOO_LARGE` | Library output crossed the 25 MiB limit | Narrow filters and retry |
| `EXPORT_WRITE_FAILED` | Expo cache file cannot be created or written | Check storage and retry |
| `EXPORT_SHARE_CANCELLED` | User dismisses or cancels the native share sheet | No failure; leave report available |
| `EXPORT_SHARE_FAILED` | Sharing API rejects or sharing is unavailable | Retry or save locally where supported |
| `EXPORT_PLATFORM_UNSUPPORTED` | Export requested on web or an unsupported Expo platform | Use Android or iOS |

Raw library exceptions and file URIs must not be presented as generic success or as accounting
errors. A file may be considered successful only after byte generation and write completion; native
share cancellation does not create or destroy the temporary file.

## Prototype evidence

Package/API checks performed for this decision:

- `pdf-lib@1.17.1`: created a one-page A4-sized PDF and produced a valid `%PDF-` header.
- `@pdf-lib/fontkit@1.1.1`: imported and registered by `PDFDocument`; custom-font embedding API is
  available.
- Official SheetJS CE `0.20.3`: installed from the official CDN tarball and created an XLSX
  `ArrayBuffer` whose first bytes were `50 4b 03 04`, the ZIP/XLSX signature.
- Official package evidence: SheetJS CE is Apache-2.0; `pdf-lib` and `@pdf-lib/fontkit` are MIT.
- Expo SDK 58 already supplies `expo-file-system` and `expo-sharing`; no native PDF/XLSX plugin is
  required.

These prototypes validate package and document APIs. Deterministic adapter/mobile tests and build
verification cover the implementation; native-device end-to-end smoke testing remains a final
release validation.
