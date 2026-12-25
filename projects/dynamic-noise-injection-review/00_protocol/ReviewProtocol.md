# Review Protocol: Dynamic Noise Injection for Differential Privacy

This document is the canonical starting point for the ResearchOS project `PRJ-DYN-PRIV`. It serves as the immutable project contract; any subsequent changes must be version-controlled, justified, and re-approved by the human operators.

---

## 1. Research Topic
The topic is the exhaustive evaluation of adaptive and dynamic noise injection mechanisms for Differential Privacy (DP), with a specific emphasis on their deployment within Federated Learning (FL) and large-scale AI systems.

## 2. Working Title
*Dynamic Noise Injection for Differential Privacy: Adaptive Privacy Mechanisms in Federated Learning and AI Systems*

## 3. Background
Differential Privacy (DP) provides a rigorous mathematical framework for quantifying privacy leakage when querying or training on sensitive data. Traditional DP mechanisms (e.g., standard Laplacian or Gaussian mechanisms) rely on static, worst-case global sensitivity bounds. While secure, static noise often disproportionately degrades model utility and convergence rates, particularly in complex, high-dimensional applications like Federated Learning (where clients have heterogeneous data distributions) and large AI model training.

## 4. Motivation
To address the privacy-utility trade-off, recent literature has shifted toward "adaptive" or "dynamic" noise injection. These methods dynamically scale the noise variance based on data-dependent local sensitivity, gradient norms during training epochs, or query histories. Despite the explosion of research in adaptive DP, there is currently no comprehensive synthesis that categorizes these mechanisms, evaluates their theoretical bounds against practical utility loss, and identifies critical gaps in streaming or decentralized AI contexts. This review aims to construct that definitive synthesis.

## 5. Review Type
*   **Selected Type**: Systematic Review & Taxonomy Construction
*   **Justification**: The field of DP is mathematically rigorous and highly saturated. A narrative review would be insufficient and prone to selection bias. A Systematic Review ensures reproducible literature intake, while the Taxonomy Construction allows us to structurally classify the myriad of algorithmic approaches (e.g., Data-dependent vs. Query-dependent scaling) into a coherent framework for future researchers.

## 6. Research Questions
This review will systematically address the following Research Questions (RQs):
*   **RQ1**: What are the foundational mathematical paradigms underpinning dynamic/adaptive noise injection in Differential Privacy?
*   **RQ2**: How do adaptive mechanisms dynamically calibrate the privacy budget ($\epsilon$, $\delta$) across different stages of AI model training?
*   **RQ3**: What specific methodologies are employed to apply dynamic noise in Federated Learning to handle heterogeneous client gradients (Non-IID data)?
*   **RQ4**: How does the privacy-utility trade-off in dynamic mechanisms quantitatively compare to static (worst-case) baselines across standard benchmarks?
*   **RQ5**: What are the primary vulnerabilities, assumptions, or theoretical relaxation costs associated with current adaptive DP algorithms?
*   **RQ6**: What are the prevailing research gaps in deploying dynamic noise mechanisms for real-time, streaming time-series data?

## 7. Objectives
1.  **Define a Taxonomy**: Create a structural classification of dynamic DP mechanisms based on their adaptation triggers (e.g., epoch-based, gradient-norm-based, data-dependent).
2.  **Compare Utility**: Systematically extract and compare the evaluation metrics (utility loss vs. privacy budget) of dynamic methods against static baselines.
3.  **Identify Bottlenecks**: Map the computational and theoretical limitations of deploying these systems in distributed environments (FL).
4.  **Forecast Trends**: Chart the chronological evolution of the field and prescribe actionable future research directions.

## 8. Scope Definition
*   **Domains**: Differential Privacy, Federated Learning, Machine Learning Security, Distributed Optimization.
*   **Methods**: Adaptive noise injection, dynamic sensitivity calculation, personalized DP, local DP (LDP) with dynamic bounds, gradient clipping adaptation.
*   **Study Types**: Theoretical cryptography papers, empirical algorithmic evaluations, systems architecture papers.

## 9. Out-of-Scope Topics
*   Static DP mechanisms (unless explicitly used as a benchmark against a dynamic method).
*   Cryptographic Multi-Party Computation (MPC) or Homomorphic Encryption (HE) (unless directly hybridized with dynamic DP).
*   Non-algorithmic privacy policies (legal/regulatory GDPR compliance studies).
*   Hardware-level trusted execution environments (TEEs).

## 10. Inclusion Criteria
*   **IC1**: The paper explicitly proposes, modifies, or evaluates a *dynamic* or *adaptive* noise mechanism for Differential Privacy.
*   **IC2**: The paper applies the mechanism to Machine Learning, Deep Learning, or Federated Learning contexts.
*   **IC3**: The paper provides mathematical proofs of privacy guarantees or empirical evaluations of the privacy-utility trade-off.

## 11. Exclusion Criteria
*   **EC1**: The paper uses exclusively static, predetermined noise levels (e.g., standard DP-SGD without adaptive clipping/noise).
*   **EC2**: The paper lacks empirical validation or theoretical proofs (e.g., high-level opinion pieces or unverified preprints without mathematical rigor).
*   **EC3**: The paper applies DP to contexts entirely unrelated to AI/ML (e.g., simple database census queries without ML models).

## 12. Publication Types
*   Peer-reviewed Journal Articles (Q1/Q2 priority).
*   Peer-reviewed Conference Proceedings (e.g., NeurIPS, ICML, ICLR, CVPR, CCS, S&P, USENIX).
*   Highly cited arXiv preprints (subject to strict Quality Assessment during screening).

## 13. Publication Years
*   **Range**: January 1, 2018 – Present.
*   **Rationale**: The seminal foundational papers on DP-SGD were popularized around 2016. The specific pivot toward *dynamic* and *adaptive* mechanisms gained critical mass post-2018.

## 14. Language Restrictions
*   English only.

## 15. Target Databases
*   IEEE Xplore Digital Library
*   ACM Digital Library
*   SpringerLink
*   ScienceDirect (Elsevier)
*   Scopus
*   Web of Science
*   arXiv (Computer Science / Cryptography)
*   Google Scholar (Forward/Backward Snowballing)
*   Semantic Scholar
*   OpenAlex

## 16. Search Strategy

**Search Keywords**
| Concept | Keywords / Synonyms |
|---|---|
| Differential Privacy | Differentially Private, DP-SGD, Federated Differential Privacy, Local Differential Privacy, Rényi Differential Privacy, Privacy Accounting, Client-level Differential Privacy, Sample-level Differential Privacy |
| Dynamic Noise | Adaptive Noise, Adaptive Privacy Budget, Noise Scheduling, Noise Calibration, Adaptive Clipping, Gradient Perturbation, Privacy Amplification, Dynamic Privacy Budget Allocation |
| AI / FL | Deep Learning, Machine Learning, Neural Networks, Privacy-preserving Federated Learning, Privacy-preserving Deep Learning |

*Terms to avoid or treat carefully:*
- Signal Processing (Acoustic dynamic noise)
- Non-algorithmic privacy (GDPR, Legal frameworks)

**Master Boolean String**
`("Differential Privacy" OR "Differentially Private" OR "Federated Differential Privacy" OR "Local Differential Privacy" OR "Rényi Differential Privacy" OR "DP-SGD" OR "Client-level Differential Privacy") AND ("Dynamic Noise" OR "Adaptive Noise" OR "Adaptive Privacy Budget" OR "Dynamic Privacy Budget" OR "Noise Scheduling" OR "Noise Calibration" OR "Adaptive Sensitivity" OR "Adaptive Clipping" OR "Gradient Perturbation" OR "Privacy Amplification") AND ("Federated Learning" OR "Machine Learning" OR "Deep Learning" OR "Neural Networks" OR "Privacy-preserving Federated Learning" OR "Privacy-preserving Deep Learning")`

**Database-Specific Syntax**
| ID | Database | Boolean Search String | Date Run | Results Count |
|---|---|---|---|---:|
| S1 | `Scopus` | `TITLE-ABS-KEY(("Differential Privacy" OR "DP-SGD" OR "Federated Differential Privacy" OR "Local Differential Privacy" OR "Rényi Differential Privacy") AND ("Dynamic Noise" OR "Adaptive Noise" OR "Adaptive Privacy Budget" OR "Noise Scheduling" OR "Adaptive Clipping" OR "Noise Calibration") AND ("Federated Learning" OR "Machine Learning" OR "Deep Learning" OR "Neural Network*"))` | `[YYYY-MM-DD]` | `[n]` |
| S2 | `Web of Science` | `TS=(("Differential Privacy" OR "DP-SGD" OR "Federated Differential Privacy") AND ("Dynamic Noise" OR "Adaptive Noise" OR "Adaptive Privacy Budget" OR "Noise Scheduling" OR "Adaptive Clipping") AND ("Federated Learning" OR "Deep Learning" OR "Machine Learning"))` | `[YYYY-MM-DD]` | `[n]` |
| S3 | `IEEE Xplore` | `("Document Title":"Differential Privacy" OR "Abstract":"Differential Privacy" OR "Abstract":"DP-SGD") AND ("Abstract":"Adaptive Noise" OR "Abstract":"Dynamic Noise" OR "Abstract":"Adaptive Clipping" OR "Abstract":"Noise Scheduling")` | `[YYYY-MM-DD]` | `[n]` |
| S4 | `ACM DL` | `Title:(+"Differential Privacy" OR +"DP-SGD") AND Abstract:(+"Adaptive" OR +"Dynamic" OR +"Noise Scheduling" OR +"Adaptive Clipping")` | `[YYYY-MM-DD]` | `[n]` |
| S5 | `arXiv` | `abs:"Differential Privacy" AND (abs:"adaptive noise" OR abs:"dynamic noise" OR abs:"adaptive clipping") AND cat:cs.LG` | `[YYYY-MM-DD]` | `[n]` |

## 17. Screening Workflow
1.  **Deduplication**: Mechanical removal of identical DOIs and fuzzy-title matches across database exports. (Target order: Scopus -> WoS -> IEEE -> ACM -> Springer -> arXiv).
2.  **Title Screening**: Rapid triage to remove obvious noise (e.g., papers on mechanical acoustic noise).
3.  **Abstract Screening**: Evaluation of abstracts against IC1-IC3 and EC1-EC3. Results locked in `ScreeningLedger.csv`.
4.  **Full-Text Screening**: Deep read of the `candidate` PDFs to verify theoretical rigor.
5.  **Quality Screening**: Papers failing the Quality Assessment Criteria (Section 19) are rejected. Remaining papers become the `ACCEPTED` corpus.

## 18. Data Extraction Fields
Every accepted paper must be parsed into an `EXT-[UUID]` record containing:
*   **PaperID**: `PPR-[Hash]`
*   **Target DP Architecture**: (Centralized, Local, Federated)
*   **Dynamic Adaptation Strategy**: (e.g., Gradient Norm tracking, Epoch decay, Data density)
*   **Noise Mechanism**: (e.g., Adaptive Laplace, Adaptive Gaussian)
*   **Privacy Budget Allocation**: (Method of distributing $\epsilon$)
*   **Evaluation Datasets**: (e.g., MNIST, CIFAR-10, FEMNIST)
*   **Evaluation Metrics**: (e.g., Model Accuracy %, Convergence time)
*   **Stated Advantages**: (Why it beats the static baseline)
*   **Stated Limitations**: (Theoretical vulnerabilities or computational overheads)

## 19. Quality Assessment Criteria
During Full-Text Screening, papers will be assessed on a pass/fail basis for rigor:
*   **QA1**: Does the paper clearly define its threat model and privacy bounds ($\epsilon, \delta$)?
*   **QA2**: Is the dynamic mechanism compared against a standard static DP baseline (e.g., Abadi's DP-SGD)?
*   *Failure on QA1 or QA2 results in exclusion from the final Synthesis matrix.*

## 20. Evidence Requirements
*   Every node in the `TaxonomyTree.md` must be supported by at least one Canonical Method object extracted from the literature.
*   Every thesis statement drafted in the `ClaimLedger.md` must point to an `EVD-[UUID]` which natively resolves to an extraction from a Q1 journal or Top-Tier conference proceeding.
*   Foundational works (e.g., Dwork 2006, Abadi 2016) are exempt from screening but must be logged in the `CitationLedger.md` for contextual baseline citation.

## 21. Synthesis Strategy
*   **Taxonomy**: The `TaxonomyTree.md` will classify mechanisms hierarchically (e.g., splitting by "Parameter-level adaptation" vs. "Client-level adaptation").
*   **Comparison Tables**: The `ComparisonMatrix.md` will pivot the extracted data to compare utility retention across different dynamic mechanisms at identical privacy budgets ($\epsilon=1, \epsilon=5$).
*   **Trend Analysis**: The `TrendMap.md` will chronologically map the shift from heuristic noise decay schedules (2018-2020) to mathematically rigorous adaptive mechanisms (2022-Present).
*   **Gap Analysis**: Topological absence of extraction fields (e.g., finding no papers evaluating dynamic noise on continuous time-series) will populate the `GapAnalysis.md`.

## 22. Expected Deliverables
*   `ReviewProtocol.md` (This document, locked).
*   `SearchLog.md` (Immutable query ledger).
*   `ScreeningLedger.csv` (Audit trail of inclusions/exclusions).
*   `EvidenceLedger.md` (Provenance chain).
*   `TaxonomyTree.md`, `ComparisonMatrix.md`, `GapAnalysis.md`.
*   A Q1-ready Systematic Review manuscript.

## 23. Human Approval Gates
The execution of this project requires cryptographic sign-off at the following OS gates:
1.  **Protocol Lock**: Freezes this document before the Search Phase.
2.  **Search Lock**: Confirms database queries are exhausted. (Triggered when forward/backward snowballing on top 10 papers yields 0 new hits).
3.  **Corpus Lock**: Freezes the `ACCEPTED` PDFs before Extraction.
4.  **Extraction Lock**: Confirms all PDFs are parsed into `EXT` nodes.
5.  **Synthesis Lock**: Freezes the matrices and Taxonomy before Writing.
6.  **Draft Lock**: Freezes the prose before Peer Review.
7.  **Review Lock**: Clears the manuscript for Journal Submission.

## 24. Risks
*   **Risk**: The definition of "Adaptive" is highly fragmented in literature, leading to explosive search returns.
    *   **Mitigation**: Strict Title/Abstract screening specifically filtering out non-algorithmic papers (e.g., purely heuristic ad-hoc noise reduction without DP proofs).
*   **Risk**: Mathematical proofs in cryptography papers may obscure the practical mechanism.
    *   **Mitigation**: Focus extraction heavily on the empirical evaluation sections (Datasets, Accuracy, $\epsilon$ budgets) to force standardization in the Comparative Matrix.
*   **Risk**: Bias toward unverified preprints on arXiv.
    *   **Mitigation**: Exclude unverified preprints if they do not pass QA1 and QA2 rigorously.

## 25. Assumptions
*   It is assumed that "Differential Privacy" exclusively refers to $\epsilon$-DP, $(\epsilon, \delta)$-DP, or Rényi DP (RDP). Information-theoretic privacy or k-anonymity are structurally excluded.
*   It is assumed that DP-SGD is the foundational baseline for gradient-based AI adaptations.

## 26. Version History
*   **v1.0**: Initial Protocol Draft.
*   **v1.1**: Optimized Search Strategy integration (Date: 2026-07-30). Status: Pending Human `Protocol Lock`.
