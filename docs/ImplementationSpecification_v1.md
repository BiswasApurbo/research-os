# ResearchOS Implementation Specification (v1.0)

## Overview
This is the canonical operating manual for ResearchOS. It bridges the theoretical architecture into an executable, step-by-step checklist capable of producing a Q1 review or survey paper. This manual strictly enforces the Governance Layer, Provenance System, and Project State specifications.

---

## Part 1: The 28-Stage Execution Lifecycle

### Stage 1: Project Initialization
*   **Objective**: Instantiate the ResearchOS workspace and establish the global Project ID.
*   **Responsible Actor**: Human
*   **Required Inputs**: ResearchOS templates.
*   **Generated Outputs**: Folder skeleton, `project_state.yaml`.
*   **Templates**: None
*   **Folders**: Root
*   **Identifiers**: `PRJ-[SemanticSlug]`
*   **Approval Gate**: None (Pre-Topic)
*   **Validation Checklist**: [ ] Folders exist. [ ] Manifest created.
*   **Failure Modes**: Missing templates.
*   **Rollback Target**: N/A
*   **Estimated Human Time**: 15m
*   **Estimated AI Time**: 0m
*   **Automation Potential**: V1 (Scriptable)

### Stage 2: Research Topic Definition
*   **Objective**: Define the bounded problem and research questions.
*   **Responsible Actor**: Human
*   **Required Inputs**: Initial ideas.
*   **Generated Outputs**: Topic definitions.
*   **Templates**: `ReviewProtocol.md` (Partial)
*   **Folders**: `templates/`
*   **Identifiers**: None
*   **Approval Gate**: `Topic Gate`
*   **Validation Checklist**: [ ] RQs are scoped. [ ] Problem is well-defined.
*   **Failure Modes**: Scope too broad.
*   **Rollback Target**: Stage 1
*   **Estimated Human Time**: 2h
*   **Estimated AI Time**: 10m
*   **Automation Potential**: V2 (LLM Sparring)

### Stage 3: Protocol Creation
*   **Objective**: Define inclusion/exclusion rules and evidence constraints.
*   **Responsible Actor**: Human
*   **Required Inputs**: Approved Topic.
*   **Generated Outputs**: Ruleset for literature screening.
*   **Templates**: `ReviewProtocol.md`
*   **Folders**: `templates/`
*   **Identifiers**: `PRO-[PRJ-ID]-v[SemVer]`
*   **Approval Gate**: None (WIP)
*   **Validation Checklist**: [ ] Criteria are binary/testable.
*   **Failure Modes**: Subjective criteria.
*   **Rollback Target**: Stage 2
*   **Estimated Human Time**: 3h
*   **Estimated AI Time**: 0m
*   **Automation Potential**: V2 (LLM Drafting)

### Stage 4: Journal Selection
*   **Objective**: Target the venue to dictate final formatting.
*   **Responsible Actor**: Human
*   **Required Inputs**: Topic.
*   **Generated Outputs**: Shortlist of journals.
*   **Templates**: `ReviewProtocol.md`
*   **Folders**: `journals/`
*   **Identifiers**: `JRN-[ISSN]`
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] Impact Factor matches goal. [ ] Scope matches venue.
*   **Failure Modes**: Mismatched audience.
*   **Rollback Target**: Stage 3
*   **Estimated Human Time**: 1h
*   **Estimated AI Time**: 0m
*   **Automation Potential**: V3 (Graph Matching)

### Stage 5: Search Query Design
*   **Objective**: Build exhaustive Boolean strings for target databases.
*   **Responsible Actor**: Human
*   **Required Inputs**: Keywords from Protocol.
*   **Generated Outputs**: Boolean strings.
*   **Templates**: `ReviewProtocol.md`
*   **Folders**: `templates/`
*   **Identifiers**: None
*   **Approval Gate**: `Protocol Lock`
*   **Validation Checklist**: [ ] All DBs have a string. [ ] Protocol is fully filled.
*   **Failure Modes**: Over-restrictive AND operators.
*   **Rollback Target**: Stage 3
*   **Estimated Human Time**: 2h
*   **Estimated AI Time**: 10m
*   **Automation Potential**: V2 (Agent Translation)

### Stage 6: Literature Collection
*   **Objective**: Execute queries and download raw metadata files.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: Boolean queries.
*   **Generated Outputs**: CSV/RIS/BibTeX exports, `SearchLog.md`.
*   **Templates**: None
*   **Folders**: `literature/01_raw_exports/`
*   **Identifiers**: `SRC-[Timestamp]`
*   **Approval Gate**: `Search Lock`
*   **Validation Checklist**: [ ] Every query logged. [ ] Files exported.
*   **Failure Modes**: Database timeout.
*   **Rollback Target**: Stage 5
*   **Estimated Human Time**: 2h
*   **Estimated AI Time**: 1h
*   **Automation Potential**: V3 (Fully Autonomous)

### Stage 7: Deduplication
*   **Objective**: Merge duplicates into a unified master list.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: Raw exports.
*   **Generated Outputs**: `master_candidates.csv`
*   **Templates**: None
*   **Folders**: `literature/02_deduplicated/`
*   **Identifiers**: `PPR-[Hash]`
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] Total papers <= Sum of raw exports.
*   **Failure Modes**: False positive merges.
*   **Rollback Target**: Stage 6
*   **Estimated Human Time**: 1h
*   **Estimated AI Time**: 5m
*   **Automation Potential**: V2 (Pandas Script)

### Stage 8: Title Screening
*   **Objective**: Fast triage to remove obvious noise.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: `master_candidates.csv`
*   **Generated Outputs**: Partial decisions.
*   **Templates**: None
*   **Folders**: `literature/04_screening/`
*   **Identifiers**: `DEC-[UUID]`
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] All rejected have Reason code.
*   **Failure Modes**: Fatigue.
*   **Rollback Target**: Stage 7
*   **Estimated Human Time**: 4h
*   **Estimated AI Time**: 30m
*   **Automation Potential**: V2 (LLM Triage)

### Stage 9: Abstract Screening
*   **Objective**: Apply inclusion/exclusion criteria to abstracts.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: Title-passed papers.
*   **Generated Outputs**: `phase1_ledger.csv`
*   **Templates**: None
*   **Folders**: `literature/04_screening/`
*   **Identifiers**: `DEC-[UUID]`
*   **Approval Gate**: `Phase 1 Lock`
*   **Validation Checklist**: [ ] All rows are Include/Exclude. [ ] No missing decisions.
*   **Failure Modes**: False negatives (rejecting good papers).
*   **Rollback Target**: Stage 8
*   **Estimated Human Time**: 8h
*   **Estimated AI Time**: 1h
*   **Automation Potential**: V2 (LLM Scoring)

### Stage 10: PDF Collection
*   **Objective**: Secure physical binaries for passed abstracts.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: Passed Phase 1 list.
*   **Generated Outputs**: PDF files.
*   **Templates**: None
*   **Folders**: `literature/03_pdfs/candidate/`
*   **Identifiers**: `PDF-[SHA256]`
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] File count matches Phase 1 pass count.
*   **Failure Modes**: Paywalls, missing DOIs.
*   **Rollback Target**: Stage 9
*   **Estimated Human Time**: 6h
*   **Estimated AI Time**: 30m
*   **Automation Potential**: V2 (Unpaywall APIs)

### Stage 11: Full Text Screening
*   **Objective**: Read full papers against Protocol criteria.
*   **Responsible Actor**: Human
*   **Required Inputs**: Candidate PDFs.
*   **Generated Outputs**: `phase2_ledger.csv`, Accepted PDFs.
*   **Templates**: `CitationLedger.md`
*   **Folders**: `literature/03_pdfs/accepted/`
*   **Identifiers**: `DEC-[UUID]`
*   **Approval Gate**: `Corpus Lock`
*   **Validation Checklist**: [ ] Every rejected paper has a CriterionID. [ ] Final corpus is frozen.
*   **Failure Modes**: Discovery of protocol flaw (Requires major rollback).
*   **Rollback Target**: Stage 3 (If protocol flawed) or 10.
*   **Estimated Human Time**: 15h
*   **Estimated AI Time**: 0m
*   **Automation Potential**: V3 (RAG Evaluation)

### Stage 12: Extraction
*   **Objective**: Parse accepted PDFs for atomic insights.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: Accepted PDFs.
*   **Generated Outputs**: Extraction Records.
*   **Templates**: `PaperExtraction.md`
*   **Folders**: `evidence/`
*   **Identifiers**: `EXT-[UUID]`
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] Claims accurately reflect raw text.
*   **Failure Modes**: OCR failure, hallucinated extractions.
*   **Rollback Target**: Stage 11
*   **Estimated Human Time**: 20h
*   **Estimated AI Time**: 2h
*   **Automation Potential**: V2 (LLM Parsers)

### Stage 13: Evidence Registration
*   **Objective**: Lock extractions into the provenance ledger.
*   **Responsible Actor**: Human
*   **Required Inputs**: Extraction Records.
*   **Generated Outputs**: Evidence Nodes.
*   **Templates**: `EvidenceLedger.md`
*   **Folders**: `evidence/`
*   **Identifiers**: `EVD-[UUID]`
*   **Approval Gate**: `Extraction Lock`
*   **Validation Checklist**: [ ] Every `EVD` points to an `EXT` and a `PPR`.
*   **Failure Modes**: Broken pointers.
*   **Rollback Target**: Stage 12
*   **Estimated Human Time**: 2h
*   **Estimated AI Time**: 0m
*   **Automation Potential**: V2 (Automated ledger updating)

### Stage 14: Knowledge Registration
*   **Objective**: Map extracted entities to Global Ontologies.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: Extraction Records.
*   **Generated Outputs**: Canonical Objects (Method, Dataset).
*   **Templates**: None
*   **Folders**: `knowledge/`
*   **Identifiers**: `CPT-[Hash]`, `MTH-[Hash]`
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] Aliases merged. [ ] No duplicates.
*   **Failure Modes**: Entity fragmentation.
*   **Rollback Target**: Stage 13
*   **Estimated Human Time**: 4h
*   **Estimated AI Time**: 1h
*   **Automation Potential**: V2 (Semantic deduplication)

### Stage 15: Taxonomy Construction
*   **Objective**: Define the hierarchical framework for the paper.
*   **Responsible Actor**: Human
*   **Required Inputs**: Knowledge Graph.
*   **Generated Outputs**: Taxonomy structure.
*   **Templates**: `PaperOutline.md` (Taxonomy section)
*   **Folders**: `synthesis/`
*   **Identifiers**: `TAX-[UUID]`
*   **Approval Gate**: `Taxonomy Lock`
*   **Validation Checklist**: [ ] All major Methods fit into a Tax Node.
*   **Failure Modes**: Unbalanced classification.
*   **Rollback Target**: Stage 14
*   **Estimated Human Time**: 3h
*   **Estimated AI Time**: 0m
*   **Automation Potential**: V3 (Unsupervised clustering)

### Stage 16: Comparative Matrix Construction
*   **Objective**: Pivot the Knowledge Graph into 2D tables.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: Knowledge Objects, Edges.
*   **Generated Outputs**: Comparative tables.
*   **Templates**: `ComparisonMatrix.md`
*   **Folders**: `synthesis/`
*   **Identifiers**: None (Artifact generation)
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] Every cell points to an `EVD`.
*   **Failure Modes**: Missing evaluation data.
*   **Rollback Target**: Stage 12 (Requires more extraction)
*   **Estimated Human Time**: 5h
*   **Estimated AI Time**: 30m
*   **Automation Potential**: V2 (Graph Queries)

### Stage 17: Trend Analysis
*   **Objective**: Analyze chronological evolution.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: Temporal edges.
*   **Generated Outputs**: Historical patterns.
*   **Templates**: None
*   **Folders**: `synthesis/`
*   **Identifiers**: None
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] Timeframes map to Protocol scope.
*   **Failure Modes**: Sparse temporal data.
*   **Rollback Target**: Stage 16
*   **Estimated Human Time**: 2h
*   **Estimated AI Time**: 10m
*   **Automation Potential**: V2 (Trend plotting)

### Stage 18: Gap Analysis
*   **Objective**: Identify white-space in the research domain.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: Knowledge Graph.
*   **Generated Outputs**: Identified research gaps.
*   **Templates**: `GapAnalysis.md`
*   **Folders**: `synthesis/`
*   **Identifiers**: None
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] Gaps are evidenced by absence of edges.
*   **Failure Modes**: Gaps are trivial.
*   **Rollback Target**: Stage 16
*   **Estimated Human Time**: 3h
*   **Estimated AI Time**: 15m
*   **Automation Potential**: V3 (Topological gap finding)

### Stage 19: Outline Creation
*   **Objective**: Map synthesized claims into paper sections.
*   **Responsible Actor**: Human
*   **Required Inputs**: Synthesis artifacts.
*   **Generated Outputs**: Completed scaffold.
*   **Templates**: `PaperOutline.md`
*   **Folders**: `synthesis/`
*   **Identifiers**: `CLM-[UUID]`
*   **Approval Gate**: `Synthesis Lock`
*   **Validation Checklist**: [ ] Every `CLM` points to an `EVD`. [ ] Flow is logical.
*   **Failure Modes**: Thin sections without enough evidence.
*   **Rollback Target**: Stage 15
*   **Estimated Human Time**: 4h
*   **Estimated AI Time**: 0m
*   **Automation Potential**: V3 (Auto-outlining)

### Stage 20: Section Drafting
*   **Objective**: Convert outline claims into academic prose.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: Outline, Claim Ledger.
*   **Generated Outputs**: Manuscript text.
*   **Templates**: None
*   **Folders**: `manuscripts/`
*   **Identifiers**: `SEN-[Hash]`
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] Prose reads naturally.
*   **Failure Modes**: Hallucination by AI agents.
*   **Rollback Target**: Stage 19
*   **Estimated Human Time**: 20h
*   **Estimated AI Time**: 2h
*   **Automation Potential**: V2 (Section drafting via LLMs)

### Stage 21: Citation Verification
*   **Objective**: Mechanically format references and check pointers.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: Drafted sections, Evidence Ledger.
*   **Generated Outputs**: Rendered bibliography.
*   **Templates**: None
*   **Folders**: `manuscripts/`
*   **Identifiers**: `CIT-[EVD-ID]`
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] Zero broken pointers.
*   **Failure Modes**: Missing `EVD` ID.
*   **Rollback Target**: Stage 20
*   **Estimated Human Time**: 2h
*   **Estimated AI Time**: 5m
*   **Automation Potential**: V1 (Simple compilation script)

### Stage 22: Figure Planning
*   **Objective**: Create visual representations of Taxonomy/Matrices.
*   **Responsible Actor**: Human
*   **Required Inputs**: Synthesis artifacts.
*   **Generated Outputs**: Images/Diagrams.
*   **Templates**: None
*   **Folders**: `figures/`
*   **Identifiers**: `FIG-[UUID]`
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] Resolution meets Journal specs.
*   **Failure Modes**: Complex/unreadable diagrams.
*   **Rollback Target**: Stage 19
*   **Estimated Human Time**: 6h
*   **Estimated AI Time**: 1h
*   **Automation Potential**: V2 (Mermaid/TikZ generation)

### Stage 23: Table Planning
*   **Objective**: Format comparative data for typesetting.
*   **Responsible Actor**: Human
*   **Required Inputs**: Comparison Matrices.
*   **Generated Outputs**: LaTeX/Word tables.
*   **Templates**: None
*   **Folders**: `tables/`
*   **Identifiers**: `TBL-[UUID]`
*   **Approval Gate**: `Draft Lock`
*   **Validation Checklist**: [ ] All references in tables exist in bib.
*   **Failure Modes**: Table too large for page layout.
*   **Rollback Target**: Stage 16
*   **Estimated Human Time**: 2h
*   **Estimated AI Time**: 10m
*   **Automation Potential**: V2 (Pandas to LaTeX)

### Stage 24: Reviewer Simulation
*   **Objective**: Audit the paper before external peer review.
*   **Responsible Actor**: Human/AI
*   **Required Inputs**: Locked Draft.
*   **Generated Outputs**: Internal feedback.
*   **Templates**: `ReviewerReport.md`
*   **Folders**: `reviews/`
*   **Identifiers**: `REP-[UUID]`
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] Manuscript checks against Journal criteria.
*   **Failure Modes**: Major logic gaps identified.
*   **Rollback Target**: Stage 20
*   **Estimated Human Time**: 4h
*   **Estimated AI Time**: 30m
*   **Automation Potential**: V2 (LLM as simulated Reviewer #2)

### Stage 25: Revision Cycle
*   **Objective**: Implement feedback from simulated/real reviews.
*   **Responsible Actor**: Human
*   **Required Inputs**: Reviewer Reports.
*   **Generated Outputs**: Updated manuscript version.
*   **Templates**: `RevisionPlan.md`
*   **Folders**: `manuscripts/`
*   **Identifiers**: `REV-[SemVer]`
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] All comments addressed.
*   **Failure Modes**: Requires new literature (Major Rollback).
*   **Rollback Target**: Stage 5 (If literature needed) or 20.
*   **Estimated Human Time**: 10h
*   **Estimated AI Time**: 0m
*   **Automation Potential**: V3 (Iterative revision agent)

### Stage 26: Final Quality Audit
*   **Objective**: Final proofreading and provenance check.
*   **Responsible Actor**: Human
*   **Required Inputs**: Final Revision.
*   **Generated Outputs**: Verified manuscript.
*   **Templates**: None
*   **Folders**: `manuscripts/`
*   **Identifiers**: None
*   **Approval Gate**: `Review Lock`
*   **Validation Checklist**: [ ] Zero typos. [ ] Provenance chain intact.
*   **Failure Modes**: Compilation errors.
*   **Rollback Target**: Stage 25
*   **Estimated Human Time**: 2h
*   **Estimated AI Time**: 5m
*   **Automation Potential**: V1 (Grammar/Pointer scripts)

### Stage 27: Journal Packaging
*   **Objective**: Compile all files required by the target venue.
*   **Responsible Actor**: Human
*   **Required Inputs**: Final Manuscript, Figures, Tables.
*   **Generated Outputs**: Zip/Archive payload.
*   **Templates**: `CoverLetter.md`
*   **Folders**: `journals/`
*   **Identifiers**: None
*   **Approval Gate**: None
*   **Validation Checklist**: [ ] All author affiliations correct.
*   **Failure Modes**: Missing required declarations.
*   **Rollback Target**: Stage 26
*   **Estimated Human Time**: 1h
*   **Estimated AI Time**: 0m
*   **Automation Potential**: V1 (Packaging script)

### Stage 28: Submission Readiness
*   **Objective**: Dispatch the paper to the publisher.
*   **Responsible Actor**: Human
*   **Required Inputs**: Submission Package.
*   **Generated Outputs**: Submission Confirmation.
*   **Templates**: `SubmissionChecklist.md`
*   **Folders**: `journals/`
*   **Identifiers**: None
*   **Approval Gate**: `Terminal (Published/Submitted)`
*   **Validation Checklist**: [ ] Submission receipt received.
*   **Failure Modes**: Portal rejection (file size limit).
*   **Rollback Target**: Stage 27
*   **Estimated Human Time**: 1h
*   **Estimated AI Time**: 0m
*   **Automation Potential**: V1 (Manual)

---

## Part 2: ResearchOS Master Checklist

To produce one Q1 review paper, follow these steps sequentially. Do not advance if a checkbox is unchecked.

- [ ] `1.` Run Initialization Templates.
- [ ] `2.` Draft Topic Boundaries. Lock `Topic Gate`.
- [ ] `3.` Draft `ReviewProtocol.md`.
- [ ] `4.` Shortlist `Journal`.
- [ ] `5.` Finalize Boolean Strings. Lock `Protocol Lock`.
- [ ] `6.` Run Searches. Lock `Search Lock`.
- [ ] `7.` Deduplicate Raw Data.
- [ ] `8.` Title Screen.
- [ ] `9.` Abstract Screen. Lock `Phase 1 Lock`.
- [ ] `10.` Download candidate `PDFs`.
- [ ] `11.` Full-Text Screen against Protocol. Lock `Corpus Lock`.
- [ ] `12.` Extract data points into `PaperExtraction.md`.
- [ ] `13.` Link extractions in `EvidenceLedger.md`. Lock `Extraction Lock`.
- [ ] `14.` Resolve aliases for `Method`, `Dataset` into `knowledge/`.
- [ ] `15.` Assign `Methods` to hierarchical nodes. Lock `Taxonomy Lock`.
- [ ] `16.` Execute pivot queries to build `ComparisonMatrix.md`.
- [ ] `17.` Analyze timeline for `TrendMap.md`.
- [ ] `18.` Map topological omissions in `GapAnalysis.md`.
- [ ] `19.` Structure the synthesis into `PaperOutline.md`. Lock `Synthesis Lock`.
- [ ] `20.` Draft prose around the `Claim` nodes.
- [ ] `21.` Verify `CIT` pointers resolve to `EVD` IDs.
- [ ] `22.` Draft `Figures`.
- [ ] `23.` Compile `Tables`. Lock `Draft Lock`.
- [ ] `24.` Simulate Reviewer #2 in `ReviewerReport.md`.
- [ ] `25.` Address feedback in `RevisionPlan.md`.
- [ ] `26.` Perform Final Provenance Compilation. Lock `Review Lock`.
- [ ] `27.` Draft `CoverLetter.md` and assemble payload.
- [ ] `28.` Upload to publisher portal. Verify Submission.

---

## Part 3: ResearchOS Artifact Map

The data transformation pipeline demonstrating how raw thought becomes a published paper.

`Topic Idea`
↓
`ReviewProtocol.md` *(Scope Locked)*
↓
`SearchLog.md` *(Query Locked)*
↓
`master_candidates.csv` *(Raw Metadata)*
↓
`phase2_ledger.csv` *(Screening Approved)*
↓
`03_pdfs/accepted/` *(Ground Truth Secured)*
↓
`PaperExtraction.md` *(Parsed Entities)*
↓
`EvidenceLedger.md` *(Provenance Pointers)*
↓
`knowledge/CanonicalObjects` *(Global Knowledge Graph)*
↓
`TaxonomyTree.md` *(Structural Scaffold)*
↓
`ComparisonMatrix.md` *(Synthesized Benchmarks)*
↓
`GapAnalysis.md` *(Identified White-space)*
↓
`PaperOutline.md` *(Manuscript Skeleton)*
↓
`manuscripts/Draft_v1.md` *(Prose)*
↓
`ReviewerReport.md` *(Feedback)*
↓
`manuscripts/Revision_v2.md` *(Refined Prose)*
↓
`SubmissionPackage.zip` *(Payload)*

---

## Part 4: ResearchOS Dependency Graph

This directed acyclic graph ensures circular dependencies (e.g., extracting data before locking the protocol) are impossible.

```mermaid
graph TD
    %% Planning Phase
    S1[1. Initialization] --> S2[2. Topic Definition]
    S2 --> S3[3. Protocol Creation]
    S2 --> S4[4. Journal Selection]
    S3 --> S5[5. Search Query Design]
    S4 --> S5
    
    %% Literature Intake
    S5 --> S6[6. Literature Collection]
    S6 --> S7[7. Deduplication]
    S7 --> S8[8. Title Screening]
    S8 --> S9[9. Abstract Screening]
    S9 --> S10[10. PDF Collection]
    S10 --> S11[11. Full Text Screening]
    
    %% Knowledge & Provenance
    S11 --> S12[12. Extraction]
    S12 --> S13[13. Evidence Registration]
    S12 --> S14[14. Knowledge Registration]
    
    %% Synthesis
    S13 --> S15[15. Taxonomy Construction]
    S14 --> S15
    S15 --> S16[16. Comparative Matrix Construction]
    S15 --> S17[17. Trend Analysis]
    S15 --> S18[18. Gap Analysis]
    S16 --> S19[19. Outline Creation]
    S17 --> S19
    S18 --> S19
    
    %% Writing
    S19 --> S20[20. Section Drafting]
    S20 --> S21[21. Citation Verification]
    S19 --> S22[22. Figure Planning]
    S16 --> S23[23. Table Planning]
    S21 --> S24[24. Reviewer Simulation]
    S22 --> S24
    S23 --> S24
    
    %% Review & Output
    S24 --> S25[25. Revision Cycle]
    S25 --> S26[26. Final Quality Audit]
    S26 --> S27[27. Journal Packaging]
    S27 --> S28[28. Submission Readiness]
```
