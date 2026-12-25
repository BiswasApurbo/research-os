# ResearchOS Specification (v1.0 - RFC)

## 1. Vision
ResearchOS is a governed, local-first, evidence-driven operating system. Its singular purpose is to transform a broad research topic into a rigorously argued, publication-ready Q1 review or survey paper. It is not an AI chatbot or a generic writing assistant. It is a strict compiler for human knowledge.

## 2. Core Design Philosophy
ResearchOS is architected akin to Git, LLVM, and Neo4j. It treats research as a Directed Acyclic Graph (DAG) of evidence. Every entity receives a permanent, cryptographically sound identifier. Factual claims in the manuscript are treated as pointers that must logically resolve to an immutable raw data source (e.g., a PDF hash). Hallucination is prevented algorithmically by failing to compile if pointers break.

## 3. Design Principles
*   **Evidence-first**: No claim exists without provenance.
*   **Zero Hallucination Tolerance**: Cryptographic traceability prevents fake citations.
*   **Human Approval Gates**: Irreversible decisions require explicit human sign-off.
*   **Local-first**: Data ownership remains with the researcher.
*   **Model-agnostic**: The architecture functions independently of any specific AI provider.
*   **Journal-agnostic**: The output conforms to Q1 standards, adaptable to specific venues.

## 4. Overall System Architecture
The system operates as a unidirectional pipeline. Raw literature is ingested, deduped, and filtered. Surviving papers are mechanically extracted into atomic semantic objects (`Method`, `Dataset`, `Metric`). These objects form a massive Knowledge Graph. The graph is queried to generate structured matrices and taxonomies, which are finally rendered into prose.

## 5. Major Engines
*   **Planning Engine**: Governs project scoping via the `ReviewProtocol.md` and sets target outlines.
*   **Literature Intake Engine**: Manages database queries, deduplication, and a two-phase PRISMA screening lifecycle.
*   **Knowledge Engine**: Parses PDFs, resolves semantic entities, and builds the canonical Knowledge Graph.
*   **Provenance System**: Minting and enforcing the immutable identifier schemas (`PPR-`, `EXT-`, `CIT-`).
*   **Synthesis Engine**: Projects the multidimensional graph into linear artifacts (matrices, taxonomy trees).
*   **Writing Engine**: Translates synthesized ledgers into flowing academic prose.
*   **Review Engine**: Validates coverage and journal-fit before submission.
*   **Memory Engine**: Preserves historical project contexts and cross-project knowledge (e.g., global Concept definitions).
*   **Governance Engine**: Enforces the state machine, preventing stage skipping.

## 6. Research Workflow
ResearchOS enforces a rigid 9-stage linear workflow:
1. `Topic` → 2. `Protocol` → 3. `Literature` → 4. `Extraction` → 5. `Evidence` → 6. `Synthesis` → 7. `Writing` → 8. `Review` → 9. `Submission`.
*Rule: If a flaw is found, the system reverts to the affected stage; silent downstream patching is forbidden.*

## 7. Research Object Lifecycle
Objects transition through strict states. Example (Paper):
`RAW` (Exported) → `DEDUPLICATED` → `SCREEN_1_PASS` → `PDF_RETRIEVED` → `ACCEPTED` (Frozen Corpus).

## 8. Provenance Chain
The integrity of the OS relies on this unbroken chain:
`Sentence` → `Citation` → `Evidence` → `Claim` → `Extraction Record` → `Paper` → `PDF (SHA256)` → `Search Session`.

## 9. Logical Data Model
A DAG mapping 22 core entities. Key relationships:
*   `Paper` --`USES`--> `Dataset`
*   `Paper` --`PROPOSES`--> `Method`
*   `Claim` --`SUPPORTED_BY`--> `Evidence`
*   `Evidence` --`DERIVED_FROM`--> `Extraction Record`

## 10. Folder Architecture
*   `literature/`: Raw exports, deduped lists, PDF blobs, screening ledgers.
*   `evidence/`: Extraction records and Evidence mapping ledgers.
*   `synthesis/`: Auto-generated taxonomy trees, matrices, and claim ledgers.
*   `knowledge/`: Cross-project canonical objects (`Concepts`, `Methods`).
*   `manuscripts/`: Drafts, revisions, and submission packages.
*   `templates/` & `workflows/`: System configuration and rules.

## 11. Human Approval Gates
1.  **Search Lock**: Confirms all databases queried.
2.  **Phase 1 Lock**: Confirms title/abstract triage.
3.  **Corpus Finalization**: Locks the Phase 2 accepted PDFs.
4.  **Taxonomy Approval**: Confirms the structural scaffold.
5.  **Contradiction Resolution**: Dictates how conflicting claims are framed.

## 12. Governance Rules
*   **No Unsupported Claims**: Central claims without `Evidence` links are stripped from compilation.
*   **Merge over Delete**: Duplicates are merged to preserve origin tracking; never deleted.
*   **Taint Tracking**: If a paper is retracted, all downstream `Evidence` nodes are marked `TAINTED`.

## 13. Failure States
*   **Broken Pointer**: A `Citation` lacks a valid `Evidence` ID. (Action: Compilation Halt).
*   **Missing Blob**: A `Paper` is approved but the `PDF` is missing. (Action: Block Extraction).
*   **Unresolved Contradiction**: Opposing claims exist without a framing decision. (Action: Flag in Review).

## 14. Future Automation Points
*   **Retrieval**: Scripts querying Unpaywall to auto-fetch PDFs.
*   **Triage**: Local LLMs pre-scoring Phase 1 screening for human bulk-approval.
*   **Entity Resolution**: Semantic embeddings automatically proposing alias merges.
*   **Matrix Generation**: Graph queries auto-rendering `ComparisonMatrix.md`.

## 15. Version Scope
*   **V1 (Current)**: Manual OS. Strict folders, manual UUID tracking, human execution of the state machine.
*   **V2**: LLM-Assisted. Agents handle extraction and entity resolution proposals.
*   **V3**: Autonomous. Graph building and synthesis generation are fully automated; humans only operate the Approval Gates.

## 16. Non-goals
*   It is not a primary data collection tool for wet-lab or clinical trials.
*   It is not a generic note-taking app (e.g., Obsidian/Roam).
*   It is not a consumer chatbot.

## 17. Risks
*   **PDF Parseability**: Complex multi-column PDFs failing text extraction.
*   **API Rate Limits**: Paywalls blocking automated retrieval at scale.
*   **Metadata Degradation**: Poorly formatted raw exports breaking exact-match deduplication.

## 18. Assumptions
*   The human operator is capable of evaluating Q1-level research.
*   The project requires sufficient depth to justify a DAG (not for casual reading).

## 19. Glossary
*   **Canonical Object**: A globally unique entity (e.g., ResNet-50) existing independently of papers.
*   **Evidence Node**: The structural bridge proving an Extraction supports a synthesized Claim.
*   **PRISMA**: Preferred Reporting Items for Systematic Reviews and Meta-Analyses.
