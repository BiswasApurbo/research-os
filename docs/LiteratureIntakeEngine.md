# Literature Intake Engine Design

This document defines the operating design for the ResearchOS Literature Intake Engine. The engine is responsible for systematically transitioning raw search results into a finalized, auditable corpus of evidence ready for extraction.

The design is optimized for scale (30 to 3,000+ papers) and rigorously enforces the principles of traceability, reproducibility, and human-in-the-loop governance.

---

## 1. Complete Workflow

The intake engine operates as a unidirectional pipeline governed by strict state transitions. 

1. **Query & Ingest**: Execute Boolean search strings from the `ReviewProtocol.md`. Bulk export raw metadata (e.g., BibTeX, RIS, CSV) from databases.
2. **Deduplication**: Aggregate exports. Mechanically identify and merge duplicate records to form a unified candidate pool.
3. **Phase 1 Screening (Title & Abstract)**: Rapid triage to filter out irrelevant records based purely on abstracts. 
4. **Retrieval**: Fetch full-text PDFs for all candidates surviving Phase 1.
5. **Phase 2 Screening (Full-Text)**: Deep evaluation of the full text against the explicit Inclusion/Exclusion criteria defined in the Protocol.
6. **Corpus Finalization**: The surviving papers are locked, assigned Global IDs, and transitioned to the `CitationLedger.md`.

---

## 2. Folder Organization

The physical structure inside the `literature/` directory isolates states to prevent data contamination.

```text
literature/
├── 01_raw_exports/         # Immutable raw exports from DBs (e.g., scopus_run1.csv)
├── 02_deduplicated/        # Processed lists ready for screening (master_candidates.csv)
├── 03_pdfs/                # Binary storage
│   ├── candidate/          # PDFs retrieved for Phase 2 screening
│   └── accepted/           # The final frozen corpus (GlobalID named)
├── 04_screening/           # Audit trail of human decisions
│   ├── phase1_ledger.csv   # Title/Abstract decisions
│   └── phase2_ledger.csv   # Full-text decisions
└── SearchLog.md            # Immutable, append-only log of all search activities
```

---

## 3. Search Log Design

The `SearchLog.md` is an append-only ledger. It proves that the search was exhaustive and reproducible. 

**Required Record Schema per Search:**
*   **Search ID**: `[S-001]`
*   **Date & Time**: `[YYYY-MM-DD HH:MM]`
*   **Database**: `[e.g., Web of Science]`
*   **Exact Boolean String**: `[The literal string executed]`
*   **Filters Applied**: `[e.g., English, 2018-2026, Journal Articles only]`
*   **Raw Hit Count**: `[Integer]`
*   **Export Filename**: `[e.g., wos_export_20260730.ris]`

---

## 4. Metadata Schema

To scale to thousands of papers, metadata is tracked in flat, machine-readable formats (CSV or JSON lines) within the ledgers, utilizing a strict schema.

*   `GlobalID`: A deterministic primary key generated post-deduplication (e.g., `Smith2023_DeepLearning`).
*   `Title`: Full title (string).
*   `Authors`: Author list (string).
*   `Year`: Publication year (integer).
*   `Venue`: Journal or conference name (string).
*   `DOI`: Digital Object Identifier (string, primary deduplication key).
*   `Source_DB`: Originating databases (array, e.g., `[Scopus, IEEE]`).
*   `IntakeState`: The current pipeline state (enum).

---

## 5. Deduplication Strategy

Manual deduplication fails at scale. The engine mandates a two-pass deterministic approach:

1.  **Pass 1: Exact Match (DOI)**. Any records sharing a DOI are merged. Metadata is unified (preferring the record with the most populated fields), and the `Source_DB` field appends all origins.
2.  **Pass 2: Fuzzy Match (Title + Year + Author)**. For papers lacking DOIs, strip all punctuation and capitalization from the Title. If `CleanTitle` + `Year` + `FirstAuthorLastName` match, records are flagged for automatic merge.

*Rule: Never delete a duplicate; merge it. The origin trace must remain intact to prove search coverage.*

---

## 6. Screening Lifecycle & Evidence Flow

The screening lifecycle guarantees PRISMA-compliant reporting (tracking exactly why a paper was excluded).

### Phase 1: Title & Abstract Screening
*   **Input**: `02_deduplicated/master_candidates.csv`
*   **Process**: Evaluator reviews title/abstract. 
*   **Decision Schema**: `[GlobalID, Decision (Include/Exclude/Maybe), Reason (Optional)]`
*   **Output**: `04_screening/phase1_ledger.csv`. "Exclude" papers stop here. "Include/Maybe" advance.

### Phase 2: Full-Text Screening
*   **Input**: Papers surviving Phase 1, backed by PDFs in `03_pdfs/candidate/`.
*   **Process**: Evaluator reads full text against `ReviewProtocol.md` criteria.
*   **Decision Schema**: `[GlobalID, Decision (Accept/Reject), CriterionID (Mandatory if Reject)]` 
*   **Evidence Flow**: Rejected papers populate the exclusion statistics. Accepted papers have their PDFs moved to `03_pdfs/accepted/` and are officially registered into the project's `CitationLedger.md`.

---

## 7. State Transitions

Every paper object exists in exactly one state at any time.

1.  `RAW`: Exported, untouched.
2.  `DEDUPLICATED`: Merged, assigned a `GlobalID`.
3.  `SCREEN_1_PENDING`: Awaiting title/abstract review.
4.  `SCREEN_1_REJECT`: Excluded (Terminal state).
5.  `SCREEN_1_PASS`: Awaiting PDF retrieval.
6.  `PDF_RETRIEVED`: PDF secured in candidate folder.
7.  `SCREEN_2_PENDING`: Awaiting full-text review.
8.  `SCREEN_2_REJECT`: Excluded with CriterionID (Terminal state).
9.  `ACCEPTED`: Frozen in the final corpus (Terminal state).

---

## 8. Human Approval Gates

To maintain governance, the workflow mechanically halts until a human signs off at critical junctures.

*   **Gate 1 (Search Lock)**: Human confirms all target databases listed in `ReviewProtocol.md` have been queried, exported, and logged. Deduplication may now begin.
*   **Gate 2 (Phase 1 Lock)**: Human confirms all `SCREEN_1_PENDING` records have been resolved. PDF retrieval may begin.
*   **Gate 3 (Corpus Finalization)**: Human confirms all `SCREEN_2_PENDING` records are resolved. The `ACCEPTED` corpus is frozen. 
    *   *Rule: Once Gate 3 is locked, no new papers can be added without formally reopening the gate, triggering a protocol update record.*

---

## 9. Weaknesses & Future Automation Opportunities

While this operating design enforces rigor, it contains bottlenecks when scaling to 3,000 papers. These represent prime targets for future automation.

### Current Weaknesses
1.  **Retrieval Friction**: Manually downloading 500+ PDFs for Phase 2 screening is highly labor-intensive and prone to paywall disruption.
2.  **Fatigue at Scale**: Phase 1 screening of 3,000 abstracts suffers from severe human fatigue, leading to false negatives (accidentally excluding relevant papers).
3.  **Metadata Messiness**: Raw exports from databases often have malformed DOIs or typos, causing exact-match deduplication to miss records.

### Future Automation Opportunities
1.  **Auto-Fetch Agents**: Implement an automated retrieval script (e.g., using Unpaywall API, ArXiv API, or crossref) that takes the Phase 1 pass list and automatically pulls open-access PDFs directly into `03_pdfs/candidate/`.
2.  **LLM-Assisted Triage (Phase 1)**: Deploy a secure, local LLM to pre-score Phase 1. The agent reads the Abstract against the `ReviewProtocol.md` and flags papers as `High Confidence Reject`. The human reviewer can then bulk-approve these rejections, focusing cognitive energy only on borderline cases.
3.  **Algorithmic Deduplication**: Build a deterministic python script in the `automation/` folder to handle Pass 1 and Pass 2 deduplication, automatically generating the `GlobalID` and merging metadata fields via pandas/dataframes.
