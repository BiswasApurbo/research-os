# Pilot Execution Plan

**Pilot Paper:** *Dynamic Noise Injection for Differential Privacy: An Exhaustive Review of Adaptive Privacy*
**Target Project ID:** `PRJ-DYN-PRIV-2026`

This document maps the pilot onto the 28-stage ResearchOS workflow.

## Phase 1: Planning
*   **1. Project Initialization**: Instantiate `PRJ-DYN-PRIV-2026`. Populate empty templates. (Deliverable: Folder skeleton, `project_state.yaml`).
*   **2. Research Topic Definition**: Bound the topic to *Adaptive/Dynamic Noise Injection* in DP, excluding static Laplacian/Gaussian mechanisms unless used as baselines. Lock `Topic Gate`.
*   **3. Protocol Creation**: Draft `PRO-DYN-PRIV-v1.0`. Set strict inclusion criteria (must evaluate adaptive noise scaling). 
*   **4. Journal Selection**: Target *IEEE Transactions on Information Forensics and Security (T-IFS)*.
*   **5. Search Query Design**: Construct Boolean strings for IEEE Xplore, ACM, and arXiv (e.g., `"Differential Privacy" AND ("Dynamic Noise" OR "Adaptive Noise")`). Lock `Protocol Lock`.

## Phase 2: Literature Intake
*   **6. Literature Collection**: Run queries. Export raw `.csv` metadata. (Deliverable: `SearchLog.md` populated). Lock `Search Lock`.
*   **7. Deduplication**: Merge exact and fuzzy duplicates. Assign `PPR-[Hash]` IDs.
*   **8. Title Screening**: Rapid triage.
*   **9. Abstract Screening**: Evaluate against Protocol. Lock `Phase 1 Lock`.
*   **10. PDF Collection**: Retrieve open-access and paywalled PDFs into `03_pdfs/candidate/`.
*   **11. Full Text Screening**: Read candidates. Lock accepted PDFs in `03_pdfs/accepted/`. Lock `Corpus Lock`.

## Phase 3: Extraction & Knowledge
*   **12. Extraction**: Parse accepted PDFs for algorithmic architectures, datasets, and privacy-utility trade-off metrics. (Deliverables: `EXT` records).
*   **13. Evidence Registration**: Connect `EXT` records to `EVD` nodes in the `EvidenceLedger.md`. Lock `Extraction Lock`.
*   **14. Knowledge Registration**: Resolve global concepts (e.g., merging "DP", "Differential Privacy", "Epsilon-Differential Privacy" into one `CPT` node). 

## Phase 4: Synthesis
*   **15. Taxonomy Construction**: Cluster adaptive noise methods (e.g., Data-dependent vs. Query-dependent). Lock `Taxonomy Lock`.
*   **16. Comparative Matrix Construction**: Pivot graph into a matrix comparing *Noise Mechanism* vs *Privacy Budget (Epsilon)* vs *Utility Loss*.
*   **17. Trend Analysis**: Plot the chronological shift from static to dynamic mechanisms post-2021.
*   **18. Gap Analysis**: Topologically map missing evaluations (e.g., "Few adaptive noise mechanisms are evaluated on streaming time-series data").
*   **19. Outline Creation**: Build the T-IFS required scaffold. Link `CLM` nodes. Lock `Synthesis Lock`.

## Phase 5: Writing & Review
*   **20. Section Drafting**: Translate `CLM` nodes into academic prose.
*   **21. Citation Verification**: Verify every sentence points to a valid `CIT-[EVD-ID]`.
*   **22. Figure Planning**: Diagram the taxonomy tree of dynamic noise mechanisms.
*   **23. Table Planning**: Typeset the comparative matrix. Lock `Draft Lock`.
*   **24. Reviewer Simulation**: Audit for T-IFS formatting and logical gaps.
*   **25. Revision Cycle**: Fix logic gaps. Update `REV` version.
*   **26. Final Quality Audit**: Pointer validation check. Lock `Review Lock`.

## Phase 6: Submission
*   **27. Journal Packaging**: Compile PDF, LaTeX source, and `CoverLetter.md`.
*   **28. Submission Readiness**: Upload to T-IFS portal. Transition state to `PUBLISHED`.
