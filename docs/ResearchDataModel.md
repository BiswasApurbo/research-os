# ResearchOS Logical Data Model

ResearchOS does not operate on a traditional relational database (RDBMS) paradigm. It functions as a **Knowledge Operating System**. The logical data model is a massive Directed Acyclic Graph (DAG) designed to support 10,000+ papers while guaranteeing absolute provenance, traceability, and readiness for future automation.

Instead of flat tables, data flows from raw discovery down to synthesized publication through strict parent-child relationships and join nodes.

---

## 1. Conceptual Graph

The following graph maps the flow of knowledge from project genesis through literature extraction and up into the final submission.

```mermaid
graph TD
    %% Core Project & Governance
    PRJ[Project] --> PRO[Protocol]
    PRJ --> TAX[Taxonomy Node]
    PRJ --> CPT[Concept]
    PRJ --> RVS[Revision]

    %% Literature & Extraction Pipeline
    PRO --> SRCH[Search Session]
    SRCH --> PPR[Paper]
    PPR --> SCR[Screening Decision]
    PPR --> PDF[PDF]
    PPR --> EXT[Extraction Record]

    %% Semantic Knowledge Nodes
    EXT --> DAT[Dataset]
    EXT --> MTH[Method]
    EXT --> MTC[Metric]

    %% Provenance & Synthesis Bridge
    EXT --> EVD[Evidence]
    CLM[Claim] --> EVD
    EVD --> CIT[Citation]

    %% Manuscript Generation
    TAX --> CLM
    RVS --> CLM
    RVS --> GAP[Gap]
    RVS --> FIG[Figure]
    RVS --> TBL[Table]
    
    %% Review & Output
    RVS --> REV[Reviewer Report]
    RVS --> SUB[Submission Package]
    SUB --> JRN[Journal]

    classDef core fill:#2d3436,stroke:#dfe6e9,stroke-width:2px,color:#fff;
    classDef lit fill:#0984e3,stroke:#74b9ff,stroke-width:2px,color:#fff;
    classDef know fill:#00b894,stroke:#55efc4,stroke-width:2px,color:#fff;
    classDef prov fill:#e17055,stroke:#fab1a0,stroke-width:2px,color:#fff;
    classDef manu fill:#6c5ce7,stroke:#a29bfe,stroke-width:2px,color:#fff;

    class PRJ,PRO core;
    class SRCH,PPR,SCR,PDF,EXT lit;
    class CPT,DAT,MTH,MTC,TAX know;
    class EVD,CIT,CLM prov;
    class RVS,GAP,FIG,TBL,REV,SUB,JRN manu;
```

---

## 2. Entity Definitions

### 1. Project
*   **Purpose**: The ultimate root node that encapsulates the entire research endeavor.
*   **Required attributes**: `ProjectID`, `Title`, `LeadAuthor`, `Status`, `CreatedAt`.
*   **Optional attributes**: `FundingSource`, `Acknowledgments`.
*   **Parent relationships**: [None]
*   **Child relationships**: `Protocol`, `Concept`, `Taxonomy Node`, `Revision`.
*   **Allowed lifecycle**: Genesis → Active → Suspended → Published.
*   **Creates in**: Topic.
*   **Consumes in**: All stages.

### 2. Protocol
*   **Purpose**: The immutable rulebook governing how evidence can be collected and utilized.
*   **Required attributes**: `ProtocolID`, `ReviewType`, `ResearchQuestions`, `Scope`, `InclusionCriteria`, `ExclusionCriteria`.
*   **Optional attributes**: `TargetJournalShortlist`, `Risks`.
*   **Parent relationships**: `Project`.
*   **Child relationships**: `Search Session`.
*   **Allowed lifecycle**: Draft → Approved → Revised → Frozen.
*   **Creates in**: Protocol.
*   **Consumes in**: Literature, Extraction, Screening.

### 3. Search Session
*   **Purpose**: An immutable ledger entry proving exactly how, where, and when literature was queried.
*   **Required attributes**: `SearchID`, `Database`, `ExactBooleanString`, `DateExecuted`, `RawHitCount`.
*   **Optional attributes**: `FiltersApplied`, `ExportFilename`.
*   **Parent relationships**: `Protocol`.
*   **Child relationships**: `Paper`.
*   **Allowed lifecycle**: Executed → Logged → Locked.
*   **Creates in**: Literature.
*   **Consumes in**: Protocol Audit.

### 4. Paper
*   **Purpose**: The canonical metadata record for a discovered piece of literature.
*   **Required attributes**: `PaperID` (Hash), `Title`, `Year`, `Authors`, `State`.
*   **Optional attributes**: `DOI`, `Venue`, `Abstract`, `BibTeX`.
*   **Parent relationships**: `Search Session`.
*   **Child relationships**: `PDF`, `Screening Decision`, `Extraction Record`.
*   **Allowed lifecycle**: Raw → Deduplicated → Candidate → Accepted / Rejected.
*   **Creates in**: Literature.
*   **Consumes in**: Screening, Extraction, Citation.

### 5. PDF
*   **Purpose**: The physical, cryptographic binary file backing a paper's claims.
*   **Required attributes**: `FileHash` (SHA256), `Size`, `LocalPath`.
*   **Optional attributes**: `OCR_Status`, `ParsedTextRef`.
*   **Parent relationships**: `Paper`.
*   **Child relationships**: [None]
*   **Allowed lifecycle**: Retrieved → Verified.
*   **Creates in**: Literature (Retrieval).
*   **Consumes in**: Screening (Phase 2), Extraction.

### 6. Screening Decision
*   **Purpose**: The PRISMA-compliant audit trail recording exactly why a human accepted or rejected a paper.
*   **Required attributes**: `DecisionID`, `DecisionType` (Include/Exclude/Maybe), `Phase` (1 or 2), `EvaluatorID`, `Timestamp`.
*   **Optional attributes**: `RejectionCriterion`, `EvaluatorNotes`.
*   **Parent relationships**: `Paper`.
*   **Child relationships**: [None]
*   **Allowed lifecycle**: Pending → Evaluated.
*   **Creates in**: Literature (Screening).
*   **Consumes in**: Synthesis, Reporting.

### 7. Extraction Record
*   **Purpose**: The structured, atomic insights physically pulled from a verified PDF.
*   **Required attributes**: `ExtractionID`, `ExtractorID`, `Timestamp`, `RawPassage`.
*   **Optional attributes**: `PageNumber`, `AnnotatedText`.
*   **Parent relationships**: `Paper`.
*   **Child relationships**: `Dataset`, `Method`, `Metric`, `Evidence`.
*   **Allowed lifecycle**: Draft → Approved.
*   **Creates in**: Extraction.
*   **Consumes in**: Evidence, Synthesis.

### 8. Claim
*   **Purpose**: A synthesized, manuscript-ready factual statement (e.g., "Transformers suffer from quadratic attention complexity").
*   **Required attributes**: `ClaimID`, `TextContent`, `Status`.
*   **Optional attributes**: `ConfidenceLevel`, `ContestedFlag`.
*   **Parent relationships**: `Taxonomy Node`, `Revision`.
*   **Child relationships**: `Evidence`.
*   **Allowed lifecycle**: Proposed → Supported → Integrated.
*   **Creates in**: Synthesis.
*   **Consumes in**: Writing.

### 9. Evidence
*   **Purpose**: The paramount "Join Node" that proves a `Claim` is supported by a specific `Extraction Record`.
*   **Required attributes**: `EvidenceID`, `Claim_Ref`, `Extraction_Ref`, `MatchType` (Direct/Implied).
*   **Optional attributes**: `ContradictoryNote`.
*   **Parent relationships**: `Claim`, `Extraction Record`.
*   **Child relationships**: `Citation`.
*   **Allowed lifecycle**: Linked → Verified.
*   **Creates in**: Evidence.
*   **Consumes in**: Review, Submission.

### 10. Citation
*   **Purpose**: The formatted representation of an `Evidence` node in the final manuscript.
*   **Required attributes**: `CitationID`, `StyleFormat` (e.g., APA, IEEE), `RenderedString`.
*   **Optional attributes**: `PagePrefix`.
*   **Parent relationships**: `Evidence`.
*   **Child relationships**: [None]
*   **Allowed lifecycle**: Draft → Formatted.
*   **Creates in**: Writing.
*   **Consumes in**: Review, Submission.

### 11. Concept
*   **Purpose**: A global glossary of foundational terms ensuring semantic consistency.
*   **Required attributes**: `ConceptID`, `Name`, `CanonicalDefinition`.
*   **Optional attributes**: `Synonyms`, `OntologyRef`.
*   **Parent relationships**: `Project`.
*   **Child relationships**: [None]
*   **Allowed lifecycle**: Draft → Standardized.
*   **Creates in**: Protocol, Extraction.
*   **Consumes in**: Synthesis, Writing.

### 12. Dataset
*   **Purpose**: A specific data corpus utilized by a paper, extracted to map evaluation landscapes.
*   **Required attributes**: `DatasetID`, `Name`.
*   **Optional attributes**: `Size`, `AccessURL`, `Modality`.
*   **Parent relationships**: `Extraction Record`.
*   **Child relationships**: [None]
*   **Allowed lifecycle**: Identified → Merged.
*   **Creates in**: Extraction.
*   **Consumes in**: Synthesis (Comparative Analysis).

### 13. Method
*   **Purpose**: A specific algorithm, framework, or technique evaluated in a paper.
*   **Required attributes**: `MethodID`, `Name`, `Category`.
*   **Optional attributes**: `BaseArchitecture`, `OpenSourceFlag`.
*   **Parent relationships**: `Extraction Record`.
*   **Child relationships**: [None]
*   **Allowed lifecycle**: Identified → Merged.
*   **Creates in**: Extraction.
*   **Consumes in**: Synthesis.

### 14. Metric
*   **Purpose**: A quantitative evaluation standard used to benchmark methods.
*   **Required attributes**: `MetricID`, `Name`.
*   **Optional attributes**: `Formula`, `Unit`.
*   **Parent relationships**: `Extraction Record`.
*   **Child relationships**: [None]
*   **Allowed lifecycle**: Identified → Merged.
*   **Creates in**: Extraction.
*   **Consumes in**: Synthesis.

### 15. Figure
*   **Purpose**: Visual representation of data or architecture for the manuscript.
*   **Required attributes**: `FigureID`, `Caption`, `FilePath`, `OrderIndex`.
*   **Optional attributes**: `AltText`, `SourceCode` (if generated).
*   **Parent relationships**: `Revision`.
*   **Child relationships**: [None]
*   **Allowed lifecycle**: Draft → Rendered → Approved.
*   **Creates in**: Writing.
*   **Consumes in**: Submission.

### 16. Table
*   **Purpose**: Structured tabular data synthesizing multiple extractions.
*   **Required attributes**: `TableID`, `Caption`, `DataPayload`, `OrderIndex`.
*   **Optional attributes**: `Footnotes`.
*   **Parent relationships**: `Revision`.
*   **Child relationships**: [None]
*   **Allowed lifecycle**: Draft → Approved.
*   **Creates in**: Synthesis, Writing.
*   **Consumes in**: Submission.

### 17. Gap
*   **Purpose**: An explicitly identified unresolved research problem to be highlighted as a contribution.
*   **Required attributes**: `GapID`, `Description`, `Severity`.
*   **Optional attributes**: `ProposedSolution`.
*   **Parent relationships**: `Revision`.
*   **Child relationships**: [None]
*   **Allowed lifecycle**: Identified → Validated.
*   **Creates in**: Synthesis.
*   **Consumes in**: Writing.

### 18. Taxonomy Node
*   **Purpose**: A category or classification within the final synthesized framework.
*   **Required attributes**: `TaxonomyID`, `Label`, `Level` (Depth).
*   **Optional attributes**: `Description`, `ParentNodeID`.
*   **Parent relationships**: `Project` (or self, for hierarchy).
*   **Child relationships**: `Claim`.
*   **Allowed lifecycle**: Draft → Frozen.
*   **Creates in**: Synthesis.
*   **Consumes in**: Writing.

### 19. Journal
*   **Purpose**: The target venue, dictating format constraints and scope.
*   **Required attributes**: `JournalID` (ISSN), `Name`, `Publisher`.
*   **Optional attributes**: `ImpactFactor`, `WordLimit`, `RequiredStyle`.
*   **Parent relationships**: `Submission Package`.
*   **Child relationships**: [None]
*   **Allowed lifecycle**: Shortlisted → Selected.
*   **Creates in**: Protocol.
*   **Consumes in**: Submission.

### 20. Reviewer Report
*   **Purpose**: Feedback (internal or external) requiring resolution.
*   **Required attributes**: `ReportID`, `ReviewerName`, `FeedbackPayload`, `Status` (Open/Resolved).
*   **Optional attributes**: `ResolutionNotes`.
*   **Parent relationships**: `Revision`.
*   **Child relationships**: [None]
*   **Allowed lifecycle**: Pending → Addressed.
*   **Creates in**: Review.
*   **Consumes in**: Writing (Iterative).

### 21. Revision
*   **Purpose**: A distinct semantic version of the manuscript draft.
*   **Required attributes**: `RevisionID`, `Version` (e.g., v1.2), `CreatedAt`.
*   **Optional attributes**: `Changelog`.
*   **Parent relationships**: `Project`.
*   **Child relationships**: `Claim`, `Figure`, `Table`, `Gap`, `Reviewer Report`, `Submission Package`.
*   **Allowed lifecycle**: Drafting → Review → Locked.
*   **Creates in**: Writing.
*   **Consumes in**: Review.

### 22. Submission Package
*   **Purpose**: The ultimate, compiled output artifact containing everything required by the target Journal.
*   **Required attributes**: `PackageID`, `CompileDate`, `ApprovalSignoff`.
*   **Optional attributes**: `CoverLetterPath`, `SupplementaryDataPath`.
*   **Parent relationships**: `Revision`.
*   **Child relationships**: `Journal`.
*   **Allowed lifecycle**: Building → Sent → Accepted/Rejected.
*   **Creates in**: Submission.
*   **Consumes in**: External World.
