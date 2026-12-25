# Literature Acquisition Operating Manual

This document is the permanent execution protocol for acquiring literature for project `PRJ-DYN-PRIV`. It governs the strictly reproducible pipeline capable of ingesting, deduplicating, and screening up to 5,000 raw candidate papers.

---

## 1. Database Acquisition Order
To optimize metadata cleanliness and minimize downstream deduplication conflicts, databases MUST be queried in the following strict order:
1.  **Aggregators (Scopus, Web of Science)**: Searched first. These provide the highest quality RIS/CSV exports with the most standardized DOIs and citation tracking.
2.  **Core Domain Publishers (IEEE Xplore, ACM DL)**: Searched second. These capture embargoed, highly specific technical papers that aggregators may lag on.
3.  **Broad Publishers (Springer, ScienceDirect)**: Searched third. High overlap with Scopus, but useful for catching edge-case journal articles.
4.  **Preprint Servers (arXiv)**: Searched fourth. Highly noisy and lacks peer review; capturing this late prevents preprints from overwriting the cleaner metadata of peer-reviewed versions during deduplication.
5.  **Snowballing (Semantic Scholar, Google Scholar)**: Executed *only* after the core corpus is finalized to trace forward/backward citations of the top 10 accepted papers.

## 2. Search Execution Protocol
Every database query is an immutable event.
*   **Session Numbering**: `SRC-[YYYYMMDD]-[DatabaseCode]` (e.g., `SRC-20260730-IEE`).
*   **Timestamps**: Recorded in ISO-8601 UTC upon the moment the `Export to CSV/RIS` button is clicked.
*   **Database Versioning**: If the database provides a "Last Indexed" date, record it. Otherwise, assume real-time.
*   **Query Version Tracking**: The exact string used must be copy-pasted into `SearchLog.md`. If a syntax error is discovered later, the query is marked `DEPRECATED` and a new `SRC` session is instantiated.
*   **Duplicate Prevention**: A database is never queried twice for the same string unless the Protocol explicitly undergoes a Major Revision.

## 3. Paper Identifier Strategy
No paper exists in the OS without an ID. The moment a raw export CSV is ingested into the `master_candidates.csv`, the script/human must assign a permanent ID:
1.  **Primary ID (Deterministic)**: If a DOI exists, assign `PPR-[SHA1(DOI)]`. This guarantees that if Scopus and IEEE export the same paper, their hashes will mechanically collide and merge.
2.  **Fallback ID (Fuzzy)**: If no DOI exists (e.g., arXiv), assign `PPR-[SHA1(Lowercase(Title)+Year)]`.

## 4. Metadata Schema
The `PaperMetadata.csv` is the central nervous system of the literature phase. It must contain the following fields exactly:
1.  **GlobalID**: `PPR-[Hash]`
2.  **DOI**: Explicit Digital Object Identifier
3.  **Title**: Full string
4.  **Authors**: Semicolon separated
5.  **Year**: YYYY
6.  **Venue**: Journal/Conference Name
7.  **Publisher**: e.g., IEEE, ACM
8.  **Database Source**: e.g., `Scopus;IEEE` (Merged if found in both)
9.  **URL**: Direct link to the paper
10. **PDF Status**: `[Missing / Candidate / Accepted]`
11. **Language**: `[EN]`
12. **Keywords**: Extracted author keywords
13. **Citation Count**: Integer (Captured at time of search)
14. **Abstract**: Full text string
15. **Research Domain**: e.g., `[Cryptography, FL, Deep Learning]`
16. **Review Relevance Score**: Integer 1-10 (Optional heuristic scoring)
17. **Screening Status**: `[Unscreened / Passed Title / Passed Abstract / ACCEPTED / EXCLUDED]`
18. **Duplicate Status**: `[Unique / Primary / Merged-Duplicate]`
19. **Notes**: Operator annotations.

## 5. Deduplication Protocol
Deduplication is executed in a strict 3-pass waterfall:
*   **Pass 1 (Absolute Truth)**: Match on exact `DOI`. Merge records. The aggregator (Scopus/WoS) metadata always overwrites Publisher metadata in conflicts.
*   **Pass 2 (Fuzzy Truth)**: If DOI is missing, match on `Year` AND `Levenshtein(Title_A, Title_B) > 0.90`.
*   **Pass 3 (Author Fallback)**: If titles differ slightly (e.g., preprint vs final), match on `First Author` + `Year` + `Levenshtein(Abstract_A, Abstract_B) > 0.85`.
*   **Conflict Handling**: If two records merge but have different Venues (e.g., arXiv vs IEEE), retain the peer-reviewed Venue and delete the preprint record.

## 6. Screening Protocol
*   **Title Screen (Triage)**: Fast human/AI pass. Reject if the title explicitly indicates a different domain (e.g., "Acoustic noise reduction in turbines").
*   **Abstract Screen (Phase 1)**: Evaluate against IC1-IC3. Record decision in `ScreeningLedger.csv`.
*   **Full Text Screen (Phase 2)**: Read Introduction and Methodology. Does it actually dynamically scale DP noise?
*   **Quality Screen (QA)**: Read the proofs. Does it compare against a static baseline?
*   **Borderline Papers**: Tagged as `MAYBE`. Mandates a second human reviewer to break the tie.
*   **Human Override**: If a paper fails a criterion but is a universally recognized landmark paper, a human can tag it `INCLUDE_OVERRIDE` with a mandatory rationale.

## 7. PDF Management Strategy
*   **Folder Conventions**: Downloaded PDFs enter `03_pdfs/candidate/`. If they pass Full Text Screening, they are moved to `03_pdfs/accepted/`.
*   **Naming Conventions**: `[PPR-ID].pdf` (e.g., `PPR-a8b2c4.pdf`). Absolutely no author-year filenames allowed on disk.
*   **Hash Verification**: Upon download, generate a `SHA256` of the binary file and record it as `PDF-[Hash]` in the state.
*   **Version Control**: If an updated preprint is downloaded, do not overwrite. Append `_v2` and update the hash.

## 8. Corpus Quality Dashboard (Metrics Tracking)
During acquisition, the OS (via scripts or manual pivot tables) must continuously calculate:
*   **Papers / Year**: To visualize the explosion of dynamic DP post-2020.
*   **Publisher Distribution**: To ensure we aren't biased heavily toward a single venue.
*   **Domain Distribution**: Tracking the ratio of FL papers vs general ML papers.
*   **Dataset Frequency**: (e.g., 80% use MNIST/CIFAR, highlighting a gap in ImageNet evaluation).
*   **Privacy Mechanism Frequency**: (e.g., Adaptive Laplace vs Gaussian).

## 9. Stopping Criteria
The Literature Engine halts, and the `Search Lock` is engaged, ONLY when:
1.  All target databases have been queried and logged.
2.  Forward and Backward Snowballing on the top 10 most cited papers in the `ACCEPTED` corpus yields **zero** new unique papers that pass the Abstract Screen.

## 10. Failure Recovery Procedures
*   **API/Export Failure**: If a database crashes during a 1,000-paper export, delete the partial file. Do not attempt to resume. Re-run the entire query and generate a new `SRC` session.
*   **Deduplication Corruption**: If the fuzzy matching logic merges false positives, discard the `master_candidates.csv` and regenerate it from the immutable `01_raw_exports` folder. Raw exports are NEVER deleted.

## 11. Human Approval Gates
*   **Search Lock**: Human verifies all 10 databases are logged in `SearchLog.md`.
*   **Phase 1 Lock**: Human verifies `ScreeningLedger.csv` contains a boolean decision for every abstract.
*   **Corpus Lock**: Human verifies the physical count of PDFs in `03_pdfs/accepted/` exactly matches the `ACCEPTED` count in the metadata ledger.

## 12. Quality Checklist
Before advancing to the Extraction Engine, the acquisition operator must confirm:
- [ ] No `PPR` IDs are duplicated.
- [ ] Every excluded paper has an explicit `CriterionID` attached to the decision.
- [ ] Every accepted paper has a physical, parseable PDF.
- [ ] The Corpus Dashboard confirms chronological and domain distributions are within expected parameters.
