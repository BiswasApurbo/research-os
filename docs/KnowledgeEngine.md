# Knowledge Engine Architecture

The Knowledge Engine is the core synthesis processor of ResearchOS. If the Provenance System (like Git) ensures traceability, and the Literature Intake Engine ensures comprehensive data collection, the Knowledge Engine (akin to LLVM and Neo4j) acts as the compiler and graph database. Its responsibility is to parse tens of thousands of unstructured PDFs and compile them into a unified, queryable, and contradiction-aware Knowledge Graph, ultimately generating synthesis-ready structures for Q1 review papers.

---

## 1. Knowledge Pipeline

The Knowledge Engine processes data through a strict, unidirectional pipeline. Each stage applies a specific transformation, moving from raw unstructured data to high-order semantic intelligence.

1.  **PDF (Raw Source)**: The cryptographically hashed binary file.
2.  **Extraction**: Mechanical parsing of the PDF to extract semi-structured textual assertions and data payloads (e.g., extracting a table of results or a stated limitation).
3.  **Normalization**: Standardizing formats (e.g., enforcing ISO 8601 for dates, standardizing metric formatting like % vs decimal).
4.  **Canonical Concepts**: Mapping extracted terms to the global ontology (e.g., recognizing that "LLM" and "Large Language Model" are the same entity).
5.  **Knowledge Objects**: Instantiating discrete, independent semantic nodes (e.g., creating a `Method` node for a newly discovered algorithm).
6.  **Relationships**: Constructing the directed edges between objects (e.g., defining that a `Method` was `EVALUATED_ON` a `Dataset`).
7.  **Knowledge Graph**: The aggregation of all objects and edges into a massive, interconnected mesh mapping the entire research field.
8.  **Synthesis-Ready Knowledge**: Sub-graphs projected out of the main Knowledge Graph, filtered and formatted specifically to populate the `PaperOutline.md` (e.g., querying all `Methods` connected to a specific `Taxonomy Node` to auto-generate a Comparative Analysis matrix).

---

## 2. Canonical Knowledge Objects

A critical architectural rule: **Knowledge objects exist independently of any paper.** A paper does not *contain* a method; a paper *references* a method. If 300 papers evaluate "ResNet-50", there is only one "ResNet-50" object in the OS, connected to 300 paper nodes via edges.

ResearchOS represents knowledge via the following canonical objects:

*   **Concept**: A foundational term or theoretical construct.
*   **Method**: An algorithmic approach, mathematical model, or technique.
*   **Architecture**: A specific structural design of a system (e.g., Transformer).
*   **Dataset**: A specific corpus of data used for training or evaluation.
*   **Metric**: A quantitative standard of measurement (e.g., F1-Score).
*   **Task**: The specific problem being solved (e.g., Image Classification).
*   **Application**: A real-world use case for a method or task.
*   **Domain**: The broader scientific or industry field.
*   **Challenge**: An identified difficulty or barrier in the domain.
*   **Limitation**: A specific flaw or boundary condition of a Method.
*   **Future Direction**: An explicitly proposed next step for research.
*   **Taxonomy Node**: A hierarchical category created by the author to structure the review paper.
*   **Trend**: A temporal pattern extracted across multiple years.
*   **Benchmark**: A standardized combination of a Dataset, Task, and Metric.
*   **Evaluation Protocol**: The specific rules under which a Benchmark is executed.

---

## 3. Entity Resolution

At scale, the OS must resolve entity fragmentation (e.g., "ResNet", "ResNet-50", "ResNet50"). 

*   **The Alias Ledger**: Every canonical object contains an `Aliases` array. The object is referred to by a rigid `GlobalID`, never by its string name.
*   **Resolution Mechanism**: 
    1. **Lexical Normalization**: Strings are stripped of spaces, punctuation, and capitalization. 
    2. **Semantic Distance**: If an extracted term does not match the ledger perfectly, it enters a `Purgatory` state. The engine calculates semantic similarity against existing canonical objects.
*   **Conflict Handling**: If a term could refer to two different canonical objects (e.g., "GAN" as Generative Adversarial Network vs. Global Area Network), the system analyzes the subgraph (neighboring nodes like the paper's Domain) for context. If ambiguity remains, the merge request is flagged for **Human Approval**. Once merged, all historical edges update to point to the canonical ID.

---

## 4. Knowledge Graph Design

The Knowledge Graph is constructed via strictly typed edges (relationships) connecting the canonical objects. 

**Example Edges:**
*   `Paper` --`PROPOSES`--> `Method`
*   `Paper` --`USES`--> `Dataset`
*   `Method` --`EVALUATED_ON`--> `Dataset`
*   `Method` --`IMPROVES_UPON`--> `Method`
*   `Method` --`ACHIEVES`--> `Metric` (Edge property: Score value)
*   `Challenge` --`SOLVED_BY`--> `Method`
*   `Method` --`SUFFERS_FROM`--> `Limitation`
*   `Paper` --`IDENTIFIES`--> `Future Direction`
*   `Gap` --`CONNECTED_TO`--> `Taxonomy Node`
*   `Claim` --`SUPPORTED_BY`--> `Evidence`

This structure allows complex traversal. For example, a query can ask: *"Find all Methods that IMPROVE_UPON [Method X], were EVALUATED_ON [Dataset Y], and SUFFER_FROM [Limitation Z]."*

---

## 5. Cross-paper Fusion

When scaling to 10,000 papers, hundreds of papers will discuss the exact same canonical object. 

*   **Additive Fusion**: If 300 papers use a dataset, the Knowledge Engine does not duplicate the dataset. It simply creates 300 `USES` edges pointing to the canonical `Dataset` node. The dataset's `In-Degree` centralizes its importance.
*   **Storing Disagreements**: ResearchOS does not force consensus; it maps debate. If Paper A claims a method's accuracy is 85% and Paper B claims it is 72%, the system creates two separate `EVD` (Evidence) nodes. Both are linked to the `Method` via `REPORTED_SCORE` edges.
*   **Contradiction Nodes**: When two extracted claims are in direct logical opposition, a `Contradiction` edge is drawn between them. The synthesis engine will physically output this contradiction into the Comparative Analysis section of the manuscript, preserving academic nuance.

---

## 6. Versioning

Knowledge is temporal and highly mutable over time. The engine handles versioning immutably, akin to Git commits.

*   **Updated Papers**: If a preprint is updated or published, a new `Paper` ID is minted. An `IS_NEW_VERSION_OF` edge connects it to the old ID. The old ID's state shifts to `SUPERSEDED`.
*   **Retracted Papers**: If a paper is retracted, its state changes to `RETRACTED`. The engine recursively traverses the graph and marks all child `Extraction`, `Evidence`, and `Claim` nodes as `TAINTED`. If a tainted claim exists in the active manuscript, the OS compiler throws a fatal error.
*   **Temporal Edges**: Metrics and benchmark scores are not static object properties; they exist on the edge. An `ACHIEVES` edge contains a `Timestamp` or `Year` property, allowing the OS to plot performance improvements over time (Trends).

---

## 7. Confidence Model

To ensure reliability, every canonical knowledge object and edge maintains intrinsic metadata regarding its epistemological strength:

*   **Confidence**: An algorithmic score (0.0 - 1.0) based on source quality, extraction certainty, and edge density.
*   **Support Count**: The sheer number of distinct, peer-reviewed papers providing edges to the object.
*   **Contradictions**: The count of explicitly opposing claims linked to the object.
*   **Evidence Coverage**: The ratio of direct extraction edges vs. implied or transitive edges.
*   **Review Status**: (`Pending`, `Human-Verified`, `Disputed`). 

---

## 8. Human Approval

While the graph scales massively, humans remain the ultimate gatekeepers of the knowledge base. The OS requires human approval at specific architectural chokepoints:

*   **Knowledge Commits**: Approving raw extractions before they are allowed to spawn canonical objects.
*   **Taxonomy Creation**: Humans define the `Taxonomy Nodes` to structure the narrative; the OS populates them.
*   **Concept Merges**: When Entity Resolution yields low-confidence semantic matches, a human must manually accept or reject the alias merge.
*   **Contradiction Resolution**: When a `Contradiction` edge exists, a human must approve how the synthesis engine interprets the debate for the final manuscript.

---

## 9. Future Automation Hooks

The architecture is designed specifically so that human cognitive labor can be progressively replaced by AI agents *without changing the underlying data model*.

*   **Extraction Agents**: LLMs can replace manual parsing, mapping raw PDF text directly to the semi-structured JSON required by the Extraction stage.
*   **Entity Resolution Agents**: Semantic embedding models (e.g., BERT/Sentence Transformers) can compute vector distances between terms in the `Purgatory` queue, automatically proposing highly probable alias merges.
*   **Graph Neural Networks (GNNs)**: GNNs can traverse the Knowledge Graph to perform link prediction—automatically suggesting missing `IMPROVES_UPON` or `SOLVED_BY` edges based on surrounding graph topology.
*   **Synthesis Agents**: Specialized LLMs can query a specific `Taxonomy Node` and its entire sub-graph of evidence, automatically drafting a perfectly cited Comparative Analysis paragraph, dramatically accelerating manuscript generation.
