# Search Log

**Instructions:**
*   This document is an immutable, append-only ledger. Never delete a record.
*   Every Boolean search run against a database must be logged here *before* deduplication.
*   The exported raw file (e.g., CSV/RIS) must be saved in `literature/01_raw_exports/` and exactly match the `Export Filename` field.

---

## Example Entry (Do not delete)
*   **Search ID**: `SRC-20260730-1`
*   **Date & Time**: `2026-07-30 14:00 UTC`
*   **Database**: `IEEE Xplore`
*   **Exact Boolean String**: `("Differential Privacy") AND ("Dynamic Noise" OR "Adaptive Noise")`
*   **Filters Applied**: `2020-2026, Journal Articles Only`
*   **Raw Hit Count**: `145`
*   **Export Filename**: `ieee_export_20260730_1.csv`
*   **Operator**: `[Human/Agent Name]`

---

## Active Logs

*   **Search ID**: `SRC-[YYYYMMDD]-[Index]`
*   **Date & Time**: `[YYYY-MM-DD HH:MM UTC]`
*   **Database**: `[Target DB]`
*   **Exact Boolean String**: `[Literal String]`
*   **Filters Applied**: `[Any applied limits]`
*   **Raw Hit Count**: `[Integer]`
*   **Export Filename**: `[Filename.csv]`
*   **Operator**: `[Human/Agent Name]`

*   **Search ID**: `SRC-[YYYYMMDD]-[Index]`
*   **Date & Time**: `[YYYY-MM-DD HH:MM UTC]`
*   **Database**: `[Target DB]`
*   **Exact Boolean String**: `[Literal String]`
*   **Filters Applied**: `[Any applied limits]`
*   **Raw Hit Count**: `[Integer]`
*   **Export Filename**: `[Filename.csv]`
*   **Operator**: `[Human/Agent Name]`
