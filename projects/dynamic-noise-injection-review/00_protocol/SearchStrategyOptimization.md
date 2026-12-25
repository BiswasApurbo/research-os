# Literature Search Strategy Optimization Report

## 1. Audit of Initial Search Strategy
The initial search strategy drafted in `v1.0` of the Review Protocol was functionally valid but structurally naive. It captured the high-level concepts (`"Dynamic Noise" AND "Differential Privacy"`) but failed to account for the highly fragmented terminology used across cryptography, federated systems, and deep learning communities. A Q1-level systematic review would instantly reject a search strategy that misses foundational synonyms like "Adaptive Clipping" or "Noise Scheduling."

## 2-4. Missing Keywords, Synonyms, and Terminology
To capture the true breadth of the field, the vocabulary must be expanded across three conceptual axes:

*   **Axis 1: Privacy Paradigms (DP Core)**
    *   *Missing*: Differentially Private, DP-SGD (critical baseline), Federated Differential Privacy (FDP), Local Differential Privacy (LDP), Rényi Differential Privacy (RDP), Privacy Accounting, Client-level Differential Privacy, Sample-level Differential Privacy.
*   **Axis 2: Adaptive Mechanisms (The "Dynamic" component)**
    *   *Missing*: Adaptive Privacy Budget, Dynamic Privacy Budget Allocation, Noise Scheduling, Noise Calibration, Privacy Amplification, Adaptive Clipping (crucial for dynamic DP-SGD), Gradient Perturbation.
*   **Axis 3: Context & Application (AI/FL)**
    *   *Missing*: Privacy-preserving Deep Learning (PPDL), Privacy-preserving Federated Learning (PPFL).

## 5. Improved Boolean Queries

**Master Universal Boolean String**:
`("Differential Privacy" OR "Differentially Private" OR "Federated Differential Privacy" OR "Local Differential Privacy" OR "Rényi Differential Privacy" OR "DP-SGD" OR "Client-level Differential Privacy") AND ("Dynamic Noise" OR "Adaptive Noise" OR "Adaptive Privacy Budget" OR "Dynamic Privacy Budget" OR "Noise Scheduling" OR "Noise Calibration" OR "Adaptive Sensitivity" OR "Adaptive Clipping" OR "Gradient Perturbation" OR "Privacy Amplification") AND ("Federated Learning" OR "Machine Learning" OR "Deep Learning" OR "Neural Networks" OR "Privacy-preserving Federated Learning" OR "Privacy-preserving Deep Learning")`

### Database-Specific Syntax Adaptations:

*   **Scopus (Title-Abstract-Keyword)**: 
    `TITLE-ABS-KEY(("Differential Privacy" OR "DP-SGD" OR "Federated Differential Privacy" OR "Local Differential Privacy" OR "Rényi Differential Privacy") AND ("Dynamic Noise" OR "Adaptive Noise" OR "Adaptive Privacy Budget" OR "Noise Scheduling" OR "Adaptive Clipping" OR "Noise Calibration") AND ("Federated Learning" OR "Machine Learning" OR "Deep Learning" OR "Neural Network*"))`
*   **Web of Science (Topic Search)**: 
    `TS=(("Differential Privacy" OR "DP-SGD" OR "Federated Differential Privacy") AND ("Dynamic Noise" OR "Adaptive Noise" OR "Adaptive Privacy Budget" OR "Noise Scheduling" OR "Adaptive Clipping") AND ("Federated Learning" OR "Deep Learning" OR "Machine Learning"))`
*   **IEEE Xplore (Metadata)**: 
    `("Document Title":"Differential Privacy" OR "Abstract":"Differential Privacy" OR "Abstract":"DP-SGD") AND ("Abstract":"Adaptive Noise" OR "Abstract":"Dynamic Noise" OR "Abstract":"Adaptive Clipping" OR "Abstract":"Noise Scheduling")`
*   **ACM Digital Library**: 
    `Title:(+"Differential Privacy" OR +"DP-SGD") AND Abstract:(+"Adaptive" OR +"Dynamic" OR +"Noise Scheduling" OR +"Adaptive Clipping")`
*   **SpringerLink**: 
    `"Differential Privacy" AND ("Adaptive Noise" OR "Dynamic Noise" OR "Adaptive Clipping") AND "Federated Learning"` *(Springer requires simplified logic to avoid 500 errors)*.
*   **ScienceDirect (Elsevier)**: 
    `Title, abstract, keywords: ("Differential Privacy" OR "DP-SGD") AND ("Adaptive Noise" OR "Dynamic Noise" OR "Noise Scheduling" OR "Adaptive Clipping")`
*   **arXiv (Computer Science)**: 
    `abs:"Differential Privacy" AND (abs:"adaptive noise" OR abs:"dynamic noise" OR abs:"adaptive clipping") AND cat:cs.LG`
*   **Google Scholar**: 
    `allintitle: "Differential Privacy" ("adaptive" OR "dynamic" OR "scheduling") ("noise" OR "clipping")` *(Strict title constraints to prevent tens of thousands of false positives)*.
*   **Semantic Scholar / OpenAlex (API Syntax)**: 
    `("differential privacy" | "DP-SGD") & ("adaptive noise" | "dynamic noise" | "adaptive clipping")`

## 6. Expected Search Volume Estimates
*   **Scopus**: ~800 hits
*   **Web of Science**: ~650 hits
*   **IEEE Xplore**: ~400 hits
*   **ACM DL**: ~250 hits
*   **Springer/Elsevier**: ~300 hits combined
*   **arXiv**: ~600 hits
*   **Total Raw Estimate**: ~3,000 hits

## 7. Recommended Target Corpus Size
*   **Initial Search (Raw)**: 3,000 papers.
*   **After Deduplication**: 1,800 papers (high overlap between Scopus/WoS and publisher databases).
*   **After Title Screening**: 600 papers (triage removes static DP applications).
*   **After Abstract Screening (Phase 1)**: 150 papers.
*   **Final Included Papers (After Full-Text/Quality Screen)**: 45 to 65 papers. *(A corpus of ~50 highly rigorous papers is the sweet spot for a Q1 systematic review matrix).*

## 8 & 9. Publication Years & Foundational Papers
*   **Primary Search Range**: 2018 - Present.
*   **Retention of Foundational Works (Pre-2016)**: Foundational works (e.g., Dwork 2006, Abadi 2016) should **NOT** be included in the Systematic Review screening process, as they are static or foundational bounding logic, not novel dynamic noise applications. 
*   **Action**: Include foundational works purely in the `Background` and `CitationLedger` as contextual baselines, but explicitly exclude them from the `ScreeningLedger.csv` to avoid diluting the dynamic noise taxonomy.

## 10. Landmark Canonical Papers (Must-Haves)
If the search strategy fails to retrieve these, the Boolean logic is broken and must be recalibrated:
1.  *Deep Learning with Differential Privacy* (Abadi et al., 2016, CCS) - The DP-SGD baseline.
2.  *Federated Learning with Differential Privacy: Algorithms and Performance Analysis* (Wei et al., 2020, T-IFS).
3.  *Adaptive Differential Privacy in Federated Learning* / *Dynamic Privacy Budget Allocation* papers (General benchmark papers post-2020 tracking clipping thresholds).

## 11. Search Order Recommendation
To maximize deduplication efficiency, query databases in order of metadata cleanliness:
1.  **Scopus & Web of Science** (Aggregators; clean RIS/CSV exports).
2.  **IEEE, ACM, Springer, ScienceDirect** (Publishers; high overlap with aggregators, easy to dedup).
3.  **Semantic Scholar & OpenAlex** (To catch open-access or newly published venue papers).
4.  **arXiv** (Query last; highly noisy, use to capture bleeding-edge unrefereed preprints).
5.  **Google Scholar** (Use strictly for forward/backward snowballing of the final 50 accepted papers, rather than initial bulk querying).

## 12. Stopping Criteria for Literature Saturation
The literature search is declared saturated (triggering the `Search Lock`) when:
1.  All target databases have been queried.
2.  Forward/backward snowballing on the top 10 most cited papers in the `ACCEPTED` corpus yields **zero** new unique papers that pass the Abstract Screen.

## 13. Risks That Could Bias the Review
*   **Publication Bias**: ArXiv contains aggressive, dynamically unverified DP mechanisms. If included without strict Quality Assessment, they may skew the utility comparison matrices against mathematically proven but older static baselines.
*   **The "Adaptive" Synonym Trap**: Papers in signal processing use "adaptive noise" to mean physical acoustic noise cancellation. 
    *   *Mitigation*: The Boolean string strictly mandates intersection with "Differential Privacy".

## 14. Improvements to Maximize Reproducibility
*   **Query Freezing**: Record the exact date of the search in `SearchLog.md` (e.g., "Run on August 1, 2026"). Since databases update daily, a search run a month later will yield different results.
*   **Filter Explicitly**: Set all database UI filters to `Language = English` and `Document Type = Article/Conference Paper`. Document these explicit UI filters in the `SearchLog.md`.
