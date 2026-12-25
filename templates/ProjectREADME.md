# ResearchOS V1 - Project README

## Welcome to your new ResearchOS Project.

This workspace is a strictly governed machine designed to produce a Q1 review paper. 
By working in this directory, you agree to obey the **Evidence First Principle**: *No claim enters the manuscript without an unbroken provenance pointer back to a raw PDF.*

---

## How to Begin (The Pilot)

1. **Initialize the State**: Open `templates/project_state.yaml` and set your `ProjectID`.
2. **Follow the Master Checklist**: Open `docs/ImplementationSpecification_v1.md` and scroll to **Part 2: ResearchOS Master Checklist**. Do not skip any steps.
3. **Use the Templates**: Every required template for the 28 stages is located in the `templates/` folder. Copy them into their respective working directories as you need them.

## Directory Rules

*   `/templates`: Blank V1 templates. Do not fill these out directly. Copy them to working folders.
*   `/literature/01_raw_exports`: Drop your raw `.csv` or `.ris` search results here. **Never edit these files.**
*   `/literature/03_pdfs/accepted`: Only PDFs that have passed Stage 11 (Full Text Screening) belong here. Rename them to their `PPR-[Hash]` or `PPR-[AuthorYYYY]` ID.
*   `/evidence`: Store your `PaperExtraction.md` and `EvidenceLedger.md` here.
*   `/knowledge`: Store your Canonical Objects here (e.g., merging all synonyms of a method into one `CPT` file).
*   `/synthesis`: Store your `TaxonomyTree.md`, `ComparisonMatrix.md`, and `GapAnalysis.md` here.
*   `/manuscripts`: Store your `Draft.md` here.

## The Golden Rule of Identifiers
Always use the exact Identifier format when linking files or writing text:
*   `PPR-[ID]` for Papers
*   `EXT-[ID]` for Extractions
*   `EVD-[ID]` for Evidence
*   `CLM-[ID]` for Claims
*   `CIT-[ID]` for manuscript Citations.

*If you break the ID chain, your paper will not compile.*
