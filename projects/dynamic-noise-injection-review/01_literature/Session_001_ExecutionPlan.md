# Session SRCH-0001 Execution Plan

**Project**: PRJ-DYN-PRIV
**Session ID**: SRCH-0001
**Objective**: Initial literature acquisition executing v1.1 of the Review Protocol search strategy.

## 1. Search Execution Plan
*   **Database Order**: Scopus $\rightarrow$ Web of Science $\rightarrow$ IEEE Xplore $\rightarrow$ ACM Digital Library $\rightarrow$ SpringerLink $\rightarrow$ ScienceDirect $\rightarrow$ arXiv.
*   **Query Version**: v1.1 (Master Boolean String from `ReviewProtocol.md`).
*   **Expected Retrieval Volume**: ~3,000 raw documents.
*   **Execution Timestamp Format**: Strict ISO-8601 UTC (e.g., `2026-07-30T14:30:00Z`).
*   **Search Log Entries**: Tracked under sub-IDs `SRCH-0001-SCP`, `SRCH-0001-WOS`, etc.

## 2. SearchLog.md Entries for Session 001
*(These have been pre-populated into `01_literature/SearchLog.md` awaiting physical execution).*

## 3. Acquisition Checklist
- [ ] Verify `ReviewProtocol.md` is locked at v1.1.
- [ ] Log into institutional VPN/proxies to ensure maximum database access.
- [ ] Open Database 1 (Scopus).
- [ ] Copy-paste exact database-specific Boolean string from protocol.
- [ ] Set filters (2018-Present, English, Journal/Conference).
- [ ] Execute search.
- [ ] Record exact hit count and timestamp in `SearchLog.md`.
- [ ] Export all results to CSV/RIS.
- [ ] Save file strictly as `[DatabaseName]_raw_SRCH-0001.csv` in `01_raw_exports/`.
- [ ] Repeat for all 7 target databases in order.

## 4 & 5. Target Databases Specifications
| Priority | Database | State | Purpose | Expected Count |
| :--- | :--- | :--- | :--- | :--- |
| **1** | Scopus | Aggregator | Primary metadata capture and citation tracking. | ~800 |
| **2** | Web of Science | Aggregator | Secondary metadata capture; cross-validation. | ~650 |
| **3** | IEEE Xplore | Publisher | High-fidelity capture of core CS/engineering papers. | ~400 |
| **4** | ACM DL | Publisher | Capture of core computer science conferences (CCS). | ~250 |
| **5** | SpringerLink | Publisher | Broad capture of applied ML/AI journals. | ~150 |
| **6** | ScienceDirect | Publisher | Secondary broad capture for applied systems. | ~150 |
| **7** | arXiv | Preprint Server | Capture of bleeding-edge, un-reviewed cryptography. | ~600 |

*(Note: Google Scholar and Semantic Scholar are excluded from SRCH-0001 as they are reserved exclusively for the post-corpus Snowballing phase).*

## 6. Folder Population Plan
Upon completion of SRCH-0001 and downstream screening, files will route as follows:
*   **Raw Exports**: Sent directly to `01_literature/01_raw_exports/`. (These are strictly read-only and immutable).
*   **Metadata**: Concatenated, deduplicated, and tracked inside `01_literature/PaperMetadata.csv`.
*   **Rejected Papers**: Tracked entirely within `01_literature/ScreeningLedger.csv`. (No physical files downloaded).
*   **Candidate PDFs**: Downloaded to `01_literature/03_pdfs/candidate/` for Full Text Screening.
*   **Accepted PDFs**: Moved to `01_literature/03_pdfs/accepted/` upon passing all QA criteria.

## 7. Paper ID Allocation Rules
During the deduplication phase of SRCH-0001, IDs will be generated exactly as follows:
1.  **Primary Rule**: `PPR-[SHA1(DOI)]`. (E.g., if a paper has DOI `10.1109/TIFS.2025.001`, the SHA1 hash of that string becomes the suffix).
2.  **Fallback Rule**: `PPR-[SHA1(Lowercase(Title) + Year)]`. (Used exclusively for arXiv preprints or papers missing DOIs).
*The assignment of this ID marks the transition from a raw export row to a formalized ResearchOS entity.*

## 8. Quality Verification Checklist (Pre-Search Lock)
Before the human operator is permitted to lock the `Search Lock` in `project_state.yaml`:
- [ ] Are there exactly 7 CSV/RIS files in the `01_raw_exports` folder?
- [ ] Do the filenames match the entries in `SearchLog.md`?
- [ ] Are all timestamps in `SearchLog.md` recorded in UTC?
- [ ] Did any database export fail or timeout? (If yes, the search for that database must be re-run).
- [ ] Does the sum of the raw hits in `SearchLog.md` match the row count in the raw CSVs?

## 9. Operator Checklist
- [ ] Execute Search Plan (Section 3).
- [ ] Run Deduplication script/pass to generate `PaperMetadata.csv`.
- [ ] Perform Quality Verification (Section 8).
- [ ] Update `project_state.yaml`: Set `search_lock: true` with Operator ID and State Hash.

## 10. Completion Report Template
*(To be appended to this document upon successful lock).*

**SRCH-0001 Completion Report**
*   **Execution Date**: `[YYYY-MM-DD]`
*   **Operator**: `[Name/ID]`
*   **Total Raw Hits**: `[Integer]`
*   **Total Unique Papers Post-Deduplication**: `[Integer]`
*   **Database Anomalies**: `[None / Describe timeouts or export errors]`
*   **Search Lock Hash**: `[SHA256 of 01_raw_exports directory]`
*   **Sign-off**: `[Operator Signature]`
