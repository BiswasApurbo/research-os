# MVP Backlog (ResearchOS V1)

This backlog defines the final artifacts and physical files that must be created before the *Dynamic Noise Injection* pilot can begin, strictly categorized by priority.

### 🔴 MUST HAVE (Blocking Execution)
*These artifacts must be physically created in the `templates/` folder today.*
1.  **`project_state.yaml` Template**: The central manifest to track active phases and gate locks.
2.  **`SearchLog.md` Template**: Formatted tables for immutable query tracking.
3.  **`screening_ledger.csv` Schema**: The exact headers required for Phase 1 and Phase 2 screening.
4.  **`TaxonomyTree.md` Template**: The markdown scaffold for hierarchical classification.
5.  **`ClaimLedger.md` Template**: The tracking document bridging the Synthesis and Writing stages.
6.  **`TrendMap.md` & `GapAnalysis.md` Templates**: Scaffolding for synthesis outputs.

### 🟡 SHOULD HAVE (Important for V1 Ergonomics)
*These artifacts prevent fatal human errors during manual V1 operation.*
1.  **Folder-Level READMEs**: Drop a `README.md` into `literature/`, `evidence/`, `knowledge/`, and `synthesis/` containing strict instructions (e.g., "Do NOT edit files in 01_raw_exports").
2.  **Universal Naming Convention Guide**: A quick-reference cheat sheet for the `PREFIX-UUID` format to prevent humans from inventing rogue ID formats.
3.  **Journal Profile Template**: A blank template in `journals/` to track word limits and citation styles for the target venue.

### 🟢 COULD HAVE (Nice to have, but not blocking)
*Minor automations that don't violate V1 constraints.*
1.  **Pointer Validation Script**: A 50-line Python script that scans `manuscripts/Draft.md` and checks if every `[CIT-XYZ]` string exists in the `EvidenceLedger.md`. (Radically reduces QA time at Stage 26).
2.  **VS Code / Obsidian Snippets**: Simple text-expansion macros so typing `/evd` automatically generates a formatted `EVD-[UUID]` string.

### ⚪ WON'T HAVE (Strictly V2/V3 Features)
*Explicitly banned from the current pilot phase to maintain V1 architectural purity.*
1.  **LLM Abstract Screening**: Humans must manually read the CSV files for Phase 1.
2.  **Unpaywall/PDF Auto-fetch**: Humans must manually download and rename PDFs.
3.  **Neo4j / Graph Database Integrations**: The DAG will be managed entirely through linked markdown and CSV files.
4.  **Auto-Generating Matrices**: The pivot tables must be populated manually by a human tracing the evidence nodes.
