# Synthesis Engine Architecture

The missing component in the flow is the **Synthesis Engine**. 

While the Knowledge Engine builds a massive, multidimensional web of facts (The Knowledge Graph), you cannot directly write a linear manuscript from a graph. The **Synthesis Engine** acts as the analytical projector. Its sole responsibility is to query the Knowledge Graph, flatten its complexity, and project it into structured, linear artifacts (matrices, taxonomies, and outlines) that answer the Research Questions. 

It forms the bridge between raw data (Knowledge Engine) and human-readable prose (Writing Engine).

---

## 1. Inputs and Outputs

The Synthesis Engine operates strictly as a transformation layer.

**Inputs:**
*   The unified **Knowledge Graph** (Nodes, Edges, Contradictions).
*   The **Review Protocol** (Specifically: Research Questions and Scope).
*   The **Paper Outline** (Specifically: The target Taxonomy and Section structure).

**Outputs (Synthesis Artifacts):**
*   `TaxonomyTree.md`: A hierarchical classification of the field.
*   `ComparisonMatrix.md`: 2D tables comparing Methods against Datasets/Metrics.
*   `GapAnalysis.md`: Mechanically identified research blind spots.
*   `TrendMap.md`: Chronological evolution of the domain.
*   `ClaimLedger.md`: The finalized list of supported thesis statements to be written into prose.

---

## 2. Core Synthesis Operations

How does the engine actually synthesize 10,000 papers? It executes specific analytical operations over the Knowledge Graph:

### A. Taxonomic Projection (Structuring the Field)
The human author defines empty `Taxonomy Nodes` (e.g., "Generative Approaches" vs "Discriminative Approaches"). The Synthesis Engine queries the Knowledge Graph for all `Method` nodes and clusters them beneath these taxonomy nodes based on their edge attributes. This automatically builds Section 4 (Taxonomy) of the Q1 Paper Outline.

### B. Matrix Generation (Comparative Analysis)
To build Section 5 (Comparative Analysis), the Engine executes a pivot operation. 
*   **Query**: Find all `Method` nodes that have an `EVALUATED_ON` edge to `Dataset-X`.
*   **Operation**: Extract the `ACHIEVES` edge values (the Metrics) and pivot them into a 2D markdown table. 
*   **Result**: An auto-generated, perfectly cited benchmark comparison table where every cell is an `Evidence` node pointer.

### C. Contradiction Surfacing (Nuance & Debate)
Q1 reviews do not just list facts; they analyze disagreement. The engine scans the graph for `Contradiction` edges (created when two papers claim opposing facts about the same entity). It isolates these sub-graphs and structures them into "Debate" blocks, forcing the Writing Engine to address the academic friction rather than ignoring it.

### D. Algorithmic Gap Identification (White-space Mapping)
Instead of relying on human intuition to guess what hasn't been researched, the engine performs topological "white-space" mapping. 
*   If the graph contains `Task A` and `Dataset B`.
*   And 500 `Method` nodes solve `Task A`.
*   But zero `Method` nodes have an `EVALUATED_ON` edge to `Dataset B`.
*   The engine mechanically generates a `Gap` node: *"Task A is severely under-evaluated on Dataset B."*

### E. Temporal Trend Analysis
By analyzing the `Timestamp` properties on edges (e.g., when a `Method` was first proposed, or when a `Dataset` peaked in `USES` edges), the engine automatically drafts chronological trend summaries for Section 2.2 (Historical Development).

---

## 3. Human Approval Gates

The Synthesis Engine requires deep human judgment. Humans do not write the matrices, but they govern the logic:

*   **Taxonomy Approval**: Humans must approve the structural logic of the Taxonomy Tree before the Engine populates it.
*   **Gap Validation**: Algorithmic gaps might be scientifically trivial. A human must review the generated `GapAnalysis.md` and elevate only the meaningful ones to the final paper.
*   **Contradiction Framing**: Humans must decide if a surfaced contradiction is due to a flaw in one of the papers (which requires a `Limitation` note) or a genuine open debate in the field.

---

## 4. Future Automation Hooks

*   **LLM Matrix Summarization**: Once the Engine generates a 50-row Comparative Matrix, an LLM agent can be prompted with the matrix to draft a highly accurate, bulleted summary of the "Key Observations" without ever needing to read the original 50 PDFs.
*   **Auto-Clustering (Unsupervised Taxonomy)**: Instead of a human defining the Taxonomy Nodes, a clustering algorithm (e.g., K-Means on semantic embeddings of the `Method` nodes) could automatically propose a novel way to classify the literature.
*   **Graph Query Agents**: A natural language interface where the human types: *"Show me a table of all reinforcement learning methods applied to robotics between 2022-2025,"* and an agent translates this into a graph query, instantly generating a cited markdown table.
