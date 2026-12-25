# Reviewer Checklist (Stage 24)

**Instructions:**
*   This checklist simulates "Reviewer 2" before sending the manuscript to peer review.
*   The human author or an AI agent must complete this checklist and sign off.
*   Any unchecked item prevents locking the `Review Lock`.

---

## 1. Provenance Integrity
- [ ] Every Claim in the draft has a corresponding `[CIT-ID]`.
- [ ] Every `[CIT-ID]` resolves to an `EVD-ID` in `CitationLedger.md`.
- [ ] Every `EVD-ID` points to an `EXT` and `PPR` ID in `EvidenceLedger.md`.
- [ ] No `PPR` ID is outside the `phase2_ledger.csv` ACCEPTED list.

## 2. Protocol Adherence
- [ ] Does the manuscript directly answer the specific Research Questions defined in `ReviewProtocol.md`?
- [ ] Is any off-topic literature included? (If yes, mark for deletion).

## 3. Structural Integrity (Taxonomy)
- [ ] Does the manuscript structure exactly mirror the `TaxonomyTree.md`?
- [ ] Are all Branches of the taxonomy given proportional weight in the text?

## 4. Synthesis Quality
- [ ] Does the manuscript merely summarize papers sequentially? (If yes, REJECT. Must be comparative).
- [ ] Are all `GapAnalysis.md` items clearly stated in the Future Directions section?

## 5. Journal Requirements
- [ ] Does the word count fall within `journals/[TargetJournal.md]` limits?
- [ ] Are figures correctly numbered and vectorized?
- [ ] Is the abstract <= 250 words (or journal limit)?

---

**Reviewer Sign-off:**
*   **Status**: `[Pass / Revisions Required]`
*   **Reviewer ID**: `[Name]`
*   **Timestamp**: `[YYYY-MM-DD]`
