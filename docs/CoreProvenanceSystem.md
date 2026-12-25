# Core Provenance System

The Core Provenance System is the cryptographic and logical heart of ResearchOS. ResearchOS is fundamentally a directed acyclic graph (DAG) of evidence. Like Git, it relies on strict immutability, parent-child pointers, and state hashing to ensure that the final output (the manuscript) is a mathematically verifiable derivative of its inputs (the raw literature). 

This document defines the universal identifier system that guarantees complete traceability.

---

## 1. Immutable Identifier System

Everything in ResearchOS is an entity. Every entity receives a permanent, typed ID. Once an ID is minted and locked into an approved state, it can never be mutated—only superseded by a new ID.

### General Rules
*   **Format**: `[PREFIX]-[Hash/DeterministicKey]`
*   **Uniqueness**: Globally unique within the OS instance.
*   **Archival Rule**: IDs are never deleted. If an entity is rejected or replaced, its state transitions to `ARCHIVED` or `REJECTED`, leaving the historical record intact.

---

## 2. Entity Specifications

### **Project** (`PRJ`)
*   **Format**: `PRJ-[ShortSlug]` (e.g., `PRJ-LLM-Safety-2026`)
*   **Lifecycle**: Genesis → Active → Suspended → Published
*   **Parent-Child**: Parent to all entities in the workspace. Child of none.
*   **State Transitions**: Manual intervention only.
*   **Uniqueness**: Strict string match on slug.

### **Journal** (`JRN`)
*   **Format**: `JRN-[ISSN]` (e.g., `JRN-0004-3702`)
*   **Lifecycle**: Registered → Verified.
*   **Parent-Child**: Global entity (No parent).
*   **Uniqueness**: ISSN.

### **Search Session** (`SRCH`)
*   **Format**: `SRCH-[YYYYMMDD]-[SHA1(SearchString+DB)]`
*   **Lifecycle**: Executed → Logged → Locked.
*   **Parent-Child**: Child of `PRJ`. Parent of `PPR`.
*   **State Transitions**: Once results are exported, the session is `Locked`.

### **Paper** (`PPR`)
*   **Format**: `PPR-[AuthorYYYY]-[SHA1(DOI/Title)]`
*   **Lifecycle**: Raw → Deduplicated → Candidate → Accepted/Rejected.
*   **Parent-Child**: Child of `SRCH`. Parent of `SCR`, `PDF`, `EXT`.
*   **State Transitions**: Progresses strictly through the Literature Intake Engine gates.
*   **Uniqueness**: Hash of DOI (or normalized Title+Year if no DOI).

### **PDF Blob** (`PDF`)
*   **Format**: `PDF-[SHA256(FileBlob)]`
*   **Lifecycle**: Retrieved → Verified.
*   **Parent-Child**: Child of `PPR`.
*   **State Transitions**: None. A blob is entirely immutable. If the file changes, the hash changes, generating a new ID.

### **Screening Decision** (`SCR`)
*   **Format**: `SCR-[UUID]`
*   **Lifecycle**: Pending → Evaluated.
*   **Parent-Child**: Child of `PPR`.
*   **State Transitions**: Once the human evaluator signs off, it locks.

### **Extraction Record** (`EXT`)
*   **Format**: `EXT-[PPR-ID]-[SHA1(ExtractedContent)]`
*   **Lifecycle**: Draft → Human-Approved.
*   **Parent-Child**: Child of `PPR`. Parent of `EVD`.
*   **State Transitions**: Must be approved before linking to Claims.

### **Claim** (`CLM`)
*   **Format**: `CLM-[UUID]`
*   **Lifecycle**: Proposed → Supported → Integrated.
*   **Parent-Child**: Child of `PRJ`. Parent of `SEN`.
*   **State Transitions**: A Claim cannot transition to `Supported` unless joined to at least one valid `EVD`.

### **Evidence** (`EVD`)
*   **Format**: `EVD-[UUID]`
*   **Lifecycle**: Linked → Verified.
*   **Parent-Child**: Join node. Child of `CLM` *and* `EXT`. Parent of `CIT`.
*   **State Transitions**: Created when a Claim is mapped to an Extraction Record.
*   **Uniqueness**: Unique per Claim-Extraction pair.

### **Citation** (`CIT`)
*   **Format**: `CIT-[EVD-ID]`
*   **Lifecycle**: Draft → Formatted.
*   **Parent-Child**: Child of `EVD`. 
*   **State Transitions**: Exists purely as the manuscript-ready string representation of an Evidence node.

### **Sentence** (`SEN`)
*   **Format**: `SEN-[SHA1(Text+CIT)]`
*   **Lifecycle**: Draft → Reviewed → Final.
*   **Parent-Child**: Child of `RVS` (Revision).
*   **State Transitions**: If the text or its underlying `CIT` changes, a new `SEN` is spawned.

### **Figure / Table** (`FIG` / `TBL`)
*   **Format**: `FIG-[UUID]` / `TBL-[UUID]`
*   **Lifecycle**: Draft → Approved.
*   **Parent-Child**: Child of `PRJ`. Can be tied to `EVD` if representing extracted data.

### **Revision (Manuscript Draft)** (`RVS`)
*   **Format**: `RVS-[SemVer]` (e.g., `RVS-v1.0.3`)
*   **Lifecycle**: Writing → Review → Locked.
*   **Parent-Child**: Child of `PRJ`. Parent of `SEN`, `REV`.

### **Review (Internal or Peer)** (`REV`)
*   **Format**: `REV-[RVS-ID]-[UUID]`
*   **Lifecycle**: Pending → Completed.
*   **Parent-Child**: Child of `RVS`.

---

## 3. The Complete Provenance Chain

To understand how ResearchOS enforces rigor, observe the provenance chain of a single sentence in the final manuscript. If an auditor or reader questions a statement, the OS traverses the DAG backwards:

**1. Sentence (`SEN`)**: *"Large language models exhibit inverse scaling on task X."* 
↓ *(Contains pointer to)*
**2. Citation (`CIT`)**: `[12]` (Formatted output tied to an Evidence ID)
↓ *(Resolves to)*
**3. Evidence (`EVD`)**: The logical bridge explicitly stating: *"This claim is supported by this extraction."*
↓ *(Requires pointer to)*
**4. Claim (`CLM`)**: The abstracted thesis statement in the `PaperOutline.md` taxonomy.
↓ *(Derived from)*
**5. Extraction Record (`EXT`)**: The human-approved structured data pulling the exact finding from the literature.
↓ *(Child of)*
**6. Paper (`PPR`)**: The canonical metadata record in the `CitationLedger.md`.
↓ *(Backed by)*
**7. PDF (`PDF`)**: The SHA256 hashed binary file stored locally in `03_pdfs/accepted/`.
↓ *(Originating from)*
**8. Search Session (`SRCH`)**: The immutable log in `SearchLog.md` proving exactly when, where, and how the paper was discovered.

---

## 4. Why This Architecture Eliminates Hallucination

If you approach ResearchOS not as a chatbot, but as a Git-like compiler, hallucination becomes structurally impossible for the following reasons:

### 1. Pointer Verification (The "Compiler" Check)
When the manuscript is built (compiling `RVS`), the OS checks every `SEN` node. If a sentence asserts a factual claim, it must contain a `CIT` pointer. The OS walks the pointer back: `CIT` → `EVD` → `EXT` → `PPR` → `PDF`. 
If an LLM hallucinates a citation (e.g., inventing a paper by *Smith et al., 2025*), the `CIT` pointer will fail to resolve to a local `PPR` ID. The manuscript fails to compile.

### 2. Cryptographic Immutability of Ground Truth
Because the `PDF` relies on a SHA256 blob hash, and the `PPR` relies on a hashed DOI/Title, the system's ground truth cannot be faked. An LLM cannot forge the cryptographic hash of a non-existent PDF. 

### 3. Separation of Extraction and Synthesis
In a standard chatbot, extraction and writing happen in the same context window, making it easy for the model to blend reality with training data. In ResearchOS:
*   Extraction (`EXT`) is strictly tied to the immutable `PDF`.
*   Writing (`SEN`) is strictly tied to the `EXT`.
The LLM writing the sentence is never asked, "What is true about this topic?" It is only asked, "Translate `EXT-0045` into a coherent `SEN`." The graph structure physically prevents out-of-bounds generation from bleeding into the manuscript. 

If it's not in the graph, it doesn't exist.
