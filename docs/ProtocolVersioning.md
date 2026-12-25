# Protocol Versioning

The `ReviewProtocol.md` is the governing constitution of a project. However, research is dynamic; scope often shifts as literature reveals new realities. This document defines the strict rules for evolving the Protocol without corrupting the project's evidence provenance.

## 1. Major vs. Minor Revisions

**Minor Revision (e.g., v1.0 → v1.1)**
*   *Definition*: Clarifications, fixing typos, adding a missing synonym to the keyword list, or refining the phrasing of a Research Question.
*   *Impact*: Does not fundamentally alter the inclusion/exclusion criteria or the core scope.
*   *Action*: Seamlessly accepted. No rollback required.

**Major Revision (e.g., v1.0 → v2.0)**
*   *Definition*: Adding or removing an Inclusion/Exclusion Criterion, altering the date range of the search, fundamentally shifting the problem statement, or changing the primary target journal (which may shift formatting/evidence requirements).
*   *Impact*: Fundamentally alters the validity of the existing corpus.
*   *Action*: Triggers a mandatory state Rollback.

## 2. When Re-screening Becomes Mandatory
If a Major Revision alters the Inclusion/Exclusion criteria, the OS mechanically voids the `Corpus Lock` (Gate 4). 
*   Every `Paper` in the `ACCEPTED` state must undergo a differential re-screening specifically against the newly introduced rule.
*   *Reason*: A paper accepted under v1.0 might violate a new exclusion criterion introduced in v2.0.

## 3. Search Log Preservation
Search logs are historical, append-only facts. If a protocol change requires adding a new database to the search strategy:
*   The old logs in `SearchLog.md` are **never** deleted or edited.
*   A *new* `Search Session` is instantiated and executed under v2.0.
*   The results are merged via the standard Deduplication process into the existing corpus.

## 4. Evidence Invalidation
If a protocol scope *narrows* (e.g., removing a Research Question), previously extracted knowledge may no longer be relevant.
*   The OS scans the DAG for `Claim` and `Evidence` nodes attached to the removed Research Question.
*   These nodes are marked `ORPHANED` or `ARCHIVED`. They are structurally removed from the Synthesis matrices but are preserved on disk to ensure the audit trail remains intact.

## 5. Approval Reset Rules
A Major Revision voids all downstream locks:
*   Protocol changes during `EXTRACTION` → Resets `Corpus Lock`.
*   Protocol changes during `SYNTHESIS` → Resets `Evidence Lock` and `Corpus Lock`.
The human operator must manually re-lock these gates, forcing them to cognitively verify that the data still aligns with the new v2.0 rules.

## 6. Corpus Lock
The Corpus Lock represents the boundary between "searching" and "reading." Once this gate is passed under v1.0, the intake engine halts. No new papers can enter the pipeline unless a formal Protocol Revision is triggered or an Exceptional Override is filed.

## 7. Protocol Freeze
Once the OS enters the `WRITING` phase (Gate 8: Synthesis Lock is passed), the Protocol transitions to a `FROZEN` state. 
*   At this stage, the project is too heavily synthesized to survive a structural scope change. Major revisions are strictly blocked by the OS.

## 8. Exceptional Override Cases
In academia, Peer Review often destroys linear workflows. If a Reviewer Report demands the inclusion of new literature after the Protocol is `FROZEN`:
*   The human operator triggers an **Exceptional Override**.
*   The protocol is forcefully unfrozen.
*   An `OVERRIDE` log is generated, citing the specific `Reviewer Report ID`.
*   The project state is rolled back to `LITERATURE` to process the newly demanded papers, while preserving the existing manuscript draft in a separate branch (like `git stash`).
